"""Test phần thêm cho bản Đà Nẵng: lớp đường (vector tile), công ty, tìm địa điểm, thống kê lớp."""

import os

import psycopg
import pytest

from app.routers.tiles import nhom_theo_zoom
from tests.test_api_gd3 import DA_NANG, HAI_CHAU

HOANG_SA = "20333"


@pytest.fixture(scope="module")
def conn(poi_client):
    with psycopg.connect(os.environ["DATABASE_URL"]) as c:
        yield c


def test_nhom_duong_theo_zoom():
    assert nhom_theo_zoom(8) == ["truc_chinh"]
    assert nhom_theo_zoom(11) == ["truc_chinh", "duong_pho"]
    assert nhom_theo_zoom(13) == ["truc_chinh", "duong_pho", "ngo_hem"]


@pytest.mark.parametrize("url", ["/api/tiles/duong/2/4/0", "/api/tiles/duong/21/0/0", "/api/search/places?q=a"])
def test_tham_so_sai_tra_422(client, url):
    assert client.get(url).status_code == 422


def test_tile_trung_tam_co_ngo_khi_phong_to(poi_client):
    """Ô zoom 14 ở quận Hải Châu cũ có đủ ba nhóm; ô zoom 8 chỉ có trục chính; ô ngoài biển rỗng."""
    r = poi_client.get("/api/tiles/duong/14/13116/7451")
    assert r.status_code == 200 and r.headers["content-type"] == "application/vnd.mapbox-vector-tile"
    assert all(n in r.content for n in (b"truc_chinh", b"duong_pho", b"ngo_hem"))
    xa = poi_client.get("/api/tiles/duong/8/204/116").content
    assert b"truc_chinh" in xa and b"ngo_hem" not in xa
    assert poi_client.get("/api/tiles/duong/14/0/0").content == b""


def test_companies_co_nguon_tung_diem_va_nam_trong_da_nang(poi_client):
    fs = poi_client.get("/api/companies").json()["features"]
    assert len(fs) > 2000
    for f in fs:
        p = f["properties"]
        assert p["ten"] and p["nhom"] and p["ma_xa"]
        assert p["nguon"].startswith(("OpenStreetMap", "Overture Maps"))
        assert (p["tin_cay"] is None) == p["nguon"].startswith("OpenStreetMap")


def test_tim_duong_tach_theo_khu_vuc(poi_client):
    """Đường Trần Phú ở Hải Châu và ở Hội An là hai kết quả; gõ không dấu vẫn ra."""
    r = poi_client.get("/api/search/places", params={"q": "tran phu", "limit": 10}).json()
    xa = {x["ten_xa"] for x in r if x["cap"] == "duong" and x["ten"] == "Trần Phú"}
    assert {"Hải Châu", "Hội An"} <= xa
    assert r == poi_client.get("/api/search/places", params={"q": "Trần Phú", "limit": 10}).json()


def test_thong_ke_lop_cong_lai_bang_toan_thanh_pho(poi_client, conn):
    def ct(ma):
        return {c["ma_chi_tieu"]: c["gia_tri"] for c in poi_client.get(f"/api/statistics/{ma}").json()["chi_tieu"]}

    tp, xa = ct(DA_NANG), ct(HAI_CHAU)
    assert tp["so_poi"] == conn.execute("SELECT count(*) FROM poi").fetchone()[0]
    assert tp["so_cong_ty"] == conn.execute("SELECT count(*) FROM cong_ty").fetchone()[0]
    assert 0 < xa["km_duong"] < tp["km_duong"]
    assert ct("01")["so_poi"] is None  # tỉnh chưa nạp dữ liệu: null, không phải 0


def test_hoang_sa_co_tren_ban_do_nhung_khong_xep_hang_mpi(poi_client):
    wards = poi_client.get("/api/geo/wards", params={"ma_tinh": DA_NANG}).json()["features"]
    assert HOANG_SA in {f["properties"]["ma_xa"] for f in wards}
    hang = poi_client.post("/api/mpi", json={"nganh": "an_uong"}).json()["xep_hang"]
    assert HOANG_SA not in {x["ma"] for x in hang}


def test_search_chi_trong_da_nang(poi_client):
    r = poi_client.get("/api/search", params={"q": "ha", "ma_tinh": DA_NANG, "limit": 50}).json()
    assert r and {x["ma_tinh"] for x in r} == {DA_NANG}


def test_dan_so_xa_theo_cong_sap_xep(conn):
    """Dân số 94 xã lấy từ cổng sapnhap.bando.com.vn; 14 xã sửa lỗi mất số 0 cuối (Thanh Khê 20124 -> 201240)."""
    tong, so_nguon = conn.execute(
        "SELECT sum(dan_so), count(*) FILTER (WHERE nguon LIKE 'Cổng sắp xếp%%') FROM xa_phuong WHERE ma_tinh = '48'"
    ).fetchone()
    assert (tong, so_nguon) == (3_122_915, 94)
    ghi_chu = conn.execute("SELECT ghi_chu FROM nguon_du_lieu WHERE lop LIKE 'Dân số và diện tích theo xã%%'").fetchone()[0]
    assert "14 xã sửa lỗi mất số 0" in ghi_chu
    assert conn.execute("SELECT dan_so FROM xa_phuong WHERE ma_xa = '20209'").fetchone()[0] == 201_240


def test_cong_ty_co_nhom_dich_vu_va_it_diem_chua_ro_nganh(poi_client, conn):
    nhom = dict(conn.execute("SELECT nhom, count(*) FROM cong_ty GROUP BY nhom").fetchall())
    assert set(nhom) == {"xay_dung_bds", "san_xuat", "thuong_mai", "cong_nghe", "du_lich_van_tai",
                         "tai_chinh_phap_ly", "dich_vu_dn", "khac"}
    assert nhom["khac"] / sum(nhom.values()) < 0.15
    ghi_chu = conn.execute("SELECT ghi_chu FROM nguon_du_lieu WHERE lop = 'Công ty'").fetchone()[0]
    assert "61.000 doanh nghiệp" in ghi_chu and "chưa rõ ngành" in ghi_chu
