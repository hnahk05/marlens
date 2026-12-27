"""Test GĐ6: chỉ tiêu sức mua ước lượng, điểm tham quan và ngành Du lịch – lưu trú."""

import os
import sys
from decimal import Decimal
from types import ModuleType
from unittest.mock import MagicMock

import pandas as pd
import psycopg
import pytest

from app.mpi import indicators, mpi
from tests.test_api_gd3 import DA_NANG

# ---------- không cần CSDL ----------


def test_chieu_hai_chi_tieu_moi_la_cang_cao_cang_tot():
    assert mpi.CHIEU["suc_mua"] == 1
    assert mpi.CHIEU["so_diem_tham_quan"] == 1


def test_view_cu_chua_co_cot_suc_mua_thi_de_thieu(monkeypatch):
    """CSDL chưa chạy lại views.sql: VIEW thiếu cột suc_mua thì không truy vấn cột đó, chỉ tiêu là null."""
    db = ModuleType("app.db")
    db.get_conn = MagicMock()
    monkeypatch.setitem(sys.modules, "app.db", db)
    conn = db.get_conn.return_value.__enter__.return_value
    base, availability, retail = MagicMock(), MagicMock(), MagicMock()
    base.fetchall.return_value = [
        {"ma_xa": "00004", "ten": "A", "loai": "Phường", "ma_tinh": "01",
         "dan_so": 100, "dien_tich_km2": Decimal(2), "ky": "2025", "nguon": "TV1"},
    ]
    availability.fetchone.return_value = {
        "co_chi_tieu_xa": True, "co_poi_dem": False,
        "cot_chi_tieu_xa": ["ma_xa", "so_diem_ban", "khoang_cach_buu_cuc"],
    }
    retail.fetchall.return_value = [{"ma_xa": "00004", "so_diem_ban": 2}]
    conn.execute.side_effect = [base, availability, retail]

    result = indicators.lay_chi_tieu_xa("01", chi_tieu={"so_diem_ban", "suc_mua"})
    sql = conn.execute.call_args.args[0]
    assert "so_diem_ban" in sql and "suc_mua" not in sql
    assert result.loc[0, "so_diem_ban"] == 2
    assert pd.isna(result.loc[0, "suc_mua"])


# ---------- cần CSDL ----------


@pytest.fixture(scope="module")
def conn(poi_client):
    with psycopg.connect(os.environ["DATABASE_URL"]) as c:
        yield c


@pytest.mark.parametrize(
    ("loai", "ten", "sao", "ket_qua"),
    [
        ("luu_tru", "Furama Resort", None, True),
        ("luu_tru", "Hyatt Regency Danang Resort and Spa", None, True),
        ("luu_tru", "Mường Thanh Luxury Đà Nẵng", None, True),
        ("luu_tru", "Khách sạn Biển Xanh", 5, True),
        ("luu_tru", "Khách sạn Biển Xanh", None, False),
        ("luu_tru", "Sea Breeze Resort", 2, False),  # thẻ stars thấp thắng quy tắc tên
        ("luu_tru", "Nam Anh Motel", None, False),
        ("luu_tru", "Tru by Hilton Da Nang City Centre", None, False),
        ("luu_tru", None, None, False),
        ("an_uong", "Furama Resort Restaurant", None, False),
    ],
)
def test_la_ks_cao_cap(conn, loai, ten, sao, ket_qua):
    r = conn.execute("SELECT la_ks_cao_cap(%s, %s, %s::smallint)", (loai, ten, sao)).fetchone()[0]
    assert r is ket_qua


def test_suc_mua_bang_cong_thuc_va_khop_bang_poi(conn):
    rows = conn.execute("""
        SELECT ma_xa, so_ngan_hang, so_ks_cao_cap, so_tttm, suc_mua FROM chi_tieu_xa
    """).fetchall()
    assert len(rows) == 94
    for _, nh, ks, tttm, suc_mua in rows:
        assert suc_mua == nh + 3 * ks + 5 * tttm
    tong = conn.execute("""
        SELECT count(*) FILTER (WHERE loai = 'ngan_hang'), count(*) FILTER (WHERE la_ks_cao_cap(loai, ten, sao)),
               count(*) FILTER (WHERE loai = 'tttm')
        FROM poi
    """).fetchone()
    assert tuple(sum(r[i] for r in rows) for i in (1, 2, 3)) == tong
    assert tong[1] > 30  # có khách sạn cao cấp được nhận ra (resort ven biển, thương hiệu quốc tế)


def test_diem_tham_quan_gop_cac_diem_cung_mot_noi(conn):
    """Các điểm sát nhau (từng ngôi tháp Mỹ Sơn) tính là một nơi, không làm Thu Bồn đứng đầu thành phố."""
    rows = conn.execute("""
        SELECT x.ten, c.so_diem_tham_quan,
               (SELECT count(*) FROM poi p WHERE p.ma_xa = x.ma_xa AND p.loai = 'du_lich')
        FROM chi_tieu_xa c JOIN xa_phuong x USING (ma_xa)
    """).fetchall()
    assert len(rows) == 94
    for _, so_noi, so_poi in rows:
        assert so_noi <= so_poi
        assert (so_noi == 0) == (so_poi == 0)
    noi = {ten: so_noi for ten, so_noi, _ in rows}
    assert {ten: n for ten, _, n in rows}["Thu Bồn"] > 80 and noi["Thu Bồn"] < 25
    assert noi["Hội An"] > 30  # phố cổ có nhiều nơi khác nhau, không bị gộp thành một
    assert noi["Sơn Trà"] > noi["Thu Bồn"] and noi["Hội An"] > noi["Thu Bồn"]


def test_mpi_my_pham_dung_suc_mua(poi_client, conn):
    d = poi_client.post("/api/mpi", json={"ma_tinh": DA_NANG, "nganh": "my_pham"}).json()
    assert d["trong_so_da_chuan_hoa"]["suc_mua"] == pytest.approx(0.15)
    suc_mua = dict(conn.execute("SELECT ma_xa, suc_mua FROM chi_tieu_xa").fetchall())
    for row in d["xep_hang"]:
        assert row["gia_tri"]["suc_mua"] == suc_mua[row["ma"]]
        assert 0 <= row["thanh_phan"]["suc_mua"] <= 1


def test_mpi_du_lich_luu_tru(poi_client, conn):
    r = poi_client.post("/api/mpi", json={"ma_tinh": DA_NANG, "nganh": "du_lich_luu_tru"})
    assert r.status_code == 200
    d = r.json()
    w = d["trong_so_da_chuan_hoa"]
    assert w["so_diem_tham_quan"] == pytest.approx(0.45) and w["suc_mua"] == 0 and w["dan_so"] == 0
    assert len(d["xep_hang"]) == 93
    assert all(row["mpi"] is not None for row in d["xep_hang"])
    # Đối thủ là cơ sở lưu trú: khớp số POI luu_tru của từng xã
    luu_tru = dict(conn.execute(
        "SELECT ma_xa, so_luong FROM poi_dem WHERE loai = 'luu_tru'"
    ).fetchall())
    for row in d["xep_hang"]:
        assert row["gia_tri"]["so_doi_thu"] == luu_tru[row["ma"]]
    # Xã đứng đầu có nhiều điểm tham quan hơn trung vị thành phố
    tham_quan = sorted(row["gia_tri"]["so_diem_tham_quan"] for row in d["xep_hang"])
    assert d["xep_hang"][0]["gia_tri"]["so_diem_tham_quan"] > tham_quan[len(tham_quan) // 2]


def test_compare_co_suc_mua_va_tham_quan(poi_client, conn):
    d = poi_client.get("/api/compare", params={"ma": "20242,20209"}).json()
    for k in d["khu_vuc"]:
        ct = {c["ma_chi_tieu"]: c["gia_tri"] for c in k["chi_tieu"]}
        db = conn.execute(
            "SELECT suc_mua, so_diem_tham_quan FROM chi_tieu_xa WHERE ma_xa = %s", (k["ma"],)
        ).fetchone()
        assert (ct["suc_mua"], ct["so_diem_tham_quan"]) == tuple(db)
