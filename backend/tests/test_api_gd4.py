"""Test API GĐ4: /api/compare, thời gian phản hồi và index của views.sql.

Phần không cần CSDL chạy luôn. Phần còn lại cần PostGIS đã nạp dữ liệu (hoặc seed.sql)
và views.sql; thiếu thì bỏ qua (fixture poi_client trong conftest.py).
"""

import os
import time

import psycopg
import pytest

from tests.test_api_gd3 import DA_NANG, HAI_CHAU, KEYS_NGANH

THANH_KHE = "20209"
CHI_TIEU_XA = [
    "dan_so",
    "dien_tich_km2",
    "mat_do",
    "so_diem_ban",
    "khoang_cach_buu_cuc",
    "suc_mua",
    "so_diem_tham_quan",
]
KEYS_KHU_VUC = {
    "ma", "cap", "ten", "loai", "ma_tinh", "ten_tinh", "tam", "chi_tieu",
    "buu_cuc_gan_nhat", "mpi", "hang", "tong_so_xa", "thanh_phan", "thieu_du_lieu",
}  # fmt: skip


def compare(client, ma, **params):
    return client.get("/api/compare", params={"ma": ma, **params})


# ---------- không cần CSDL: 422 trước khi chạm CSDL ----------


@pytest.mark.parametrize(
    "ma",
    [
        "20242",  # 1 mã
        "20242,20209,20275,20263",  # 4 mã
        "20242,20242",  # trùng
        "20242,48",  # khác cấp
        "20242,abcde",  # không phải số
        "0242,20209",  # sai độ dài
        ",,",
    ],
)
def test_compare_ma_sai_tra_422(client, ma):
    assert compare(client, ma).status_code == 422


def test_compare_thieu_ma_tra_422(client):
    assert client.get("/api/compare").status_code == 422


def test_compare_nganh_la_tra_422(client):
    assert compare(client, "20242,20209", nganh="khong_co").status_code == 422


# ---------- cần CSDL ----------


def test_compare_ma_khong_ton_tai_tra_404(poi_client):
    r = compare(poi_client, f"{HAI_CHAU},99999")
    assert r.status_code == 404
    assert "99999" in r.json()["detail"]


def test_compare_hai_xa_khong_nganh(poi_client):
    r = compare(poi_client, f" {THANH_KHE} , {HAI_CHAU} ")  # có khoảng trắng vẫn nhận
    assert r.status_code == 200
    d = r.json()
    assert d["nganh"] is None and d["trong_so_da_chuan_hoa"] is None
    kv = d["khu_vuc"]
    assert [k["ma"] for k in kv] == [THANH_KHE, HAI_CHAU]  # giữ thứ tự người dùng chọn
    for k in kv:
        assert set(k) == KEYS_KHU_VUC
        assert k["cap"] == "xa" and k["ma_tinh"] == DA_NANG and k["ten_tinh"] == "Đà Nẵng"
        assert [c["ma_chi_tieu"] for c in k["chi_tieu"]] == CHI_TIEU_XA
        assert k["mpi"] is None and k["hang"] is None and k["thanh_phan"] is None
        lng, lat = k["tam"]
        assert 108 < lng < 108.4 and 15.9 < lat < 16.2
        bc = k["buu_cuc_gan_nhat"]
        assert bc is not None and len(bc["toa_do"]) == 2
        km = next(c for c in k["chi_tieu"] if c["ma_chi_tieu"] == "khoang_cach_buu_cuc")
        assert km["gia_tri"] == bc["khoang_cach_km"] >= 0


def test_compare_khop_statistics(poi_client):
    """Dân số, diện tích, mật độ giống hệt /api/statistics."""
    kv = compare(poi_client, f"{HAI_CHAU},{THANH_KHE}").json()["khu_vuc"]
    for k in kv:
        st = poi_client.get(f"/api/statistics/{k['ma']}").json()
        assert k["chi_tieu"][:3] == st["chi_tieu"][:3]


def test_compare_khop_view_chi_tieu_xa(poi_client):
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        so_diem_ban, km = conn.execute(
            "SELECT so_diem_ban, khoang_cach_buu_cuc FROM chi_tieu_xa WHERE ma_xa = %s",
            (HAI_CHAU,),
        ).fetchone()
    k = compare(poi_client, f"{HAI_CHAU},{THANH_KHE}").json()["khu_vuc"][0]
    gia_tri = {c["ma_chi_tieu"]: c["gia_tri"] for c in k["chi_tieu"]}
    assert gia_tri["so_diem_ban"] == so_diem_ban
    assert gia_tri["khoang_cach_buu_cuc"] == pytest.approx(km, abs=0.005)


def test_compare_co_nganh_khop_mpi(poi_client):
    r = compare(poi_client, f"{HAI_CHAU},{THANH_KHE},20275", nganh="my_pham")
    assert r.status_code == 200
    d = r.json()
    assert d["nganh"] == "my_pham"
    assert set(d["trong_so_da_chuan_hoa"]) == KEYS_NGANH
    xep_hang = {
        x["ma"]: x
        for x in poi_client.post(
            "/api/mpi", json={"ma_tinh": DA_NANG, "nganh": "my_pham"}
        ).json()["xep_hang"]
    }
    for k in d["khu_vuc"]:
        assert k["chi_tieu"][-1]["ma_chi_tieu"] == "so_doi_thu"
        assert k["tong_so_xa"] == len(xep_hang)
        x = xep_hang[k["ma"]]
        assert (k["mpi"], k["hang"], k["thanh_phan"], k["thieu_du_lieu"]) == (
            x["mpi"], x["hang"], x["thanh_phan"], x["thieu_du_lieu"],
        )  # fmt: skip


def test_compare_so_doi_thu_khop_poi_dem(poi_client):
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        n = conn.execute(
            "SELECT so_luong FROM poi_dem WHERE ma_xa = %s AND loai = 'an_uong'",
            (HAI_CHAU,),
        ).fetchone()[0]
    k = compare(poi_client, f"{HAI_CHAU},{THANH_KHE}", nganh="an_uong").json()["khu_vuc"][
        0
    ]
    assert k["chi_tieu"][-1]["gia_tri"] == n


def test_compare_hai_tinh(poi_client):
    r = compare(poi_client, "01,79")
    assert r.status_code == 200
    kv = r.json()["khu_vuc"]
    assert [k["cap"] for k in kv] == ["tinh", "tinh"]
    for k in kv:
        assert [c["ma_chi_tieu"] for c in k["chi_tieu"]] == CHI_TIEU_XA[:3]
        assert k["buu_cuc_gan_nhat"] is None and k["mpi"] is None
        assert k["ten_tinh"] == k["ten"]


# ---------- hiệu năng (mục tiêu GĐ4: mỗi API < 1 s) ----------


def test_views_co_index(poi_client):
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        ten = {
            r[0]
            for r in conn.execute(
                "SELECT indexname FROM pg_indexes WHERE tablename = 'poi'"
            )
        }
    assert {"poi_ma_xa_loai_idx", "poi_buu_cuc_geom_idx"} <= ten


@pytest.mark.parametrize(
    "method,url,body",
    [
        ("GET", "/api/geo/provinces", None),
        ("GET", f"/api/geo/wards?ma_tinh={DA_NANG}", None),
        ("GET", "/api/pois", None),
        ("GET", f"/api/filter?ma_tinh={DA_NANG}&chua_co_buu_cuc=true", None),
        ("POST", "/api/mpi", {"ma_tinh": DA_NANG, "nganh": "my_pham"}),
        ("GET", f"/api/compare?ma={HAI_CHAU},{THANH_KHE},20275&nganh=my_pham", None),
    ],
)
def test_api_duoi_1_giay(poi_client, method, url, body):
    poi_client.request(method, url, json=body)  # lần đầu: nạp cache, mở kết nối
    t = time.perf_counter()
    r = poi_client.request(method, url, json=body)
    assert r.status_code == 200
    assert time.perf_counter() - t < 1.0
