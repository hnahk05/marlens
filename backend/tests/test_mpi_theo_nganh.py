import json
import sys
from decimal import Decimal
from types import ModuleType
from unittest.mock import MagicMock

import pandas as pd
import pytest

from app.mpi import indicators, mpi


@pytest.fixture
def wards():
    return pd.DataFrame({
        "ma_xa": ["00004", "00008", "00025"], "ten": ["A", "B", "C"],
        "dan_so": [30, 20, 10], "mat_do": [300, 200, 100],
        "so_diem_ban": [3, 2, 1], "khoang_cach_buu_cuc": [1, 2, 3],
        "so_doi_thu": [0, 1, 2], "suc_mua": [9, 5, 1], "so_diem_tham_quan": [4, 2, 0],
    })


@pytest.mark.parametrize(
    ("nganh", "loai", "weights"),
    [
        ("my_pham", ["my_pham"], [20, 20, 15, 20, 10, 15, 0]),
        ("nha_cua", ["nha_cua"], [25, 15, 15, 20, 15, 10, 0]),
        ("thoi_trang", ["thoi_trang"], [20, 20, 15, 15, 15, 15, 0]),
        ("bach_hoa", ["tien_loi", "sieu_thi"], [35, 30, 0, 5, 25, 5, 0]),
        ("dien_tu", ["dien_tu"], [20, 15, 20, 15, 15, 15, 0]),
        ("an_uong", ["an_uong"], [15, 25, 20, 0, 20, 10, 10]),
        ("du_lich_luu_tru", ["luu_tru"], [0, 10, 15, 0, 30, 0, 45]),
    ],
)
def test_mac_dinh_bay_nganh(monkeypatch, wards, nganh, loai, weights):
    def read(ma_tinh, *, loai_doi_thu, chi_tieu):
        assert ma_tinh == "01"
        expected = dict(zip(wards.columns[2:], weights))
        assert chi_tieu == {key for key, weight in expected.items() if weight}
        assert loai_doi_thu == loai
        return wards

    monkeypatch.setattr(indicators, "lay_chi_tieu_xa", read)
    result = mpi.tinh_mpi_theo_nganh("01", nganh)
    assert result["trong_so_da_chuan_hoa"] == pytest.approx(dict(zip(wards.columns[2:], [w / 100 for w in weights])))
    assert [r["mpi"] for r in result["xep_hang"]] == pytest.approx([100, 50, 0])
    assert [r["hang"] for r in result["xep_hang"]] == [1, 2, 3]
    assert result["xep_hang"][0]["ma"] == "00004"


def test_trong_so_tuy_chinh_khong_tron_mac_dinh(monkeypatch, wards):
    def read(ma_tinh, *, loai_doi_thu, chi_tieu):
        assert chi_tieu == {"dan_so", "so_doi_thu"}
        return wards.assign(so_doi_thu=[2, 1, 0])

    monkeypatch.setattr(indicators, "lay_chi_tieu_xa", read)
    result = mpi.tinh_mpi_theo_nganh("01", "my_pham", {"dan_so": 2, "so_doi_thu": 3})
    assert result["trong_so_da_chuan_hoa"] == pytest.approx({
        "dan_so": 0.4, "mat_do": 0, "so_diem_ban": 0, "khoang_cach_buu_cuc": 0, "so_doi_thu": 0.6,
        "suc_mua": 0, "so_diem_tham_quan": 0,
    })
    assert result["xep_hang"][0] == {
        "ma": "00025", "ten": "C", "mpi": pytest.approx(60), "hang": 1,
        "thanh_phan": {"dan_so": 0, "so_doi_thu": 1},
        "gia_tri": {"dan_so": 10.0, "so_doi_thu": 0.0}, "thieu_du_lieu": [],
    }


def test_thieu_chi_tieu_chuyen_sang_json_null(monkeypatch, wards):
    monkeypatch.setattr(indicators, "lay_chi_tieu_xa", lambda *a, **kw: wards.drop(columns=["so_doi_thu"]))
    result = mpi.tinh_mpi_theo_nganh("01", "my_pham")
    json.dumps(result, allow_nan=False)
    for row in result["xep_hang"]:
        assert row["mpi"] is row["hang"] is row["thanh_phan"]["so_doi_thu"] is None
        assert row["thieu_du_lieu"] == ["so_doi_thu"]


@pytest.mark.parametrize("nganh, trong_so", [
    ("khong_co", None), ("my_pham", {}), ("my_pham", {"dan_so": 0}),
    ("my_pham", {"dan_so": -1}), ("my_pham", {"dan_so": float("nan")}),
    ("my_pham", {"ngoai_danh_muc": 1}),
])
def test_du_lieu_khong_hop_le_khong_truy_van(monkeypatch, nganh, trong_so):
    query = MagicMock()
    monkeypatch.setattr(indicators, "lay_chi_tieu_xa", query)
    with pytest.raises(ValueError):
        mpi.tinh_mpi_theo_nganh("01", nganh, trong_so)
    query.assert_not_called()


@pytest.fixture
def conn(monkeypatch):
    db = ModuleType("app.db")
    db.get_conn = MagicMock()
    monkeypatch.setitem(sys.modules, "app.db", db)
    conn = db.get_conn.return_value.__enter__.return_value
    conn.execute.return_value.fetchall.return_value = [
        {"ma_xa": code, "ten": code, "loai": "Phường", "ma_tinh": "01",
         "dan_so": pop, "dien_tich_km2": Decimal(2), "ky": "2025", "nguon": "TV1"}
        for code, pop in [("00004", 100), ("00008", 200), ("00025", 300)]
    ]
    return conn


def test_view_chua_co_khong_dien_khong(conn):
    base = conn.execute.return_value
    availability = MagicMock()
    availability.fetchone.return_value = {"co_chi_tieu_xa": False, "co_poi_dem": False}
    conn.execute.side_effect = [base, availability]
    result = mpi.tinh_mpi_theo_nganh("01", "my_pham")
    assert conn.execute.call_count == 2
    assert all(row["thieu_du_lieu"] == ["so_diem_ban", "khoang_cach_buu_cuc", "so_doi_thu", "suc_mua"]
               and row["mpi"] is None for row in result["xep_hang"])


def test_lay_diem_ban_buu_cuc_va_cong_doi_thu_theo_ma_xa(conn):
    base = conn.execute.return_value
    availability, retail, rivals = MagicMock(), MagicMock(), MagicMock()
    availability.fetchone.return_value = {"co_chi_tieu_xa": True, "co_poi_dem": True}
    retail.fetchall.return_value = [
        {"ma_xa": "00008", "so_diem_ban": 3, "khoang_cach_buu_cuc": None},
        {"ma_xa": "00004", "so_diem_ban": 0, "khoang_cach_buu_cuc": Decimal("1.5")},
    ]
    rivals.fetchall.return_value = [
        {"ma_xa": "00008", "loai": "tien_loi", "so_luong": 4},
        {"ma_xa": "00004", "loai": "tien_loi", "so_luong": 0},
        {"ma_xa": "00004", "loai": "sieu_thi", "so_luong": 3},
        {"ma_xa": "00025", "loai": "tien_loi", "so_luong": 0},
        {"ma_xa": "00025", "loai": "sieu_thi", "so_luong": 0},
    ]
    conn.execute.side_effect = [base, availability, retail, rivals]
    result = indicators.lay_chi_tieu_xa(
        "01", loai_doi_thu=["tien_loi", "sieu_thi"],
        chi_tieu={"so_diem_ban", "khoang_cach_buu_cuc", "so_doi_thu"},
    ).set_index("ma_xa")
    assert result.loc["00004", "so_diem_ban"] == 0
    assert result.loc["00004", "khoang_cach_buu_cuc"] == Decimal("1.5")
    assert result.loc["00004", "so_doi_thu"] == 3
    assert result.loc["00025", "so_doi_thu"] == 0
    assert pd.isna(result.loc["00008", "so_doi_thu"])
    assert pd.isna(result.loc["00025", "so_diem_ban"])
    sql, args = conn.execute.call_args.args
    assert "poi_dem" in sql and args == ("01", ["tien_loi", "sieu_thi"])
