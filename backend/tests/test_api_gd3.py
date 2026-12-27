"""Test API GĐ3: search, filter, pois, sources, nganh, mpi.

Phần không cần CSDL chạy luôn. Phần dùng `db_client` cần PostGIS đã nạp dữ liệu
(python scripts/load_data.py) và hai VIEW (backend/sql/views.sql); thiếu thì bỏ qua.
"""

import os
import unicodedata

import psycopg
import pytest

DA_NANG = "48"


def bo_dau(s: str) -> str:
    """Bỏ dấu tiếng Việt, hạ chữ thường (giống unaccent(lower(...)) của PostgreSQL)."""
    s = unicodedata.normalize("NFD", s.lower().replace("đ", "d"))
    return "".join(c for c in s if unicodedata.category(c) != "Mn")


HAI_CHAU = "20242"
KEYS_NGANH = {
    "dan_so", "mat_do", "so_diem_ban", "khoang_cach_buu_cuc", "so_doi_thu", "suc_mua", "so_diem_tham_quan",
}  # fmt: skip


# ---------- không cần CSDL ----------


def test_nganh_du_7_nganh(client):
    r = client.get("/api/nganh")
    assert r.status_code == 200
    data = r.json()
    assert [n["ma_nganh"] for n in data] == [
        "my_pham", "nha_cua", "thoi_trang", "bach_hoa", "dien_tu", "an_uong", "du_lich_luu_tru",
    ]  # fmt: skip
    for n in data:
        assert set(n) == {"ma_nganh", "ten", "trong_so_mac_dinh"}
        assert set(n["trong_so_mac_dinh"]) == KEYS_NGANH
        assert sum(n["trong_so_mac_dinh"].values()) == pytest.approx(1)


@pytest.mark.parametrize(
    "url",
    [
        "/api/search?q=a",  # dưới 2 ký tự
        "/api/search",  # thiếu q
        "/api/search?q=%20a%20",  # còn 1 ký tự sau khi cắt khoảng trắng
        "/api/search?q=ha&limit=0",
        "/api/search?q=ha&limit=51",
        "/api/filter?ma_tinh=1",
        "/api/filter?dan_so_min=-1",
        "/api/filter?mat_do_min=abc",
        "/api/pois?bbox=1,2,3",
        "/api/pois?bbox=a,b,c,d",
        "/api/pois?bbox=106,22,105,21",  # min lớn hơn max
        "/api/pois?bbox=100,200,101,201",  # vĩ độ ngoài phạm vi
    ],
)
def test_tham_so_sai_tra_422(client, url):
    assert client.get(url).status_code == 422


@pytest.mark.parametrize(
    "body",
    [
        {},  # thiếu nganh
        {"nganh": "my_pham", "ma_tinh": "1"},
        {"nganh": "my_pham", "trong_so": {"dan_so": "nhiều"}},
    ],
)
def test_mpi_body_sai_tra_422(client, body):
    assert client.post("/api/mpi", json=body).status_code == 422


# ---------- /api/search ----------


def test_search_co_dau_va_khong_dau_cung_ket_qua(poi_client):
    a = poi_client.get("/api/search", params={"q": "hai chau"}).json()
    b = poi_client.get("/api/search", params={"q": "Hải Châu"}).json()
    assert a == b
    assert a[0]["ma"] == HAI_CHAU
    assert a[0]["cap"] == "xa"
    assert a[0]["ten_tinh"] == "Đà Nẵng"
    assert set(a[0]) == {"ma", "cap", "ten", "ma_tinh", "ten_tinh", "bbox"}
    assert a[0]["ma_tinh"] == DA_NANG
    min_lng, min_lat, max_lng, max_lat = a[0]["bbox"]
    assert min_lng < max_lng and min_lat < max_lat
    assert 108 < min_lng < 108.3 and 16 < min_lat < 16.2  # nằm ở Đà Nẵng


def test_search_tinh_xep_truoc_va_ten_tinh_null(poi_client):
    r = poi_client.get("/api/search", params={"q": "da nang"}).json()
    assert r[0]["ma"] == DA_NANG and r[0]["cap"] == "tinh"
    assert r[0]["ten_tinh"] is None
    assert r[0]["ma_tinh"] == DA_NANG


def test_search_bat_dau_bang_tu_khoa_xep_truoc(poi_client):
    r = poi_client.get("/api/search", params={"q": "ba", "limit": 50}).json()
    assert all("ba" in bo_dau(x["ten"]) for x in r)
    bat_dau = [bo_dau(x["ten"]).startswith("ba") for x in r]
    # mọi kết quả bắt đầu bằng "ba" (bỏ dấu) nằm trước mọi kết quả chỉ chứa "ba" ở giữa
    assert any(bat_dau) and not all(bat_dau)
    assert bat_dau == sorted(bat_dau, reverse=True)


def test_search_bbox_da_nang_khong_gom_hoang_sa(poi_client):
    r = poi_client.get("/api/search", params={"q": "da nang"}).json()
    dn = next(x for x in r if x["cap"] == "tinh")
    assert dn["bbox"][2] < 110  # Hoàng Sa ở kinh độ ~112


def test_search_ky_tu_dac_biet_khong_khop_het(poi_client):
    assert poi_client.get("/api/search", params={"q": "%%"}).json() == []
    assert poi_client.get("/api/search", params={"q": "__"}).json() == []


def test_search_limit(poi_client):
    r = poi_client.get("/api/search", params={"q": "ha", "limit": 3}).json()
    assert len(r) == 3


# ---------- /api/filter ----------


def test_filter_dan_so_va_mat_do(poi_client):
    r = poi_client.get(
        "/api/filter",
        params={"ma_tinh": DA_NANG, "dan_so_min": 30000, "mat_do_min": 5000},
    )
    assert r.status_code == 200
    data = r.json()
    assert data and all(set(x) == {"ma", "ten", "loai", "dan_so", "mat_do"} for x in data)
    assert all(x["dan_so"] >= 30000 and x["mat_do"] >= 5000 for x in data)
    mat_do = [x["mat_do"] for x in data]
    assert mat_do == sorted(mat_do, reverse=True)


def test_filter_theo_loai_phuong_tren_30000_dan(poi_client):
    """Tiêu chí demo GĐ3: "phường trên 30.000 dân" chỉ trả phường (BUG-G3-01)."""
    params = {"ma_tinh": DA_NANG, "dan_so_min": 30000}
    tat_ca = poi_client.get("/api/filter", params=params).json()
    phuong = poi_client.get("/api/filter", params={**params, "loai": "Phường"}).json()
    xa = poi_client.get("/api/filter", params={**params, "loai": "Xã"}).json()
    assert phuong and all(x["loai"] == "Phường" and x["dan_so"] >= 30000 for x in phuong)
    assert xa and all(x["loai"] == "Xã" for x in xa)
    assert len(phuong) + len(xa) == len(tat_ca)  # Hoàng Sa không đạt ngưỡng dân số


def test_filter_loai_sai_tra_422(poi_client):
    r = poi_client.get("/api/filter", params={"loai": "Thị trấn"})
    assert r.status_code == 422


def test_filter_khong_dieu_kien_tra_du_94_xa(poi_client):
    assert len(poi_client.get("/api/filter", params={"ma_tinh": DA_NANG}).json()) == 94
    assert poi_client.get("/api/filter", params={"ma_tinh": "99"}).json() == []


def test_filter_chua_co_buu_cuc_la_tap_con(poi_client):
    tat_ca = {
        x["ma"]
        for x in poi_client.get("/api/filter", params={"ma_tinh": DA_NANG}).json()
    }
    r = poi_client.get(
        "/api/filter", params={"ma_tinh": DA_NANG, "chua_co_buu_cuc": "true"}
    )
    chua = {x["ma"] for x in r.json()}
    assert chua <= tat_ca
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        co = {
            r[0]
            for r in conn.execute("SELECT DISTINCT ma_xa FROM poi WHERE loai='buu_cuc'")
        }
    assert chua == tat_ca - co


# ---------- /api/pois ----------


def test_pois_toan_bo(poi_client):
    r = poi_client.get("/api/pois")
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("application/geo+json")
    fc = r.json()
    assert fc["type"] == "FeatureCollection" and len(fc["features"]) > 1000
    f = fc["features"][0]
    assert f["geometry"]["type"] == "Point"
    assert set(f["properties"]) == {"id", "ten", "loai", "dia_chi", "nguon"}


def test_pois_loc_theo_loai_va_bbox(poi_client):
    fc = poi_client.get("/api/pois", params={"loai": "buu_cuc,cho"}).json()
    assert fc["features"]
    assert {f["properties"]["loai"] for f in fc["features"]} <= {"buu_cuc", "cho"}

    # khung bao quanh trung tâm Đà Nẵng
    bbox = "108.2,16.04,108.25,16.08"
    trong = poi_client.get("/api/pois", params={"bbox": bbox}).json()["features"]
    tat_ca = poi_client.get("/api/pois").json()["features"]
    assert 0 < len(trong) < len(tat_ca)
    for f in trong:
        lng, lat = f["geometry"]["coordinates"]
        assert 108.2 <= lng <= 108.25 and 16.04 <= lat <= 16.08


def test_pois_loai_la_tra_422(poi_client):
    r = poi_client.get("/api/pois", params={"loai": "khong_co_loai_nay"})
    assert r.status_code == 422
    assert "khong_co_loai_nay" in r.json()["detail"]


# ---------- /api/sources ----------


def test_sources(poi_client):
    r = poi_client.get("/api/sources")
    assert r.status_code == 200
    data = r.json()
    assert data and all(set(x) == {"lop", "nguon", "ky", "ghi_chu"} for x in data)


# ---------- VIEW ----------


def test_poi_dem_co_0_tuong_minh(poi_client):
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        n_loai = conn.execute("SELECT count(DISTINCT loai) FROM poi").fetchone()[0]
        n_xa = conn.execute("SELECT count(*) FROM xa_phuong").fetchone()[0]
        n_dong = conn.execute("SELECT count(*) FROM poi_dem").fetchone()[0]
        so_0 = conn.execute(
            "SELECT count(*) FROM poi_dem WHERE so_luong = 0"
        ).fetchone()[0]
        tong = conn.execute("SELECT sum(so_luong) FROM poi_dem").fetchone()[0]
        gan_xa = conn.execute(
            "SELECT count(*) FROM poi WHERE ma_xa IS NOT NULL"
        ).fetchone()[0]
    assert n_dong == n_xa * n_loai  # đủ mọi tổ hợp (xã, loại)
    assert so_0 > 0  # xã không có điểm vẫn có dòng 0
    assert tong == gan_xa


def test_chi_tieu_xa(poi_client):
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        rows = conn.execute(
            "SELECT ma_xa, so_diem_ban, khoang_cach_buu_cuc FROM chi_tieu_xa"
        ).fetchall()
    assert len(rows) == 94
    assert all(r[1] is not None and r[1] >= 0 for r in rows)
    # bưu cục gần nhất của xã nào trong Đà Nẵng trên đất liền cũng dưới 60 km; Hoàng Sa (20333) ở xa
    assert all(r[2] is not None and (0 <= r[2] < 60 or r[0] == "20333") for r in rows)


# ---------- /api/nganh + POST /api/mpi ----------


def mpi(client, nganh, **kw):
    return client.post("/api/mpi", json={"ma_tinh": DA_NANG, "nganh": nganh, **kw})


def test_mpi_my_pham(poi_client):
    r = mpi(poi_client, "my_pham")
    assert r.status_code == 200
    d = r.json()
    assert set(d) == {"trong_so_da_chuan_hoa", "xep_hang", "geojson"}
    assert set(d["trong_so_da_chuan_hoa"]) == KEYS_NGANH
    assert sum(d["trong_so_da_chuan_hoa"].values()) == pytest.approx(1)
    assert len(d["xep_hang"]) == 93  # trừ đặc khu Hoàng Sa
    dau = d["xep_hang"][0]
    assert set(dau) == {"ma", "ten", "mpi", "hang", "thanh_phan", "gia_tri", "thieu_du_lieu"}
    assert set(dau["gia_tri"]) == set(dau["thanh_phan"])
    assert dau["hang"] == 1 and 0 <= dau["mpi"] <= 100
    fc = d["geojson"]
    assert len(fc["features"]) == 93
    assert fc["features"][0]["geometry"]["type"] == "MultiPolygon"
    assert set(fc["features"][0]["properties"]) == {
        "ma_xa",
        "ten",
        "ma_tinh",
        "mpi",
        "hang",
    }
    # mpi trên bản đồ khớp bảng xếp hạng
    theo_ma = {f["properties"]["ma_xa"]: f["properties"]["mpi"] for f in fc["features"]}
    assert all(theo_ma[x["ma"]] == x["mpi"] for x in d["xep_hang"])


def test_mpi_doi_nganh_doi_xep_hang(poi_client):
    def top(nganh):
        return [x["ma"] for x in mpi(poi_client, nganh).json()["xep_hang"][:10]]

    assert top("my_pham") != top("an_uong")


def test_mpi_trong_so_tu_chia_lai(poi_client):
    r = mpi(poi_client, "my_pham", trong_so={"dan_so": 3, "mat_do": 2, "so_doi_thu": 1})
    assert r.status_code == 200
    w = r.json()["trong_so_da_chuan_hoa"]
    assert w["dan_so"] == pytest.approx(0.5) and w["so_diem_ban"] == 0


@pytest.mark.parametrize(
    "trong_so", [{"dan_so": -1}, {"dan_so": 0, "mat_do": 0}, {"khong_co": 1}]
)
def test_mpi_trong_so_sai_tra_422(poi_client, trong_so):
    assert mpi(poi_client, "my_pham", trong_so=trong_so).status_code == 422


def test_mpi_nganh_la_tra_422(poi_client):
    assert mpi(poi_client, "y_te").status_code == 422


def test_mpi_tinh_khong_ton_tai_va_chua_co_xa(poi_client):
    assert (
        poi_client.post(
            "/api/mpi", json={"ma_tinh": "99", "nganh": "my_pham"}
        ).status_code
        == 404
    )
    # tỉnh có trong CSDL nhưng chưa có dữ liệu cấp xã
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        ma = conn.execute(
            "SELECT ma_tinh FROM tinh t WHERE NOT EXISTS"
            " (SELECT 1 FROM xa_phuong x WHERE x.ma_tinh = t.ma_tinh) ORDER BY ma_tinh LIMIT 1"
        ).fetchone()[0]
    assert (
        poi_client.post(
            "/api/mpi", json={"ma_tinh": ma, "nganh": "my_pham"}
        ).status_code
        == 409
    )
