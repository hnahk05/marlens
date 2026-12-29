"""Gói dịch vụ SaaS của MarLens: bảng giá, tài khoản, phiên đăng nhập, quyền theo gói.

Bản demo cho môn Thương mại điện tử: thanh toán là giả lập, không kết nối cổng thanh toán.
Chỉ dùng thư viện chuẩn của Python (hashlib, secrets) nên không cần cài thêm gói.
"""

import hashlib
import hmac
import json
import secrets
from datetime import UTC, datetime
from functools import cache
from pathlib import Path
from typing import Annotated

from fastapi import Depends, Header, HTTPException

from app.db import get_conn

GOI_JSON = Path(__file__).with_name("goi.json")
VONG_BAM = 200_000  # số vòng PBKDF2-SHA256
HAN_PHIEN_NGAY = 7


@cache
def bang_gia() -> dict:
    return json.loads(GOI_JSON.read_text(encoding="utf-8"))


def goi_theo_ma(ma: str) -> dict | None:
    return next((g for g in bang_gia()["goi"] if g["ma"] == ma), None)


def bam_mat_khau(mat_khau: str, muoi: str | None = None, vong: int = VONG_BAM) -> str:
    muoi = muoi or secrets.token_hex(16)
    bam = hashlib.pbkdf2_hmac("sha256", mat_khau.encode(), bytes.fromhex(muoi), vong).hex()
    return f"pbkdf2_sha256${vong}${muoi}${bam}"


def kiem_mat_khau(mat_khau: str, da_luu: str) -> bool:
    try:
        _, vong, muoi, _ = da_luu.split("$")
        return hmac.compare_digest(bam_mat_khau(mat_khau, muoi, int(vong)), da_luu)
    except ValueError:
        return False


def bam_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def tao_phien(conn, tai_khoan_id: int) -> str:
    token = secrets.token_urlsafe(32)
    conn.execute(
        "INSERT INTO phien (token_bam, tai_khoan_id, het_han) "
        "VALUES (%s, %s, now() + make_interval(days => %s))",
        (bam_token(token), tai_khoan_id, HAN_PHIEN_NGAY),
    )
    # Dọn phiên đã hết hạn để bảng không phình ra
    conn.execute("DELETE FROM phien WHERE het_han < now()")
    return token


def goi_hieu_luc(tk: dict) -> str:
    """Gói đang có hiệu lực: gói trả phí đã hết hạn thì coi như Miễn phí."""
    if tk["goi"] == "mien_phi":
        return "mien_phi"
    het_han = tk.get("het_han")
    if het_han is None or het_han < datetime.now(UTC):
        return "mien_phi"
    return tk["goi"]


def quyen_cua(tk: dict | None) -> list[str]:
    goi = goi_theo_ma(goi_hieu_luc(tk) if tk else "mien_phi")
    return list(goi["quyen"]) if goi else []


def thong_tin(tk: dict) -> dict:
    """Thông tin tài khoản trả cho giao diện (không có mật khẩu)."""
    hieu_luc = goi_hieu_luc(tk)
    return {
        "id": tk["id"],
        "email": tk["email"],
        "ho_ten": tk["ho_ten"],
        "doanh_nghiep": tk["doanh_nghiep"],
        "goi": hieu_luc,
        "goi_da_mua": tk["goi"],
        "chu_ky": tk["chu_ky"] if hieu_luc != "mien_phi" else None,
        "het_han": tk["het_han"].isoformat() if tk["het_han"] else None,
        "quyen": quyen_cua(tk),
        "tao_luc": tk["tao_luc"].isoformat(),
    }


def _doc_token(authorization: str | None) -> str | None:
    if not authorization:
        return None
    kieu, _, token = authorization.partition(" ")
    return token.strip() if kieu.lower() == "bearer" and token.strip() else None


def tim_tai_khoan(conn, token: str) -> dict | None:
    return conn.execute(
        "SELECT t.* FROM phien p JOIN tai_khoan t ON t.id = p.tai_khoan_id "
        "WHERE p.token_bam = %s AND p.het_han > now()",
        (bam_token(token),),
    ).fetchone()


def tai_khoan_hien_tai(authorization: str | None = Header(None)) -> dict:
    """Dependency: tài khoản của token Bearer; thiếu hoặc hết hạn thì 401."""
    token = _doc_token(authorization)
    if token:
        with get_conn() as conn:
            tk = tim_tai_khoan(conn, token)
        if tk:
            tk["_token"] = token
            return tk
    raise HTTPException(401, "Cần đăng nhập (phiên không hợp lệ hoặc đã hết hạn)")


# Dùng trong router: tk: TaiKhoan
TaiKhoan = Annotated[dict, Depends(tai_khoan_hien_tai)]


def can_quyen(tk: dict, quyen: str) -> None:
    if quyen not in quyen_cua(tk):
        raise HTTPException(
            403,
            "Tính năng này dành cho gói trả phí. Xem màn hình Gói dịch vụ để nâng cấp (thanh toán thử).",
        )
