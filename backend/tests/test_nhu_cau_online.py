"""Nhu cầu khách hàng trên mạng: số liệu theo ngành có nguồn, số cửa hàng, file Google Trends."""

import os
from pathlib import Path

import psycopg

import app.routers.nhu_cau_online as nco
from app.routers.nhu_cau_online import (
    doc_file_trends,
    doc_thu_muc_trends,
    tom_tat_12_thang,
)


def test_moi_nganh_mpi_co_so_lieu_va_nguon(client):
    d = client.get("/api/nhu-cau-online").json()
    ma_mpi = {n["ma_nganh"] for n in client.get("/api/nganh").json()}
    assert {n["ma_nganh"] for n in d["nganh"]} == ma_mpi
    for n in d["nganh"]:
        assert n["ten"] and n["chi_so"]
        assert "nhan_xet" not in n  # gợi ý cho nhà đầu tư tính từ số liệu ở giao diện
        for c in n["chi_so"]:
            assert c["nguon"] in d["nguon"]
            assert ("gia_tri" in c) != ("gia_tri_chu" in c)
        m = n["mua_online"]
        if m is None:
            assert n["mua_online_thieu"]
        else:
            assert m["nguon"] in d["nguon"] and 0 < m["ty_le"] <= 100 and m["nhom"]
    for c in d["toan_thi_truong"]:
        assert c["nguon"] in d["nguon"]
    for s in d["nguon"].values():
        assert s["url"].startswith("https://")
    assert d["danh_gia_cua_hang"]


def test_ty_le_mua_online_dung_sach_trang_2023(client):
    # Biểu đồ trang 45 Sách trắng TMĐT Việt Nam 2023
    d = {n["ma_nganh"]: n["mua_online"] for n in client.get("/api/nhu-cau-online").json()["nganh"]}
    assert d["my_pham"]["ty_le"] == d["thoi_trang"]["ty_le"] == 63
    assert d["nha_cua"]["ty_le"] == 53
    assert d["dien_tu"]["ty_le"] == 39
    assert d["bach_hoa"]["ty_le"] == 32
    assert d["du_lich_luu_tru"]["ty_le"] == 14
    assert d["an_uong"] is None


def test_khong_con_file_mau_don_hang(client):
    assert client.get("/api/nhu-cau-online/mau-don-hang.csv").status_code == 404


def test_cua_hang_dem_tu_poi(poi_client):
    d = poi_client.get("/api/nhu-cau-online/cua-hang").json()
    assert len(d["theo_xa"]) == 94
    ma = [n["ma_nganh"] for n in d["nganh"]]
    assert ma == [n["ma_nganh"] for n in poi_client.get("/api/nganh").json()]
    for i, n in enumerate(d["nganh"]):
        assert n["so_cua_hang"] == sum(x[3][i] for x in d["theo_xa"])
    assert d["dan_so"] == sum(x[2] or 0 for x in d["theo_xa"])
    # Đối chiếu với VIEW poi_dem: ngành ăn uống = loại an_uong
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        n_an_uong = conn.execute(
            "SELECT sum(p.so_luong) FROM poi_dem p JOIN xa_phuong x USING (ma_xa) "
            "WHERE x.ma_tinh = '48' AND p.loai = 'an_uong'"
        ).fetchone()[0]
    assert d["nganh"][ma.index("an_uong")]["so_cua_hang"] == n_an_uong


def test_cua_hang_tinh_chua_co(poi_client):
    assert poi_client.get("/api/nhu-cau-online/cua-hang?ma_tinh=99").status_code == 404


FILE_TUAN = """Danh mục: Tất cả danh mục

Tuần,mỹ phẩm: (Đà Nẵng),son môi: (Đà Nẵng)
2021-12-26,40,<1
2022-01-02,60,10
2023-01-01,50,20
2024-01-07,80,
2024-12-29,100,30
"""


def test_doc_file_trends_giu_nguyen_chi_so():
    d = doc_file_trends("\ufeff" + FILE_TUAN)
    assert d["tu_khoa"] == ["mỹ phẩm", "son môi"]
    assert d["khu_vuc"] == "Đà Nẵng"
    assert d["diem"][0] == {"ngay": "2021-12-26", "gia_tri": [40, 0]}
    assert d["diem"][3]["gia_tri"] == [80, None]
    assert len(d["diem"]) == 5


def test_doc_file_trends_dinh_dang_moi():
    d = doc_file_trends("Time,khách sạn\n2025-01-05T00:00:00,55\n2025-01-12T00:00:00,61\n")
    assert d["tu_khoa"] == ["khách sạn"] and d["khu_vuc"] is None
    assert [p["gia_tri"][0] for p in d["diem"]] == [55, 61]


def test_tom_tat_12_thang():
    diem = [{"ngay": f"{y}-{m:02d}-01", "gia_tri": [10 if y == 2023 else 20]}
            for y in (2023, 2024) for m in range(1, 13)]
    t = tom_tat_12_thang(["a"], diem)
    assert t == [{"tu_khoa": "a", "tb_12_thang_gan": 20, "tb_12_thang_truoc": 10, "thay_doi_pct": 100.0}]
    # Không đủ 24 tháng thì không so
    assert tom_tat_12_thang(["a"], diem[12:]) == []


def test_thu_muc_trends(tmp_path: Path):
    (tmp_path / "my_pham.csv").write_text(FILE_TUAN, encoding="utf-8")
    (tmp_path / "khong_phai_nganh.csv").write_text(FILE_TUAN, encoding="utf-8")
    (tmp_path / "an_uong.csv").write_text("không phải file Google Trends", encoding="utf-8")
    (tmp_path / "nguon.json").write_text('{"ngay_tai": "2026-12-30"}', encoding="utf-8")
    d = doc_thu_muc_trends(tmp_path)
    assert d["co_du_lieu"] and d["ngay_tai"] == "2026-12-30"
    assert [n["ma_nganh"] for n in d["nganh"]] == ["my_pham"]
    assert d["nganh"][0]["den_ngay"] == "2024-12-29"
    assert len(d["loi"]) == 2


def test_xu_huong_khi_chua_co_file(client, tmp_path, monkeypatch):
    monkeypatch.setattr(nco, "THU_MUC_TRENDS", tmp_path / "khong_co")
    d = client.get("/api/nhu-cau-online/xu-huong").json()
    assert d["co_du_lieu"] is False and d["nganh"] == [] and d["so_sanh_nganh"] is None


def test_xu_huong_thu_muc_trong_repo(client):
    # Thư mục google_trends trong repo đọc được (chưa có file thì co_du_lieu = False, không lỗi)
    d = client.get("/api/nhu-cau-online/xu-huong").json()
    assert d["loi"] == []
