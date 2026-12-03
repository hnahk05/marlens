import sys
from decimal import Decimal
from types import ModuleType
from unittest.mock import MagicMock

import pandas as pd
import pytest

from app.mpi import indicators


COLUMNS = ["ma_xa", "ten", "loai", "ma_tinh", "dien_tich_km2", "dan_so", "ky", "nguon"]


@pytest.fixture
def db(monkeypatch):
    db = ModuleType("app.db")
    db.get_conn = MagicMock()
    monkeypatch.setitem(sys.modules, "app.db", db)
    return db.get_conn


def test_lay_chi_tieu_xa(db):
    session = db.return_value
    conn = session.__enter__.return_value
    conn.execute.return_value.fetchall.return_value = [
        dict(zip(COLUMNS, ["00004", "Phường mẫu", "Phường", "01", Decimal("2"), 4000, "2025", "TV1"]))
    ]

    result = indicators.lay_chi_tieu_xa("01")

    sql, params = conn.execute.call_args.args
    assert "from xa_phuong" in sql.lower()
    assert "ma_tinh = %s" in sql.lower()
    assert params == ("01",)
    session.__exit__.assert_called_once_with(None, None, None)
    assert result.columns.tolist() == [*COLUMNS, "mat_do"]
    assert result.loc[0, "ma_xa"] == "00004"
    assert result.loc[0, "ma_tinh"] == "01"
    assert result.loc[0, "mat_do"] == pytest.approx(2000)


def test_lay_chi_tieu_xa_tinh_khong_co_du_lieu(db):
    db.return_value.__enter__.return_value.execute.return_value.fetchall.return_value = []
    result = indicators.lay_chi_tieu_xa("99")
    assert result.empty
    assert result.columns.tolist() == [*COLUMNS, "mat_do"]


@pytest.mark.parametrize("ma_tinh", [1, "1", "001", "０１", "AB"])
def test_ma_tinh_sai_khong_mo_ket_noi(db, ma_tinh):
    with pytest.raises(ValueError):
        indicators.lay_chi_tieu_xa(ma_tinh)
    db.assert_not_called()


def test_tinh_mat_do_xu_ly_dien_tich_va_dan_so_khong_hop_le():
    df = pd.DataFrame({
        "dan_so": [4000, 0, 9, 9, 9, None, -1, float("inf"), 9],
        "dien_tich_km2": [Decimal("2"), 2, 0, -2, None, 3, 1, 4, float("inf")],
    }, index=range(10, 19))
    original = df.copy(deep=True)

    result = indicators.tinh_mat_do(df)

    assert result.index.equals(df.index)
    assert result["mat_do"].iloc[:2].tolist() == pytest.approx([2000, 0])
    assert result["mat_do"].iloc[2:].isna().all()
    pd.testing.assert_frame_equal(df, original)


@pytest.mark.parametrize(
    ("thresholds", "rows"),
    [
        ({"dan_so_min": 4000, "mat_do_min": 2000}, [0]),
        ({"dan_so_min": 4000}, [0, 2, 3]),
        ({"mat_do_min": 2000}, [0, 1, 4]),
        ({}, [0, 1, 2, 3, 4]),
    ],
)
def test_loc_chi_tieu_giu_hang_dung_nguong_va_khong_tinh_lai_mpi(thresholds, rows):
    df = pd.DataFrame({
        "dan_so": [4000, 3999, 6000, 5000, None],
        "mat_do": [2000, 2200, 1999, None, 2500],
        "mpi": [80, 60, 95, None, None],
        "hang": pd.array([2, 3, 1, None, None], dtype="Int64"),
    })

    result = indicators.loc_chi_tieu(df, **thresholds)

    pd.testing.assert_frame_equal(result, df.loc[rows])
