"""Test thị trường & nhu cầu: thiếu cung (Poisson), phân cụm K-means, API /api/thi-truong/*."""

import math

import numpy as np
import pandas as pd
import pytest

from app.thi_truong.phan_cum import (
    DAC_TRUNG,
    dat_ten_cum,
    kmeans,
    silhouette,
    tinh_dac_trung,
)
from app.thi_truong.thieu_cung import muc_do, poisson_cdf, tinh_thieu_cung

# ---------- Hàm thuần, không cần CSDL ----------


def test_poisson_cdf_khop_cong_thuc():
    # P(X ≤ 0) = e^-λ; P(X ≤ 1) = e^-λ (1 + λ)
    assert poisson_cdf(0, 3.0) == pytest.approx(math.exp(-3))
    assert poisson_cdf(1, 3.0) == pytest.approx(math.exp(-3) * 4)
    assert poisson_cdf(-1, 3.0) == 0.0
    assert poisson_cdf(5, 0) == 1.0
    # λ lớn không tràn số, và tại trung bình xác suất gần 0,5
    assert 0.45 < poisson_cdf(500, 500.0) < 0.55


@pytest.mark.parametrize(
    ("thuc_te", "ky_vong", "muc"),
    [
        (0, 1.5, "it_du_lieu"),  # kỳ vọng quá nhỏ: không kết luận
        (2, 20.0, "thieu"),  # 10% kỳ vọng, p rất nhỏ
        (2, 3.0, "can_bang"),  # thấp hơn nhưng có thể do ngẫu nhiên
        (20, 20.0, "can_bang"),
        (60, 20.0, "du"),
        (4, 2.5, "can_bang"),  # 160% nhưng kỳ vọng nhỏ, chưa đủ ý nghĩa
    ],
)
def test_muc_do(thuc_te, ky_vong, muc):
    assert muc_do(thuc_te, ky_vong)[0] == muc


def test_thieu_cung_so_trong_cung_nhom():
    """Kỳ vọng theo trung vị của nhóm: xã đông dân mà ít điểm bị gắn thiếu, xã trung tâm du lịch
    nhiều điểm không kéo kỳ vọng của các xã khác lên."""
    xa = pd.DataFrame(
        {"ten": list("ABCDE"), "dan_so": [100_000, 100_000, 100_000, 100_000, 10_000]},
        index=["1", "2", "3", "4", "5"],
    )
    poi = pd.DataFrame({"tien_loi": [50, 48, 52, 5, 400], "khac": [1, 1, 1, 1, 1]}, index=xa.index)
    bang, chung = tinh_thieu_cung(xa, poi, ["tien_loi"], pd.Series(0, index=xa.index))
    # trung vị điểm/10.000 dân = 5 → kỳ vọng 50 cho xã 100.000 dân
    assert bang.loc["1", "ky_vong"] == pytest.approx(50)
    assert bang.loc["4", "muc"] == "thieu"
    assert bang.loc["4", "khoang_trong"] == pytest.approx(45)
    assert bang.loc["5", "muc"] == "du"
    assert {bang.loc[m, "muc"] for m in "123"} == {"can_bang"}
    assert chung["tong_diem"] == 555 and chung["it_du_lieu"] is False
    assert chung["muc_pho_bien"] == {"0": 5.0}


def test_thieu_cung_bo_xa_khong_co_dan_so():
    xa = pd.DataFrame({"ten": ["A", "B"], "dan_so": [5000, None]}, index=["1", "2"])
    poi = pd.DataFrame({"y_te": [3, 9]}, index=xa.index)
    bang, _ = tinh_thieu_cung(xa, poi, ["y_te", "loai_chua_co"])
    assert list(bang.index) == ["1"]


def _ba_dam_diem(seed=1):
    rng = np.random.default_rng(seed)
    tam = np.array([[0, 0], [10, 0], [0, 10]])
    return np.vstack([c + rng.normal(0, 0.5, (20, 2)) for c in tam])


def test_kmeans_tim_dung_cum_va_on_dinh():
    x = _ba_dam_diem()
    nhan, _, _ = kmeans(x, 3)
    # mỗi đám 20 điểm nằm trọn trong một cụm
    assert sorted(np.bincount(nhan)) == [20, 20, 20]
    assert all(len(set(nhan[i : i + 20])) == 1 for i in (0, 20, 40))
    # cùng dữ liệu, cùng kết quả
    assert (kmeans(x, 3)[0] == nhan).all()
    with pytest.raises(ValueError):
        kmeans(x, 0)


def test_silhouette_cao_khi_cum_tach_bach():
    x = _ba_dam_diem()
    nhan, _, _ = kmeans(x, 3)
    assert silhouette(x, nhan) > 0.8
    assert silhouette(x, np.zeros(len(x), dtype=int)) == 0.0
    # gán bừa thì silhouette thấp hơn hẳn
    assert silhouette(x, np.arange(len(x)) % 3) < 0.1


def test_dat_ten_cum():
    i = {c: DAC_TRUNG.index(c) for c in DAC_TRUNG}
    tam = np.zeros((5, len(DAC_TRUNG)))
    tam[0, [i["mat_do"], i["poi_km2"], i["cong_ty_km2"]]] = 2  # lõi đô thị
    tam[1, i["ty_le_du_lich"]] = 2
    tam[2, i["ty_le_san_xuat"]] = 2
    tam[3, i["mat_do"]] = -1.5
    assert dat_ten_cum(tam) == ["loi_do_thi", "du_lich", "san_xuat", "thua_dan", "dan_cu"]
    # không cụm nào nổi bật thì đều là dân cư
    assert dat_ten_cum(np.zeros((3, len(DAC_TRUNG)))) == ["dan_cu"] * 3


def test_dac_trung_lam_tron_ty_le():
    """Xã 2 POI (1 nhà nghỉ) không bị coi là 50% du lịch: tỉ lệ kéo về mức chung."""
    xa = pd.DataFrame(
        {"dan_so": [1000, 50_000], "dien_tich_km2": [10.0, 5.0]}, index=["1", "2"]
    )
    poi = pd.DataFrame({"luu_tru": [1, 10], "an_uong": [1, 990]}, index=xa.index)
    cong_ty = pd.DataFrame({"san_xuat": [0, 10], "khac": [0, 90]}, index=xa.index)
    bang = tinh_dac_trung(xa, poi, cong_ty)
    assert bang.loc["1", "ty_le_du_lich"] < 0.1
    assert bang.loc["2", "mat_do"] == pytest.approx(10_000)
    assert bang.loc["2", "poi_km2"] == pytest.approx(200)


# ---------- API, cần CSDL Đà Nẵng ----------


@pytest.mark.parametrize(
    "url",
    [
        "/api/thi-truong/phan-cum?k=1",
        "/api/thi-truong/phan-cum?k=9",
        "/api/thi-truong/thieu-cung?nhom=khong_co",
        "/api/thi-truong/tong-quan?ma_tinh=4",
    ],
)
def test_tham_so_sai_tra_422(client, url):
    assert client.get(url).status_code == 422


def test_tinh_khong_co_hoac_chua_co_xa(poi_client):
    assert poi_client.get("/api/thi-truong/tong-quan?ma_tinh=99").status_code == 404
    # tỉnh có trong CSDL nhưng chưa nạp xã/phường
    assert poi_client.get("/api/thi-truong/tong-quan?ma_tinh=01").status_code == 409


def test_phan_cum_da_nang(poi_client):
    r = poi_client.get("/api/thi-truong/phan-cum?k=5")
    assert r.status_code == 200
    d = r.json()
    assert d["k"] == 5 and len(d["cum"]) == 5
    assert len(d["xa"]) == 93  # 94 đơn vị trừ đặc khu Hoàng Sa
    assert sum(c["so_xa"] for c in d["cum"]) == 93
    assert {c["kieu"] for c in d["cum"]} >= {"loi_do_thi", "thua_dan"}
    assert [x["k"] for x in d["danh_gia"]] == list(range(2, 9))
    assert -1 <= d["silhouette"] <= 1
    cum_cua = {x["ten"]: d["cum"][x["cum"]]["kieu"] for x in d["xa"]}
    assert cum_cua["Hải Châu"] == "loi_do_thi"
    assert cum_cua["Thanh Khê"] == "loi_do_thi"


def test_thieu_cung_da_nang(poi_client):
    r = poi_client.get("/api/thi-truong/thieu-cung?nhom=mua_sam")
    assert r.status_code == 200
    d = r.json()
    assert d["loai_poi"] == ["cho", "sieu_thi", "tien_loi", "tttm"]
    assert len(d["xa"]) == 93 and sum(d["dem_muc"].values()) == 93
    assert d["it_du_lieu"] is False
    thieu = [x for x in d["xa"] if x["muc"] == "thieu"]
    assert thieu, "phải có ít nhất một xã thiếu cung bách hóa"
    for x in thieu:
        assert x["so_diem"] < 0.8 * x["ky_vong"] and x["p"] <= 0.05
    # xếp theo khoảng trống giảm dần
    kt = [x["khoang_trong"] for x in d["xa"]]
    assert kt == sorted(kt, reverse=True)


def test_thieu_cung_nhom_it_du_lieu(poi_client):
    d = poi_client.get("/api/thi-truong/thieu-cung?nhom=my_pham").json()
    assert d["it_du_lieu"] is True


def test_tong_quan_da_nang(poi_client):
    d = poi_client.get("/api/thi-truong/tong-quan").json()
    assert d["so_xa"] == 93
    assert d["so_poi"] == sum(r["so_luong"] for r in d["poi_theo_loai"])
    assert d["so_cong_ty"] == sum(r["so_luong"] for r in d["cong_ty_theo_nhom"])
    assert len(d["nhu_cau"]) == 9 and len(d["top_xa_poi"]) == 10
    assert d["km_duong"] > 1000
