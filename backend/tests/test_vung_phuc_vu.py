"""Test vùng phục vụ (GĐ6): đồ thị mạng đường trên dữ liệu giả và API trên CSDL Đà Nẵng."""

import os

import numpy as np
import psycopg
import pytest

from app.vung_phuc_vu.mang_duong import MangDuong, gop_luoi, toc_do

# 0,001 độ vĩ ≈ 110,6 m. Ba con đường giả quanh kinh độ 108,2:
#   A ──1── B ──2── C      (đường 1 và 2 nối nhau ở B, 36 km/h = 10 m/s)
#           │
#           3 (đi xuống từ B, 18 km/h = 5 m/s, có đỉnh giữa)
LNG = 108.2
A = (LNG, 16.000)
B = (LNG, 16.001)
C = (LNG, 16.002)
GIUA = (LNG + 0.0005, 16.001)
D = (LNG + 0.001, 16.001)
M = 110.574  # mét giữa hai điểm cách 0,001 độ vĩ


def k(p):
    return round(p[0], 6), round(p[1], 6)


@pytest.fixture(scope="module")
def mang():
    return MangDuong(
        [np.array([A, B]), np.array([B, C]), np.array([B, GIUA, D])],
        [36, 36, 18],
    )


def test_toc_do_theo_loai_duong():
    assert toc_do("primary") == 40 and toc_do("primary_link") == 40
    assert toc_do("residential") == 20
    assert toc_do("loai_la") == 20 and toc_do(None) == 20


def test_do_thi_chi_giu_nut_giao(mang):
    # Nút: A, B, C, D (đỉnh giữa của đường 3 không phải nút)
    assert mang.so_nut == 4
    assert len(mang.canh_a) == 3


def test_thoi_gian_toi_dinh(mang):
    kq = mang.vung_toi_duoc(*A, giay=60)
    t = {k(p): g for p, g in zip(zip(kq.lng, kq.lat), kq.giay)}
    assert t[k(A)] == pytest.approx(0, abs=1e-6)
    assert t[k(B)] == pytest.approx(M / 10, rel=1e-3)
    assert t[k(C)] == pytest.approx(2 * M / 10, rel=1e-3)
    # B -> D dài ~106 m (theo kinh độ), đi 5 m/s
    dx = 0.001 * 110_574 * np.cos(np.radians(mang.lat0))
    assert t[k(D)] == pytest.approx(M / 10 + dx / 5, rel=1e-3)
    assert kq.diem_xuat_phat == A and kq.cach_duong_m == pytest.approx(0, abs=0.01)


def test_nguong_thoi_gian_cat_vung(mang):
    kq = mang.vung_toi_duoc(*A, giay=17)  # tới B (~11 s) nhưng chưa tới C (~22 s) hay D (~32 s)
    diem = {k(p) for p in zip(kq.lng, kq.lat)}
    assert k(A) in diem and k(B) in diem and k(C) not in diem and k(D) not in diem
    assert (kq.giay <= 17).all()
    # Điểm lấy mẫu giữa B và C (~16,6 s) có, nhưng chưa tới C
    tren_bc = kq.lat[(kq.lng == LNG) & (kq.lat > B[1])]
    assert tren_bc.size and tren_bc.max() < C[1]


def test_xuat_phat_giua_doan(mang):
    """Chọn điểm giữa A và B: đi được cả hai chiều."""
    giua_ab = np.array([[LNG, 16.0], *[[LNG, 16.0 + i * 0.0001] for i in range(1, 10)], [LNG, 16.001]])
    m = MangDuong([giua_ab, np.array([B, C])], [36, 36])
    kq = m.vung_toi_duoc(LNG + 0.00001, 16.0005, giay=6)
    assert kq.diem_xuat_phat == (LNG, 16.0005)
    assert kq.lat.min() < 16.0005 < kq.lat.max()
    assert k(B) in {k(p) for p in zip(kq.lng, kq.lat)}  # B cách ~55 m = 5,5 s


def test_gop_luoi_giu_moi_o_mot_diem():
    lng = np.array([108.2, 108.20001, 108.21])
    lat = np.array([16.0, 16.00001, 16.0])
    x, _ = gop_luoi(lng, lat, 50, 16.0)
    assert len(x) == 2


# ---------- API ----------

HAI_CHAU_TAM = {"lng": 108.2208, "lat": 16.0678}


@pytest.mark.parametrize("params", [
    {"lng": 108.22},  # thiếu vĩ độ
    {**HAI_CHAU_TAM, "phut": 0},
    {**HAI_CHAU_TAM, "phut": 31},
    {**HAI_CHAU_TAM, "nganh": "khong_co"},
    {**HAI_CHAU_TAM, "ma_tinh": "4"},
])
def test_tham_so_sai_tra_422(client, params):
    assert client.get("/api/vung-phuc-vu", params=params).status_code == 422


def test_diem_ngoai_bien_tra_422(poi_client):
    r = poi_client.get("/api/vung-phuc-vu", params={"lng": 108.6, "lat": 16.1})
    assert r.status_code == 422 and "cách đường" in r.json()["detail"]


def test_vung_10_phut_hai_chau(poi_client):
    r = poi_client.get("/api/vung-phuc-vu", params={**HAI_CHAU_TAM, "nganh": "my_pham"})
    assert r.status_code == 200
    d = r.json()
    assert d["phut"] == 10 and d["nganh"] == "my_pham"
    assert d["vung"]["type"] == "MultiPolygon"
    assert 10 < d["dien_tich_km2"] < 200
    assert d["cach_duong_m"] < 100
    # Dân số ước tính = tổng phần dân số theo tỷ lệ diện tích, nằm trong khoảng hợp lý
    assert d["dan_so_uoc_tinh"] == sum(x["dan_so_uoc_tinh"] for x in d["xa_phuong"])
    assert 100_000 < d["dan_so_uoc_tinh"] < 3_200_000
    assert all(0 < x["ty_le"] <= 1 for x in d["xa_phuong"])
    assert "20242" in {x["ma"] for x in d["xa_phuong"]}  # phường Hải Châu
    assert d["doi_thu"]["so_luong"] == len(d["diem_doi_thu"]["features"]) == d["doi_thu"]["theo_loai"]["my_pham"]
    assert all(f["properties"]["loai"] == "my_pham" for f in d["diem_doi_thu"]["features"])


def test_doi_thu_khop_postgis(poi_client):
    """Số đối thủ trả về bằng số POI của ngành nằm trong đa giác (đếm lại bằng PostGIS)."""
    d = poi_client.get("/api/vung-phuc-vu", params={**HAI_CHAU_TAM, "phut": 5, "nganh": "an_uong"}).json()
    import json

    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        n = conn.execute(
            "SELECT count(*) FROM poi WHERE loai = 'an_uong' AND ST_Intersects(geom, ST_GeomFromGeoJSON(%s))",
            (json.dumps(d["vung"]),),
        ).fetchone()[0]
    assert d["doi_thu"]["so_luong"] == n > 0
    assert d["poi_theo_loai"]["an_uong"] == n


def test_them_thoi_gian_vung_lon_hon(poi_client):
    kq = {
        p: poi_client.get("/api/vung-phuc-vu", params={**HAI_CHAU_TAM, "phut": p}).json()
        for p in (5, 10, 15)
    }
    assert kq[5]["dien_tich_km2"] < kq[10]["dien_tich_km2"] < kq[15]["dien_tich_km2"]
    assert kq[5]["dan_so_uoc_tinh"] < kq[10]["dan_so_uoc_tinh"] < kq[15]["dan_so_uoc_tinh"]


def test_nganh_du_lich_dem_co_so_luu_tru(poi_client):
    d = poi_client.get(
        "/api/vung-phuc-vu", params={"lng": 108.33, "lat": 15.88, "nganh": "du_lich_luu_tru"}
    ).json()
    assert d["doi_thu"]["theo_loai"] == {"luu_tru": d["doi_thu"]["so_luong"]}
    assert d["doi_thu"]["so_luong"] > 50  # phố cổ Hội An dày khách sạn, homestay
