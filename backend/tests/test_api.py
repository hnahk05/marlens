import pytest

DA_NANG = "48"
HAI_CHAU = "20242"


def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok"}


def test_cors_cho_frontend(client):
    r = client.get("/api/health", headers={"Origin": "http://localhost:5173"})
    assert r.headers["access-control-allow-origin"] == "http://localhost:5173"


# ---------- /api/provinces ----------


def test_provinces_du_34_tinh(db_client):
    r = db_client.get("/api/provinces")
    assert r.status_code == 200
    data = r.json()
    assert len(data) == 34
    hn = next(t for t in data if t["ma_tinh"] == DA_NANG)
    assert set(hn) == {"ma_tinh", "ten", "loai", "dien_tich_km2", "dan_so", "mat_do"}
    assert hn["ten"] == "Đà Nẵng"
    assert isinstance(hn["dan_so"], int)
    assert hn["mat_do"] == pytest.approx(hn["dan_so"] / hn["dien_tich_km2"], abs=0.1)


def test_wards_da_nang(db_client):
    r = db_client.get(f"/api/provinces/{DA_NANG}/wards")
    assert r.status_code == 200
    data = r.json()
    assert len(data) == 94
    assert all(len(x["ma_xa"]) == 5 and x["ma_tinh"] == DA_NANG for x in data)
    assert data[0]["ma_xa"] == "20194"  # Hải Vân, sắp theo mã


def test_wards_tinh_khong_ton_tai(db_client):
    assert db_client.get("/api/provinces/99/wards").status_code == 404


def test_wards_ma_sai_dinh_dang(client):
    assert client.get("/api/provinces/1/wards").status_code == 422


# ---------- /api/geo ----------


def test_geo_provinces(db_client):
    r = db_client.get("/api/geo/provinces")
    assert r.status_code == 200
    assert len(r.content) < 3 * 1024 * 1024  # tiêu chí GĐ2: dưới 3 MB
    fc = r.json()
    assert fc["type"] == "FeatureCollection"
    assert len(fc["features"]) == 34
    f = fc["features"][0]
    assert f["geometry"]["type"] == "MultiPolygon"
    assert {"ma_tinh", "ten", "loai", "dien_tich_km2", "dan_so", "mat_do"} <= set(
        f["properties"]
    )


def test_geo_wards_da_nang(db_client):
    r = db_client.get("/api/geo/wards", params={"ma_tinh": DA_NANG})
    assert r.status_code == 200
    fc = r.json()
    assert len(fc["features"]) == 94
    p = fc["features"][0]["properties"]
    assert p["ma_xa"] == "20194"
    assert p["mpi"] is None
    lng, lat = fc["features"][0]["geometry"]["coordinates"][0][0][0]
    assert 107 < lng < 109 and 14.5 < lat < 16.5  # [kinh độ, vĩ độ]


def test_geo_wards_thieu_ma_tinh(client):
    assert client.get("/api/geo/wards").status_code == 422


def test_geo_wards_tinh_khong_ton_tai(db_client):
    assert db_client.get("/api/geo/wards", params={"ma_tinh": "99"}).status_code == 404


# ---------- /api/statistics ----------


def test_statistics_tinh(db_client):
    r = db_client.get(f"/api/statistics/{DA_NANG}")
    assert r.status_code == 200
    s = r.json()
    assert s["ma"] == DA_NANG and s["cap"] == "tinh" and s["ten"] == "Đà Nẵng"
    ct = {c["ma_chi_tieu"]: c for c in s["chi_tieu"]}
    assert set(ct) == {"dan_so", "dien_tich_km2", "mat_do", "so_poi", "so_cong_ty", "km_duong"}
    for c in ct.values():
        assert set(c) == {
            "ma_chi_tieu",
            "ten",
            "gia_tri",
            "don_vi",
            "ky",
            "nguon",
            "loai_du_lieu",
        }
        assert c["gia_tri"] is not None and c["ky"] and c["nguon"]
    assert ct["dan_so"]["don_vi"] == "người"


def test_statistics_xa(db_client):
    s = db_client.get(f"/api/statistics/{HAI_CHAU}").json()
    assert s["cap"] == "xa" and s["ten"] == "Hải Châu"


@pytest.mark.parametrize("ma", ["99", "99999", "abc", "123"])
def test_statistics_khong_ton_tai(db_client, ma):
    assert db_client.get(f"/api/statistics/{ma}").status_code == 404
