"""Test tab Doanh nghiệp (GĐ6): lọc công ty theo nhóm, thống kê theo xã, cụm DBSCAN."""

import os

import psycopg
import pytest

from app.routers.doanh_nghiep import toi_thieu_mac_dinh


def test_nguong_tu_chon_theo_so_cong_ty():
    assert toi_thieu_mac_dinh(3147) == 13
    assert toi_thieu_mac_dinh(252) == 4
    assert toi_thieu_mac_dinh(0) == 4


@pytest.mark.parametrize("params", [
    {"ban_kinh_m": 10},
    {"ban_kinh_m": 5000},
    {"toi_thieu": 2},
    {"ma_tinh": "abc"},
])
def test_tham_so_sai_tra_422(client, params):
    assert client.get("/api/doanh-nghiep", params=params).status_code == 422


def test_nhom_la_tra_422(poi_client):
    r = poi_client.get("/api/doanh-nghiep", params={"nhom": "cong_nghe,khong_co"})
    assert r.status_code == 422 and "khong_co" in r.json()["detail"]


@pytest.fixture(scope="module")
def conn(poi_client):
    with psycopg.connect(os.environ["DATABASE_URL"]) as c:
        yield c


def test_tat_ca_nhom(poi_client, conn):
    d = poi_client.get("/api/doanh-nghiep").json()
    assert d["tong"] == d["tong_tat_ca"] == conn.execute("SELECT count(*) FROM cong_ty").fetchone()[0]
    assert sum(d["theo_nhom"].values()) == d["tong"]
    assert d["toi_thieu"] == toi_thieu_mac_dinh(d["tong"]) and d["ban_kinh_m"] == 200
    # Mọi công ty đều gán được xã nên tổng theo xã bằng tổng
    assert sum(x["so_cong_ty"] for x in d["theo_xa"]) == d["tong"]
    so = [x["so_cong_ty"] for x in d["theo_xa"]]
    assert so == sorted(so, reverse=True)
    cum = d["cum"]["features"]
    assert len(cum) >= 5
    assert [f["properties"]["hang"] for f in cum] == list(range(1, len(cum) + 1))
    assert d["trong_cum"] == sum(f["properties"]["so_cong_ty"] for f in cum) <= d["tong"]
    for f in cum:
        p = f["properties"]
        assert p["so_cong_ty"] >= d["toi_thieu"]
        assert sum(p["theo_nhom"].values()) == p["so_cong_ty"]
        assert p["theo_nhom"][p["nhom_chinh"]] == max(p["theo_nhom"].values())
        assert f["geometry"]["type"] == "Polygon"


def test_loc_mot_nhom(poi_client, conn):
    d = poi_client.get("/api/doanh-nghiep", params={"nhom": "xay_dung_bds"}).json()
    n = conn.execute("SELECT count(*) FROM cong_ty WHERE nhom = 'xay_dung_bds'").fetchone()[0]
    assert d["nhom"] == ["xay_dung_bds"] and d["tong"] == n < d["tong_tat_ca"] and d["theo_nhom"] == {"xay_dung_bds": n}
    assert d["cum"]["features"], "nhóm xây dựng, bất động sản phải có cụm"
    assert all(f["properties"]["theo_nhom"].keys() == {"xay_dung_bds"} for f in d["cum"]["features"])


def test_cum_nam_trong_duong_bao(poi_client, conn):
    """Công ty của cụm lớn nhất nằm trong đường bao của cụm (đếm lại bằng PostGIS)."""
    import json

    d = poi_client.get("/api/doanh-nghiep", params={"nhom": "cong_nghe", "toi_thieu": 3}).json()
    f = d["cum"]["features"][0]
    n = conn.execute(
        "SELECT count(*) FROM cong_ty WHERE nhom = 'cong_nghe' AND ST_Intersects(geom, ST_GeomFromGeoJSON(%s))",
        (json.dumps(f["geometry"]),),
    ).fetchone()[0]
    assert n >= f["properties"]["so_cong_ty"]
