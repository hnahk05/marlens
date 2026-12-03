"""Bảng chỉ tiêu dân số và mật độ cấp xã/phường cho MPI GĐ2."""

import re

import numpy as np
import pandas as pd


_COT_XA = (
    "ma_xa", "ten", "loai", "ma_tinh", "dien_tich_km2", "dan_so", "ky", "nguon",
)
_SQL_XA_THEO_TINH = """
    SELECT ma_xa, ten, loai, ma_tinh, dien_tich_km2, dan_so, ky, nguon
    FROM xa_phuong
    WHERE ma_tinh = %s
    ORDER BY ma_xa
"""


def tinh_mat_do(df: pd.DataFrame) -> pd.DataFrame:
    """Thêm mật độ người/km² chưa làm tròn, không sửa bảng đầu vào."""
    dan_so = pd.to_numeric(df["dan_so"], errors="coerce").astype("float64")
    dien_tich = pd.to_numeric(df["dien_tich_km2"], errors="coerce").astype("float64")
    dan_so = dan_so.where(np.isfinite(dan_so) & dan_so.ge(0))
    dien_tich = dien_tich.where(np.isfinite(dien_tich) & dien_tich.gt(0))
    mat_do = dan_so / dien_tich
    return df.assign(mat_do=mat_do.where(np.isfinite(mat_do)))


def lay_chi_tieu_xa(ma_tinh: str) -> pd.DataFrame:
    """Lấy tất cả xã/phường trong tỉnh bằng kết nối CSDL của TV2."""
    if not isinstance(ma_tinh, str) or re.fullmatch(r"[0-9]{2}", ma_tinh) is None:
        raise ValueError("Mã tỉnh phải là chuỗi gồm 2 chữ số")

    # Chỉ cần CSDL khi truy vấn; phân tích từ tệp vẫn dùng được hàm tính mật độ.
    from app.db import get_conn

    with get_conn() as conn:
        rows = conn.execute(_SQL_XA_THEO_TINH, (ma_tinh,)).fetchall()

    return tinh_mat_do(pd.DataFrame.from_records(rows, columns=_COT_XA))


def loc_chi_tieu(
    df: pd.DataFrame,
    dan_so_min: float | None = None,
    mat_do_min: float | None = None,
) -> pd.DataFrame:
    """Lọc theo ngưỡng bao gồm biên, không tính lại điểm hay hạng MPI."""
    mask = pd.Series(True, index=df.index)
    for cot, nguong in (("dan_so", dan_so_min), ("mat_do", mat_do_min)):
        if nguong is not None:
            values = pd.to_numeric(df[cot], errors="coerce")
            mask &= (np.isfinite(values) & values.ge(nguong)).fillna(False)
    return df.loc[mask].copy()
