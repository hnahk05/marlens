"""Kiểm thử tích hợp GĐ3 (TV5): CSDL – API – dữ liệu xử lý của TV1.

Mỗi test ứng với một tiêu chí demo cuối GĐ3 hoặc một tiêu chí trong docs/checklist.md.
Cần PostGIS đã nạp dữ liệu (python scripts/load_data.py) và backend/sql/views.sql;
thiếu thì bỏ qua (fixture db_client trong conftest.py).
"""

import json
import os
from pathlib import Path

import psycopg
import pytest

ROOT = Path(__file__).resolve().parents[2]
PROCESSED = ROOT / "data" / "processed"
DA_NANG = "48"
HAI_CHAU = "20242"


@pytest.fixture(scope="module")
def conn(db_client):
    with psycopg.connect(os.environ["DATABASE_URL"]) as c:
        yield c


@pytest.fixture(scope="module")
def nguon_api(db_client):
    r = db_client.get("/api/sources")
    assert r.status_code == 200
    return r.json()


# ---------- Dữ liệu TV1 đã nạp đủ vào CSDL ----------


def test_csdl_khop_file_xu_ly(conn):
    """Số dòng trong CSDL khớp file của TV1: 34 tỉnh, 94 xã ĐN, đủ POI và mọi POI có ma_xa."""
    n_poi_file = len(
        json.loads((PROCESSED / "pois.geojson").read_text(encoding="utf-8"))["features"]
    )
    tinh, xa, poi, poi_xa = conn.execute(
        """SELECT (SELECT count(*) FROM tinh),
                  (SELECT count(*) FROM xa_phuong WHERE ma_tinh = %s),
                  (SELECT count(*) FROM poi),
                  (SELECT count(*) FROM poi WHERE ma_xa IS NOT NULL)""",
        (DA_NANG,),
    ).fetchone()
    assert (tinh, xa) == (34, 94)
    if poi == 0:
        pytest.skip("Chưa nạp POI")
    assert poi == n_poi_file
    assert poi_xa == poi, "POI nằm ngoài mọi xã/phường Đà Nẵng"


def test_khong_dien_0_cho_du_lieu_thieu(conn):
    """Không có dân số/diện tích bằng 0 (thiếu phải là NULL); riêng Hoàng Sa không có dân thường trú."""
    n = conn.execute(
        "SELECT count(*) FROM xa_phuong WHERE (dan_so = 0 AND loai <> 'Đặc khu') OR dien_tich_km2 = 0"
    ).fetchone()[0]
    assert n == 0


# ---------- Màn hình Nguồn dữ liệu (tiêu chí 4) ----------


def test_nguon_du_lieu_du_moi_lop(nguon_api):
    """Mỗi lớp hiển thị trên bản đồ có một dòng nguồn với nguồn và kỳ không rỗng."""
    lop = " | ".join(r["lop"] for r in nguon_api).lower()
    for tu_khoa in ("tỉnh", "xã/phường", "dân số", "poi"):
        assert tu_khoa in lop, f"Thiếu dòng nguồn cho lớp '{tu_khoa}'"
    for r in nguon_api:
        assert r["nguon"] and r["nguon"].strip(), r
        assert r["ky"] and r["ky"].strip(), r


@pytest.mark.parametrize("ma", [DA_NANG, HAI_CHAU])
def test_nguon_trong_popup_doi_chieu_duoc_voi_man_hinh_nguon(db_client, nguon_api, ma):
    """Nguồn, kỳ của chỉ tiêu quan sát trong /statistics phải có ở /sources (đối chiếu được)."""
    r = db_client.get(f"/api/statistics/{ma}")
    assert r.status_code == 200
    cap_nguon = {(x["nguon"], x["ky"]) for x in nguon_api}
    for ct in r.json()["chi_tieu"]:
        if ct["gia_tri"] is None or ct["ma_chi_tieu"] == "mat_do":
            continue  # mật độ là chỉ tiêu tính từ dân số, diện tích
        assert (ct["nguon"], ct["ky"]) in cap_nguon, ct


# ---------- Tiêu chí demo cuối GĐ3 ----------


def test_tim_co_dau_va_khong_dau_cung_ket_qua(db_client):
    a = db_client.get("/api/search", params={"q": "hai chau"}).json()
    b = db_client.get("/api/search", params={"q": "Hải Châu"}).json()
    assert a == b
    assert a and a[0]["ma"] == HAI_CHAU and len(a[0]["bbox"]) == 4


def test_loc_phuong_tren_30000_dan(db_client):
    r = db_client.get(
        "/api/filter", params={"ma_tinh": DA_NANG, "dan_so_min": 30000, "loai": "Phường"}
    )
    assert r.status_code == 200
    data = r.json()
    assert data and all(x["dan_so"] >= 30000 and x["loai"] == "Phường" for x in data)


def test_lop_diem_ban_trong_khung_hai_chau(db_client):
    bbox = db_client.get("/api/search", params={"q": "hai chau"}).json()[0]["bbox"]
    r = db_client.get("/api/pois", params={"bbox": ",".join(map(str, bbox))})
    assert r.status_code == 200
    fc = r.json()
    assert fc["type"] == "FeatureCollection" and fc["features"]
    for f in fc["features"]:
        lng, lat = f["geometry"]["coordinates"]
        assert bbox[0] <= lng <= bbox[2] and bbox[1] <= lat <= bbox[3]


def test_geojson_tinh_duoi_3mb(db_client):
    r = db_client.get("/api/geo/provinces")
    assert r.status_code == 200
    assert len(r.content) < 3 * 1024 * 1024
    assert len(r.json()["features"]) == 34


def test_mpi_my_pham_du_93_xa_va_tong_trong_so_bang_1(db_client):
    r = db_client.post("/api/mpi", json={"nganh": "my_pham"})
    assert r.status_code == 200
    d = r.json()
    assert abs(sum(d["trong_so_da_chuan_hoa"].values()) - 1) < 1e-9
    assert len(d["geojson"]["features"]) == 93
    hang = [x["hang"] for x in d["xep_hang"] if x["hang"] is not None]
    assert hang and min(hang) == 1
