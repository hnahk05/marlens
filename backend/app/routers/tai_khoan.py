"""Gói dịch vụ, tài khoản và thanh toán thử của MarLens (mô hình SaaS, bản demo).

Luồng mua gói giống một website thương mại điện tử: chọn gói -> tạo đơn (mã khuyến mãi)
-> chọn phương thức -> kết quả thanh toán -> kích hoạt gói. Bước thanh toán là giả lập:
không gọi cổng thanh toán, không nhận số thẻ, không trừ tiền.
"""

import secrets
from datetime import UTC, datetime, timedelta
from typing import Literal

import psycopg
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.db import get_conn
from app.saas import (
    TaiKhoan,
    bam_mat_khau,
    bam_token,
    bang_gia,
    goi_hieu_luc,
    goi_theo_ma,
    kiem_mat_khau,
    tao_phien,
    thong_tin,
)

router = APIRouter(tags=["Gói dịch vụ và tài khoản (demo)"])

EMAIL = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"
SO_NGAY = {"thang": 30, "nam": 365}


class DangKy(BaseModel):
    email: str = Field(pattern=EMAIL, max_length=120)
    mat_khau: str = Field(min_length=8, max_length=128)
    ho_ten: str = Field(min_length=1, max_length=80)
    doanh_nghiep: str | None = Field(None, max_length=120)


class DangNhap(BaseModel):
    email: str = Field(max_length=120)
    mat_khau: str = Field(max_length=128)


class TaoDon(BaseModel):
    goi: Literal["pro", "doanh_nghiep"]
    chu_ky: Literal["thang", "nam"] = "thang"
    ma_khuyen_mai: str | None = Field(None, max_length=30)


class ThanhToan(BaseModel):
    phuong_thuc: Literal["the_noi_dia", "vi_dien_tu", "chuyen_khoan_qr"]
    # Bản demo cho chọn kết quả để trình bày cả trường hợp giao dịch lỗi
    ket_qua: Literal["thanh_cong", "that_bai"] = "thanh_cong"


def _don_ra(d: dict) -> dict:
    return {
        **{k: v for k, v in d.items() if k not in ("tai_khoan_id", "tao_luc", "thanh_toan_luc")},
        "tao_luc": d["tao_luc"].isoformat(),
        "thanh_toan_luc": d["thanh_toan_luc"].isoformat() if d["thanh_toan_luc"] else None,
        "demo": True,
    }


def tinh_tien(goi: str, chu_ky: str, ma_khuyen_mai: str | None) -> dict:
    """Tạm tính, giảm giá, tổng tiền (đồng). Mã khuyến mãi sai thì 422."""
    g = goi_theo_ma(goi)
    tam_tinh = g["gia_thang"] if chu_ky == "thang" else g["gia_nam"]
    phan_tram, ma = 0, None
    if ma_khuyen_mai and ma_khuyen_mai.strip():
        ma = ma_khuyen_mai.strip().upper()
        km = next((k for k in bang_gia()["khuyen_mai"] if k["ma"] == ma), None)
        if km is None:
            raise HTTPException(422, f"Mã khuyến mãi {ma} không hợp lệ")
        phan_tram = km["phan_tram"]
    giam = round(tam_tinh * phan_tram / 100)
    return {"tam_tinh": tam_tinh, "giam_gia": giam, "tong_tien": tam_tinh - giam, "ma_khuyen_mai": ma}


@router.get("/goi")
def goi():
    """Bảng giá: 3 gói, danh sách quyền lợi, mã khuyến mãi thử, phương thức thanh toán giả lập."""
    return bang_gia()


@router.get("/goi/tinh-tien")
def xem_tien(goi: Literal["pro", "doanh_nghiep"], chu_ky: Literal["thang", "nam"] = "thang",
             ma_khuyen_mai: str | None = None):
    """Xem trước số tiền của một gói (để giao diện hiện giảm giá trước khi tạo đơn)."""
    return tinh_tien(goi, chu_ky, ma_khuyen_mai)


@router.post("/tai-khoan/dang-ky", status_code=201)
def dang_ky(body: DangKy):
    email = body.email.strip().lower()
    with get_conn() as conn:
        try:
            tk = conn.execute(
                "INSERT INTO tai_khoan (email, ho_ten, doanh_nghiep, mat_khau) "
                "VALUES (%s, %s, %s, %s) RETURNING *",
                (email, body.ho_ten.strip(), (body.doanh_nghiep or "").strip() or None,
                 bam_mat_khau(body.mat_khau)),
            ).fetchone()
        except psycopg.errors.UniqueViolation as e:
            raise HTTPException(409, "Email này đã có tài khoản, hãy đăng nhập") from e
        token = tao_phien(conn, tk["id"])
    return {"token": token, "tai_khoan": thong_tin(tk)}


@router.post("/tai-khoan/dang-nhap")
def dang_nhap(body: DangNhap):
    with get_conn() as conn:
        tk = conn.execute(
            "SELECT * FROM tai_khoan WHERE email = %s", (body.email.strip().lower(),)
        ).fetchone()
        if not tk or not kiem_mat_khau(body.mat_khau, tk["mat_khau"]):
            raise HTTPException(401, "Email hoặc mật khẩu không đúng")
        token = tao_phien(conn, tk["id"])
    return {"token": token, "tai_khoan": thong_tin(tk)}


@router.post("/tai-khoan/dang-xuat")
def dang_xuat(tk: TaiKhoan):
    with get_conn() as conn:
        conn.execute("DELETE FROM phien WHERE token_bam = %s", (bam_token(tk["_token"]),))
    return {"ok": True}


@router.get("/tai-khoan/toi")
def toi(tk: TaiKhoan):
    return thong_tin(tk)


@router.post("/tai-khoan/ve-mien-phi")
def ve_mien_phi(tk: TaiKhoan):
    """Chuyển về gói Miễn phí ngay (bản demo không hoàn tiền)."""
    with get_conn() as conn:
        moi = conn.execute(
            "UPDATE tai_khoan SET goi = 'mien_phi', chu_ky = NULL, het_han = NULL "
            "WHERE id = %s RETURNING *",
            (tk["id"],),
        ).fetchone()
    return thong_tin(moi)


@router.post("/don-hang", status_code=201)
def tao_don(body: TaoDon, tk: TaiKhoan):
    tien = tinh_tien(body.goi, body.chu_ky, body.ma_khuyen_mai)
    ma_don = f"ML{datetime.now(UTC):%y%m%d}-{secrets.token_hex(3).upper()}"
    with get_conn() as conn:
        d = conn.execute(
            "INSERT INTO don_hang (ma_don, tai_khoan_id, goi, chu_ky, tam_tinh, giam_gia, tong_tien, ma_khuyen_mai) "
            "VALUES (%s, %s, %s, %s, %s, %s, %s, %s) RETURNING *",
            (ma_don, tk["id"], body.goi, body.chu_ky, tien["tam_tinh"], tien["giam_gia"],
             tien["tong_tien"], tien["ma_khuyen_mai"]),
        ).fetchone()
    return _don_ra(d)


@router.get("/don-hang")
def ds_don(tk: TaiKhoan):
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM don_hang WHERE tai_khoan_id = %s ORDER BY tao_luc DESC LIMIT 50",
            (tk["id"],),
        ).fetchall()
    return [_don_ra(d) for d in rows]


def _lay_don_cho(conn, ma_don: str, tk: dict) -> dict:
    d = conn.execute(
        "SELECT * FROM don_hang WHERE ma_don = %s AND tai_khoan_id = %s FOR UPDATE",
        (ma_don, tk["id"]),
    ).fetchone()
    if not d:
        raise HTTPException(404, "Không có đơn hàng này")
    if d["trang_thai"] != "cho_thanh_toan":
        raise HTTPException(409, "Đơn hàng không còn chờ thanh toán")
    return d


@router.post("/don-hang/{ma_don}/thanh-toan")
def thanh_toan(ma_don: str, body: ThanhToan, tk: TaiKhoan):
    """Thanh toán thử. Thành công thì kích hoạt hoặc gia hạn gói (cùng gói đang dùng thì cộng dồn hạn)."""
    with get_conn() as conn:
        d = _lay_don_cho(conn, ma_don, tk)
        if body.ket_qua == "that_bai":
            d = conn.execute(
                "UPDATE don_hang SET trang_thai = 'that_bai', phuong_thuc = %s WHERE ma_don = %s RETURNING *",
                (body.phuong_thuc, ma_don),
            ).fetchone()
            return {"don_hang": _don_ra(d), "tai_khoan": thong_tin(tk)}

        now = datetime.now(UTC)
        tk_moi = conn.execute("SELECT * FROM tai_khoan WHERE id = %s FOR UPDATE", (tk["id"],)).fetchone()
        dang_dung = goi_hieu_luc(tk_moi)
        bat_dau = tk_moi["het_han"] if dang_dung == d["goi"] and tk_moi["het_han"] else now
        het_han = bat_dau + timedelta(days=SO_NGAY[d["chu_ky"]])
        tk_moi = conn.execute(
            "UPDATE tai_khoan SET goi = %s, chu_ky = %s, het_han = %s WHERE id = %s RETURNING *",
            (d["goi"], d["chu_ky"], het_han, tk["id"]),
        ).fetchone()
        d = conn.execute(
            "UPDATE don_hang SET trang_thai = 'da_thanh_toan', phuong_thuc = %s, thanh_toan_luc = now() "
            "WHERE ma_don = %s RETURNING *",
            (body.phuong_thuc, ma_don),
        ).fetchone()
    return {"don_hang": _don_ra(d), "tai_khoan": thong_tin(tk_moi)}


@router.post("/don-hang/{ma_don}/huy")
def huy_don(ma_don: str, tk: TaiKhoan):
    with get_conn() as conn:
        _lay_don_cho(conn, ma_don, tk)
        d = conn.execute(
            "UPDATE don_hang SET trang_thai = 'da_huy' WHERE ma_don = %s RETURNING *", (ma_don,)
        ).fetchone()
    return _don_ra(d)


@router.get("/saas/thong-ke")
def thong_ke():
    """Chỉ số kinh doanh tính từ tài khoản và đơn thanh toán thử trên máy đang chạy.

    MRR (doanh thu định kỳ tháng): số tiền đơn gần nhất của mỗi tài khoản trả phí còn hạn (sau giảm giá),
    gói năm chia 12. Đây là số demo, không phải doanh thu thật.
    """
    with get_conn() as conn:
        # Mỗi tài khoản kèm đơn đã thanh toán gần nhất (để MRR tính theo số tiền thực trả sau giảm giá)
        tks = conn.execute(
            "SELECT t.goi, t.chu_ky, t.het_han, d.tong_tien AS tra_gan_nhat, d.goi AS goi_don, d.chu_ky AS ky_don "
            "FROM tai_khoan t LEFT JOIN LATERAL ("
            "  SELECT tong_tien, goi, chu_ky FROM don_hang"
            "  WHERE tai_khoan_id = t.id AND trang_thai = 'da_thanh_toan'"
            "  ORDER BY thanh_toan_luc DESC LIMIT 1) d ON true"
        ).fetchall()
        don = conn.execute(
            "SELECT trang_thai, count(*) AS so, coalesce(sum(tong_tien), 0) AS tien "
            "FROM don_hang GROUP BY trang_thai"
        ).fetchall()
    theo_goi = {g["ma"]: 0 for g in bang_gia()["goi"]}
    mrr = 0
    for t in tks:
        ma = goi_hieu_luc(t)
        theo_goi[ma] = theo_goi.get(ma, 0) + 1
        if ma != "mien_phi":
            if t["tra_gan_nhat"] is not None and t["goi_don"] == ma and t["ky_don"] == t["chu_ky"]:
                tien = t["tra_gan_nhat"]
            else:  # không có đơn khớp: dùng giá niêm yết
                g = goi_theo_ma(ma)
                tien = g["gia_thang"] if t["chu_ky"] == "thang" else g["gia_nam"]
            mrr += tien if t["chu_ky"] == "thang" else round(tien / 12)
    don_theo = {r["trang_thai"]: {"so": r["so"], "tien": int(r["tien"])} for r in don}
    tong = len(tks)
    tra_phi = tong - theo_goi.get("mien_phi", 0)
    tt = don_theo.get("da_thanh_toan", {"so": 0, "tien": 0})
    tao = sum(v["so"] for v in don_theo.values())
    return {
        "demo": True,
        "so_tai_khoan": tong,
        "theo_goi": theo_goi,
        "ty_le_tra_phi": round(tra_phi / tong, 4) if tong else None,
        "mrr": mrr,
        "doanh_thu_thu": tt["tien"],
        "don_hang": don_theo,
        "ty_le_thanh_toan_thanh_cong": round(tt["so"] / tao, 4) if tao else None,
    }
