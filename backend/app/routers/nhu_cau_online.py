"""Nhu cầu khách hàng trên mạng: số liệu thị trường online theo ngành và file mẫu đơn hàng.

Số liệu theo ngành là cấp cả nước, tổng hợp tay từ báo cáo công khai (xem thi_truong_online.json).
Đơn hàng của shop theo xã/phường do người dùng tự nhập ở giao diện, backend không lưu.
"""

import csv
import io
import json
from functools import cache
from pathlib import Path

from fastapi import APIRouter, Query, Response

from app.db import get_conn
from app.routers.mpi import doc_nganh

router = APIRouter(tags=["Nhu cầu khách hàng trên mạng"])

DU_LIEU = Path(__file__).resolve().parent.parent / "thi_truong" / "thi_truong_online.json"


@cache
def _doc() -> dict:
    return json.loads(DU_LIEU.read_text(encoding="utf-8"))


@router.get("/nhu-cau-online")
def nhu_cau_online():
    """Quy mô, tăng trưởng, kênh bán online theo 7 ngành của MPI, kèm nguồn từng con số."""
    d = _doc()
    ten = {n["ma_nganh"]: n["ten"] for n in doc_nganh()}
    return {**d, "nganh": [{**n, "ten": ten.get(n["ma_nganh"], n["ma_nganh"])} for n in d["nganh"]]}


@router.get("/nhu-cau-online/mau-don-hang.csv")
def mau_don_hang(ma_tinh: str = Query("48", pattern=r"^\d{2}$")):
    """File mẫu để shop điền số đơn online theo xã/phường (cột so_don, doanh_thu để trống)."""
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT ma_xa, ten FROM xa_phuong WHERE ma_tinh = %s ORDER BY ma_xa", (ma_tinh,)
        ).fetchall()
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["ma_xa", "ten_xa", "so_don", "doanh_thu"])
    for r in rows:
        w.writerow([r["ma_xa"], r["ten"], "", ""])
    return Response(
        content="\ufeff" + buf.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="marlens-mau-don-hang.csv"'},
    )
