import json
from decimal import Decimal
from pathlib import Path

import pandas as pd
import pytest

from app.mpi import mpi

CHI_TIEU = ("dan_so", "mat_do", "so_diem_ban", "khoang_cach_buu_cuc", "so_doi_thu")
CHIEU = dict(zip(CHI_TIEU, (1, 1, 1, -1, -1)))
TRONG_SO_MY_PHAM = dict(zip(CHI_TIEU, (0.25, 0.25, 0.15, 0.20, 0.15)))
# Bộ trọng số mặc định trong nganh.json có thêm 2 chỉ tiêu GĐ6
CHI_TIEU_NGANH = (*CHI_TIEU, "suc_mua", "so_diem_tham_quan")


def test_danh_muc_nganh_dung_cau_hinh_nhom():
    path = Path(__file__).resolve().parents[1] / "app" / "mpi" / "nganh.json"
    assert path.is_file(), "Chưa tạo danh mục ngành"
    nganh = json.loads(path.read_text(encoding="utf-8"))
    expected = {
        "my_pham": (
            "Làm đẹp – mỹ phẩm", ["my_pham"],
            ["shop=cosmetics", "shop=perfumery"], [0.20, 0.20, 0.15, 0.20, 0.10, 0.15, 0],
        ),
        "nha_cua": (
            "Nhà cửa – Đời sống", ["nha_cua"],
            ["shop=houseware", "shop=furniture", "shop=interior_decoration"],
            [0.25, 0.15, 0.15, 0.20, 0.15, 0.10, 0],
        ),
        "thoi_trang": (
            "Thời trang", ["thoi_trang"],
            ["shop=clothes", "shop=shoes", "shop=bag"], [0.20, 0.20, 0.15, 0.15, 0.15, 0.15, 0],
        ),
        "bach_hoa": (
            "Bách hóa – Thực phẩm", ["tien_loi", "sieu_thi"],
            ["shop=convenience", "shop=supermarket"], [0.35, 0.30, 0, 0.05, 0.25, 0.05, 0],
        ),
        "dien_tu": (
            "Điện thoại – Điện tử", ["dien_tu"],
            ["shop=mobile_phone", "shop=electronics", "shop=computer"],
            [0.20, 0.15, 0.20, 0.15, 0.15, 0.15, 0],
        ),
        "an_uong": (
            "Ăn uống", ["an_uong"],
            ["amenity=restaurant", "amenity=cafe", "amenity=fast_food"],
            [0.15, 0.25, 0.20, 0, 0.20, 0.10, 0.10],
        ),
        "du_lich_luu_tru": (
            "Du lịch – lưu trú", ["luu_tru"],
            ["tourism=hotel", "tourism=guest_house", "tourism=hostel", "tourism=motel",
             "tourism=apartment", "tourism=camp_site", "tourism=chalet"],
            [0, 0.10, 0.15, 0, 0.30, 0, 0.45],
        ),
    }
    assert len(nganh) == len(expected)
    assert {item["ma_nganh"] for item in nganh} == expected.keys()
    for item in nganh:
        ten, loai, osm, trong_so = expected[item["ma_nganh"]]
        assert item["ten"] == ten
        assert item["loai_doi_thu"] == loai
        assert sorted(item["osm"]) == sorted(osm)
        assert item["trong_so_mac_dinh"] == dict(zip(CHI_TIEU_NGANH, trong_so))
        assert sum(item["trong_so_mac_dinh"].values()) == pytest.approx(1)


@pytest.fixture
def chuan_hoa():
    assert hasattr(mpi, "chuan_hoa_min_max"), "Chưa triển khai chuẩn hóa min–max"
    return mpi.chuan_hoa_min_max


@pytest.fixture
def tinh_mpi():
    assert hasattr(mpi, "tinh_mpi"), "Chưa triển khai bộ tính MPI"
    return mpi.tinh_mpi


@pytest.mark.parametrize(
    ("gia_tri", "expected"),
    [
        ([10, 20, 30], [0, 0.5, 1]),
        ([7, 7, None], [0.5, 0.5, None]),
        ([None, None], [None, None]),
        ([0, 10, float("inf")], [0, 1, None]),
        ([Decimal("1.5"), Decimal("3.0")], [0, 1]),
    ],
)
def test_chuan_hoa_min_max(chuan_hoa, gia_tri, expected):
    s = pd.Series(gia_tri, index=range(10, 10 + len(gia_tri)))
    result = chuan_hoa(s)
    assert result.index.equals(s.index)
    for actual, want in zip(result, expected):
        if want is None:
            assert pd.isna(actual)
        else:
            assert actual == pytest.approx(want)


def test_mpi_khop_vi_du_tinh_tay(tinh_mpi):
    df = pd.DataFrame(
        [
            ("00003", 20000, 10000, 10, 1, 2),
            ("00001", 60000, 20000, 20, 3, 8),
            ("00002", 40000, 15000, 15, 2, 5),
        ],
        columns=["ma_xa", *CHI_TIEU],
    )
    original = df.copy(deep=True)
    result = tinh_mpi(df, TRONG_SO_MY_PHAM, CHIEU)
    assert result["ma_xa"].tolist() == ["00001", "00002", "00003"]
    assert result["mpi"].tolist() == pytest.approx([65, 50, 35], abs=0.001)
    assert result["hang"].tolist() == [1, 2, 3]
    for key, direction in CHIEU.items():
        expected = [1, 0.5, 0] if direction == 1 else [0, 0.5, 1]
        assert result[f"tp_{key}"].tolist() == pytest.approx(expected)
    pd.testing.assert_frame_equal(df, original)


def test_trong_so_tu_chuan_hoa(tinh_mpi):
    df = pd.DataFrame({"dan_so": [30, 10], "so_doi_thu": [8, 2]})
    params = {"dan_so": 3, "so_doi_thu": 2}
    result = tinh_mpi(df, params, CHIEU)
    assert result["mpi"].tolist() == pytest.approx([60, 40])
    scaled = tinh_mpi(df, {k: v * 10 for k, v in params.items()}, CHIEU)
    assert scaled["mpi"].tolist() == pytest.approx([60, 40])


def test_trong_so_lon_khong_lam_tran_tong(tinh_mpi):
    df = pd.DataFrame({"dan_so": [30, 10], "so_doi_thu": [2, 8]})
    result = tinh_mpi(df, {"dan_so": 1e308, "so_doi_thu": 1e308}, CHIEU)
    assert result["mpi"].tolist() == pytest.approx([100, 0])


def test_thieu_du_lieu_chi_tieu_dang_dung_khong_duoc_xep_hang(tinh_mpi):
    df = pd.DataFrame({"dan_so": [10, 20, 30], "so_doi_thu": [0, None, 2]})
    result = tinh_mpi(df, {"dan_so": 1, "so_doi_thu": 1}, CHIEU)
    assert result.index.tolist() == [0, 2, 1]
    assert result.loc[0, "mpi"] == pytest.approx(50)
    assert result.loc[0, "thieu_du_lieu"] == []
    assert pd.isna(result.loc[1, "mpi"])
    assert pd.isna(result.loc[1, "hang"])
    assert result.loc[1, "thieu_du_lieu"] == ["so_doi_thu"]


def test_thieu_ca_cot_dang_dung_duoc_danh_dau_thieu(tinh_mpi):
    df = pd.DataFrame({"dan_so": [10, 20]})
    result = tinh_mpi(df, {"dan_so": 1, "so_doi_thu": 1}, CHIEU)
    assert result["mpi"].isna().all()
    assert result["hang"].isna().all()
    assert result["thieu_du_lieu"].tolist() == [["so_doi_thu"], ["so_doi_thu"]]


@pytest.mark.parametrize("them_cot_thieu", [False, True])
def test_thieu_chi_tieu_trong_so_khong_khong_chan_mpi(tinh_mpi, them_cot_thieu):
    df = pd.DataFrame({"dan_so": [10, 20]})
    if them_cot_thieu:
        df["khoang_cach_buu_cuc"] = None
    result = tinh_mpi(df, {"dan_so": 1, "khoang_cach_buu_cuc": 0}, CHIEU)
    assert result["mpi"].tolist() == pytest.approx([100, 0])
    assert result["hang"].tolist() == [1, 2]
    assert result["thieu_du_lieu"].tolist() == [[], []]


def test_dong_diem_dong_hang(tinh_mpi):
    result = tinh_mpi(pd.DataFrame({"dan_so": [20, 20, 10]}), {"dan_so": 1}, CHIEU)
    assert result["hang"].tolist() == [1, 1, 3]


def test_xep_hang_truoc_khi_lam_tron(tinh_mpi):
    df = pd.DataFrame({"dan_so": [999999, 1000000, 0]})
    result = tinh_mpi(df, {"dan_so": 1}, CHIEU)
    assert result.index.tolist() == [1, 0, 2]
    assert result["hang"].tolist() == [1, 2, 3]


def test_tap_rong_van_co_cot_ket_qua(tinh_mpi):
    result = tinh_mpi(pd.DataFrame(), {"dan_so": 1}, CHIEU)
    assert result.empty
    assert {"tp_dan_so", "mpi", "hang", "thieu_du_lieu"} <= set(result.columns)


@pytest.mark.parametrize("value", [0, -1, float("nan"), float("inf"), True, "2"])
def test_tu_choi_trong_so_khong_hop_le(tinh_mpi, value):
    with pytest.raises(ValueError):
        tinh_mpi(pd.DataFrame({"dan_so": [10]}), {"dan_so": value}, CHIEU)


def test_khong_bo_qua_trong_so_am_khi_co_trong_so_duong(tinh_mpi):
    with pytest.raises(ValueError):
        tinh_mpi(pd.DataFrame(), {"dan_so": 1, "mat_do": -1}, CHIEU)


@pytest.mark.parametrize("chieu", [{}, {"dan_so": 0}, {"dan_so": True}])
def test_tu_choi_chieu_khong_hop_le(tinh_mpi, chieu):
    with pytest.raises(ValueError):
        tinh_mpi(pd.DataFrame({"dan_so": [10]}), {"dan_so": 1}, chieu)
