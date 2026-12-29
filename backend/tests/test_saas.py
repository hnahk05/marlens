"""Gói dịch vụ SaaS (bản demo): đăng ký, đăng nhập, đơn hàng, thanh toán thử, quyền xuất báo cáo."""

import csv
import io
import os
import uuid

import psycopg
import pytest

from app.saas import bam_mat_khau, kiem_mat_khau


@pytest.fixture(scope="module")
def saas_client(poi_client):
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        co_bang = conn.execute("SELECT to_regclass('tai_khoan') IS NOT NULL").fetchone()[0]
    if not co_bang:
        pytest.skip("Chưa có bảng tai_khoan, chạy lại backend/sql/schema.sql")
    yield poi_client
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        conn.execute("DELETE FROM tai_khoan WHERE email LIKE 'kiemthu-%@marlens.test'")


def dang_ky(client, **them):
    email = f"kiemthu-{uuid.uuid4().hex[:10]}@marlens.test"
    body = {"email": email, "mat_khau": "matkhau123", "ho_ten": "Kiểm thử", **them}
    r = client.post("/api/tai-khoan/dang-ky", json=body)
    assert r.status_code == 201, r.text
    data = r.json()
    return email, {"Authorization": f"Bearer {data['token']}"}, data


def mua(client, h, goi="pro", chu_ky="thang", ket_qua="thanh_cong", ma_khuyen_mai=None):
    d = client.post("/api/don-hang", headers=h,
                    json={"goi": goi, "chu_ky": chu_ky, "ma_khuyen_mai": ma_khuyen_mai}).json()
    r = client.post(f"/api/don-hang/{d['ma_don']}/thanh-toan", headers=h,
                    json={"phuong_thuc": "vi_dien_tu", "ket_qua": ket_qua})
    assert r.status_code == 200, r.text
    return d, r.json()


def test_bam_mat_khau_khong_luu_ban_goc():
    luu = bam_mat_khau("matkhau123")
    assert "matkhau123" not in luu and luu.startswith("pbkdf2_sha256$")
    assert kiem_mat_khau("matkhau123", luu)
    assert not kiem_mat_khau("sai", luu)
    assert not kiem_mat_khau("matkhau123", "hong")


def test_bang_gia(client):
    d = client.get("/api/goi").json()
    assert [g["ma"] for g in d["goi"]] == ["mien_phi", "pro", "doanh_nghiep"]
    ma_quyen = {q["ma"] for q in d["quyen"]}
    for g in d["goi"]:
        assert set(g["quyen"]) <= ma_quyen
    # Gói Miễn phí giữ mọi tính năng đã có của MarLens
    assert {"ban_do", "mpi", "thi_truong", "vung_phuc_vu", "doanh_nghiep"} <= set(d["goi"][0]["quyen"])
    assert "xuat_bao_cao" not in d["goi"][0]["quyen"]


def test_tinh_tien_va_khuyen_mai(client):
    r = client.get("/api/goi/tinh-tien", params={"goi": "pro", "chu_ky": "nam", "ma_khuyen_mai": "sinhvien50"})
    assert r.json() == {"tam_tinh": 2990000, "giam_gia": 1495000, "tong_tien": 1495000, "ma_khuyen_mai": "SINHVIEN50"}
    assert client.get("/api/goi/tinh-tien", params={"goi": "pro", "ma_khuyen_mai": "KHONGCO"}).status_code == 422
    assert client.get("/api/goi/tinh-tien", params={"goi": "mien_phi"}).status_code == 422


def test_dang_ky_dang_nhap_dang_xuat(saas_client):
    email, h, data = dang_ky(saas_client, doanh_nghiep="Shop Thử")
    assert data["tai_khoan"]["goi"] == "mien_phi"
    assert "mat_khau" not in data["tai_khoan"]
    # Trùng email
    r = saas_client.post("/api/tai-khoan/dang-ky",
                         json={"email": email.upper(), "mat_khau": "matkhau123", "ho_ten": "A"})
    assert r.status_code == 409
    # Mật khẩu ngắn, email sai dạng
    assert saas_client.post("/api/tai-khoan/dang-ky",
                            json={"email": "x@y.vn", "mat_khau": "123", "ho_ten": "A"}).status_code == 422
    assert saas_client.post("/api/tai-khoan/dang-ky",
                            json={"email": "khongphaiemail", "mat_khau": "matkhau123", "ho_ten": "A"}).status_code == 422
    assert saas_client.post("/api/tai-khoan/dang-nhap",
                            json={"email": email, "mat_khau": "saimatkhau"}).status_code == 401
    r = saas_client.post("/api/tai-khoan/dang-nhap", json={"email": email, "mat_khau": "matkhau123"})
    h2 = {"Authorization": f"Bearer {r.json()['token']}"}
    assert saas_client.get("/api/tai-khoan/toi", headers=h2).json()["email"] == email
    assert saas_client.post("/api/tai-khoan/dang-xuat", headers=h2).status_code == 200
    assert saas_client.get("/api/tai-khoan/toi", headers=h2).status_code == 401
    # Phiên khác vẫn còn
    assert saas_client.get("/api/tai-khoan/toi", headers=h).status_code == 200
    assert saas_client.get("/api/tai-khoan/toi").status_code == 401
    assert saas_client.get("/api/tai-khoan/toi", headers={"Authorization": "Bearer sai"}).status_code == 401


def test_thanh_toan_that_bai_khong_doi_goi(saas_client):
    _, h, _ = dang_ky(saas_client)
    d, kq = mua(saas_client, h, ket_qua="that_bai")
    assert kq["don_hang"]["trang_thai"] == "that_bai"
    assert kq["tai_khoan"]["goi"] == "mien_phi"
    # Đơn đã xử lý thì không thanh toán lại được
    r = saas_client.post(f"/api/don-hang/{d['ma_don']}/thanh-toan", headers=h,
                         json={"phuong_thuc": "vi_dien_tu"})
    assert r.status_code == 409


def test_mua_goi_pro_va_gia_han(saas_client):
    _, h, _ = dang_ky(saas_client)
    d, kq = mua(saas_client, h, ma_khuyen_mai="DANANG20")
    assert d["tong_tien"] == 239200 and d["giam_gia"] == 59800 and d["demo"] is True
    tk = kq["tai_khoan"]
    assert tk["goi"] == "pro" and tk["chu_ky"] == "thang"
    assert "xuat_bao_cao" in tk["quyen"]
    han_1 = tk["het_han"]
    _, kq2 = mua(saas_client, h)  # mua tiếp cùng gói: cộng dồn hạn
    assert kq2["tai_khoan"]["het_han"] > han_1
    ds = saas_client.get("/api/don-hang", headers=h).json()
    assert len(ds) == 2 and all(x["trang_thai"] == "da_thanh_toan" for x in ds)
    # Không xem được đơn của người khác
    _, h_khac, _ = dang_ky(saas_client)
    assert saas_client.post(f"/api/don-hang/{d['ma_don']}/huy", headers=h_khac).status_code == 404
    tk = saas_client.post("/api/tai-khoan/ve-mien-phi", headers=h).json()
    assert tk["goi"] == "mien_phi" and "xuat_bao_cao" not in tk["quyen"]


def test_huy_don(saas_client):
    _, h, _ = dang_ky(saas_client)
    d = saas_client.post("/api/don-hang", headers=h, json={"goi": "doanh_nghiep", "chu_ky": "nam"}).json()
    assert d["tong_tien"] == 19900000 and d["trang_thai"] == "cho_thanh_toan"
    assert saas_client.post(f"/api/don-hang/{d['ma_don']}/huy", headers=h).json()["trang_thai"] == "da_huy"


def test_goi_het_han_ve_mien_phi(saas_client):
    email, h, _ = dang_ky(saas_client)
    mua(saas_client, h)
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        conn.execute("UPDATE tai_khoan SET het_han = now() - interval '1 day' WHERE email = %s", (email,))
    tk = saas_client.get("/api/tai-khoan/toi", headers=h).json()
    assert tk["goi"] == "mien_phi" and tk["goi_da_mua"] == "pro"
    assert saas_client.get("/api/bao-cao/mpi.csv", params={"nganh": "my_pham"}, headers=h).status_code == 403


def test_xuat_bao_cao_theo_goi(saas_client):
    assert saas_client.get("/api/bao-cao/mpi.csv", params={"nganh": "my_pham"}).status_code == 401
    _, h, _ = dang_ky(saas_client)
    assert saas_client.get("/api/bao-cao/mpi.csv", params={"nganh": "my_pham"}, headers=h).status_code == 403
    mua(saas_client, h)
    r = saas_client.get("/api/bao-cao/mpi.csv", params={"nganh": "my_pham"}, headers=h)
    assert r.status_code == 200 and r.headers["content-type"].startswith("text/csv")
    assert "attachment" in r.headers["content-disposition"]
    text = r.content.decode("utf-8-sig")
    rows = list(csv.reader(io.StringIO(text)))
    assert rows[0][:5] == ["Ngành", "Hạng", "Mã xã/phường", "Tên xã/phường", "MPI (0-100)"]
    assert len(rows) - 1 >= 90 and rows[1][1] == "1"
    assert all(r[0] == "Làm đẹp – mỹ phẩm" for r in rows[1:])
    assert saas_client.get("/api/bao-cao/mpi.csv", params={"nganh": "khong_co"}, headers=h).status_code == 422
    # Cả 7 ngành chỉ cho gói Doanh nghiệp
    assert saas_client.get("/api/bao-cao/mpi.csv", params={"nganh": "tat_ca"}, headers=h).status_code == 403
    mua(saas_client, h, goi="doanh_nghiep")
    r = saas_client.get("/api/bao-cao/mpi.csv", params={"nganh": "tat_ca"}, headers=h)
    rows = list(csv.reader(io.StringIO(r.content.decode("utf-8-sig"))))
    assert len({r[0] for r in rows[1:]}) == 7


def test_thong_ke_demo(saas_client):
    _, h, _ = dang_ky(saas_client)
    truoc = saas_client.get("/api/saas/thong-ke").json()
    mua(saas_client, h, chu_ky="nam", ma_khuyen_mai="SINHVIEN50")
    d = saas_client.get("/api/saas/thong-ke").json()
    # MRR tăng đúng phần thực trả sau giảm giá, chia 12 tháng
    assert d["mrr"] - truoc["mrr"] == round(1495000 / 12)
    assert d["demo"] is True and d["so_tai_khoan"] >= 1
    assert d["theo_goi"]["pro"] >= 1
    assert d["doanh_thu_thu"] - truoc["doanh_thu_thu"] == 1495000
    assert 0 < d["ty_le_tra_phi"] <= 1
