import importlib

import pytest


@pytest.fixture
def do_nhay(monkeypatch, pytestconfig):
    monkeypatch.syspath_prepend(str(pytestconfig.rootpath.parent))
    return importlib.import_module("analysis.do_nhay")


def test_top_10_bo_qua_thieu_du_lieu_va_so_theo_ma(do_nhay):
    ranks = [{"ma": f"{i:05d}", "hang": i, "mpi": 90 - i} for i in range(1, 13)]
    ranks.append({"ma": "00099", "hang": None, "mpi": None})
    reference = do_nhay.top_10(ranks)
    alt = do_nhay.top_10([ranks[12], ranks[11], ranks[2]])
    assert len(reference) == 10
    assert [r["ma"] for r in alt] == ["00003", "00012"]
    assert do_nhay.so_khu_vuc_trung(reference, alt) == 1
    assert do_nhay.so_khu_vuc_trung(reference, []) is None
    assert do_nhay.so_khu_vuc_trung([], alt) is None
    assert do_nhay.so_khu_vuc_trung(reference, [{"ma": "00099"}]) == 0


def test_do_nhay_gd2_khong_nham_thieu_poi_voi_khong_co_poi(do_nhay):
    data = do_nhay.doc_du_lieu_gd2()
    report = do_nhay.bao_cao_ngoai_tuyen(data)
    assert len(data) == 126
    assert "| Mặc định Mỹ phẩm | 25 / 25 / 15 / 20 / 15 | 0/126 | 0 | — |" in report
    assert "| Ưu tiên dân cư | 40 / 35 / 10 / 10 / 5 | 0/126 | 0 | — |" in report
    assert "| Ưu tiên bưu cục | 15 / 15 / 10 / 50 / 10 | 0/126 | 0 | — |" in report
    assert "| Mặc định Mỹ phẩm | 25 / 25 / 15 / 20 / 15 | 126/126 | 10 | 10 |" in report
    assert "| Ưu tiên dân cư | 40 / 35 / 10 / 10 / 5 | 126/126 | 10 | 8 |" in report
    assert "| Ưu tiên bưu cục | 15 / 15 / 10 / 50 / 10 | 126/126 | 10 | 5 |" in report
    assert "Mô phỏng" in report


def test_do_nhay_csdl_dung_cung_mot_bang_cho_ba_lan_tinh(do_nhay, monkeypatch):
    data = do_nhay.doc_du_lieu_gd2().assign(
        so_diem_ban=0, khoang_cach_buu_cuc=2, so_doi_thu=0,
    )
    queries = []

    def read(ma_tinh, *, loai_doi_thu, chi_tieu):
        queries.append((ma_tinh, loai_doi_thu, chi_tieu))
        return data

    from app.mpi import indicators

    monkeypatch.setattr(indicators, "lay_chi_tieu_xa", read)
    report = do_nhay.bao_cao_csdl()
    assert queries == [("01", ["my_pham"], set(do_nhay.CHIEU))]
    assert report.count("126/126 | 10 | 10 |") == 3
