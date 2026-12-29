"""Xuất báo cáo xếp hạng MPI ra CSV (mở được bằng Excel). Dành cho gói trả phí."""

import csv
import io
from datetime import datetime
from zoneinfo import ZoneInfo

from fastapi import APIRouter, HTTPException, Query, Response

from app.mpi.mpi import tinh_mpi_theo_nganh
from app.routers.mpi import doc_nganh
from app.saas import TaiKhoan, can_quyen

router = APIRouter(tags=["Xuất báo cáo (gói trả phí)"])

TEN_CHI_TIEU = {
    "dan_so": "Dân số (người)",
    "mat_do": "Mật độ (người/km²)",
    "so_diem_ban": "Số điểm bán",
    "khoang_cach_buu_cuc": "Khoảng cách tới bưu cục (m)",
    "so_doi_thu": "Số đối thủ",
    "suc_mua": "Sức mua ước lượng (điểm)",
    "so_diem_tham_quan": "Số điểm tham quan",
}


def _so(v, chu_so=1):
    """Số cho CSV: số nguyên bỏ phần .0, số lẻ làm tròn; thiếu thì để trống."""
    if v is None:
        return ""
    if isinstance(v, float):
        return int(v) if v.is_integer() else round(v, chu_so)
    return v


@router.get("/bao-cao/mpi.csv")
def xuat_mpi(
    tk: TaiKhoan,
    nganh: str = Query(description="Mã ngành, hoặc tat_ca để xuất cả 7 ngành (gói Doanh nghiệp)"),
    ma_tinh: str = Query("48", pattern=r"^\d{2}$"),
):
    """Bảng xếp hạng MPI theo trọng số mặc định của ngành, kèm số liệu gốc từng chỉ tiêu.

    Cần đăng nhập; gói Miễn phí nhận 403. `nganh=tat_ca` cần gói Doanh nghiệp.
    """
    ds_nganh = doc_nganh()
    if nganh == "tat_ca":
        can_quyen(tk, "bao_cao_moi_nganh")
        chon = ds_nganh
    else:
        can_quyen(tk, "xuat_bao_cao")
        chon = [n for n in ds_nganh if n["ma_nganh"] == nganh]
        if not chon:
            raise HTTPException(422, f"Không có ngành {nganh!r}")

    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["Ngành", "Hạng", "Mã xã/phường", "Tên xã/phường", "MPI (0-100)",
                *TEN_CHI_TIEU.values(), "Thiếu dữ liệu"])
    # Ô chỉ tiêu để trống: ngành đó không dùng chỉ tiêu này (trọng số 0) hoặc xã thiếu số liệu
    for n in chon:
        kq = tinh_mpi_theo_nganh(ma_tinh, n["ma_nganh"])
        for r in kq["xep_hang"]:
            gt = r["gia_tri"]
            w.writerow([
                n["ten"], r["hang"] or "", r["ma"], r["ten"], _so(r["mpi"], 2),
                *[_so(gt.get(k)) for k in TEN_CHI_TIEU],
                ", ".join(r["thieu_du_lieu"]) if r["thieu_du_lieu"] else "",
            ])
    ngay = datetime.now(ZoneInfo("Asia/Ho_Chi_Minh")).strftime("%Y%m%d")
    ten_file = f"marlens-mpi-{nganh}-{ngay}.csv"
    # BOM để Excel trên Windows nhận đúng tiếng Việt (UTF-8)
    return Response(
        content="\ufeff" + buf.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{ten_file}"'},
    )
