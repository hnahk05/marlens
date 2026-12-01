import pytest

HA_NOI = "01"
BA_DINH = "00004"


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
    hn = next(t for t in data if t["ma_tinh"] == HA_NOI)
    assert set(hn) == {"ma_tinh", "ten", "loai", "dien_tich_km2", "dan_so", "mat_do"}
    assert hn["ten"] == "Hà Nội"
    assert isinstance(hn["dan_so"], int)
    assert hn["mat_do"] == pytest.approx(hn["dan_so"] / hn["dien_tich_km2"], abs=0.1)


def test_wards_ha_noi(db_client):
    r = db_client.get(f"/api/provinces/{HA_NOI}/wards")
    assert r.status_code == 200
    data = r.json()
    assert len(data) == 126
    assert all(len(x["ma_xa"]) == 5 and x["ma_tinh"] == HA_NOI for x in data)
    assert data[0]["ma_xa"] == BA_DINH  # giữ số 0 ở đầu, sắp theo mã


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


def test_geo_wards_ha_noi(db_client):
    r = db_client.get("/api/geo/wards", params={"ma_tinh": HA_NOI})
    assert r.status_code == 200
    fc = r.json()
    assert len(fc["features"]) == 126
    p = fc["features"][0]["properties"]
    assert p["ma_xa"] == BA_DINH
    assert p["mpi"] is None
    lng, lat = fc["features"][0]["geometry"]["coordinates"][0][0][0]
    assert 105 < lng < 106.5 and 20.5 < lat < 21.5  # [kinh độ, vĩ độ]


def test_geo_wards_thieu_ma_tinh(client):
    assert client.get("/api/geo/wards").status_code == 422


def test_geo_wards_tinh_khong_ton_tai(db_client):
    assert db_client.get("/api/geo/wards", params={"ma_tinh": "99"}).status_code == 404


# ---------- /api/statistics ----------


def test_statistics_tinh(db_client):
    r = db_client.get(f"/api/statistics/{HA_NOI}")
    assert r.status_code == 200
    s = r.json()
    assert s["ma"] == HA_NOI and s["cap"] == "tinh" and s["ten"] == "Hà Nội"
    ct = {c["ma_chi_tieu"]: c for c in s["chi_tieu"]}
    assert set(ct) == {"dan_so", "dien_tich_km2", "mat_do"}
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
    s = db_client.get(f"/api/statistics/{BA_DINH}").json()
    assert s["cap"] == "xa" and s["ten"] == "Ba Đình"


@pytest.mark.parametrize("ma", ["99", "99999", "abc", "123"])
def test_statistics_khong_ton_tai(db_client, ma):
    assert db_client.get(f"/api/statistics/{ma}").status_code == 404
