"""Bảng chỉ tiêu cấp xã/phường cho MPI."""

import re

import numpy as np
import pandas as pd

_COT_XA = (
    "ma_xa", "ten", "loai", "ma_tinh", "dien_tich_km2", "dan_so", "ky", "nguon",
)
# Bỏ đặc khu (Hoàng Sa): không có dân thường trú, và khoảng cách hơn 400 km tới bưu cục
# sẽ kéo lệch thang min-max, làm mọi xã/phường khác gần như bằng điểm nhau.
_SQL_XA_THEO_TINH = """
    SELECT ma_xa, ten, loai, ma_tinh, dien_tich_km2, dan_so, ky, nguon
    FROM xa_phuong
    WHERE ma_tinh = %s AND loai IS DISTINCT FROM 'Đặc khu'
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


# Chỉ tiêu đọc thẳng từ VIEW chi_tieu_xa (backend/sql/views.sql). suc_mua và so_diem_tham_quan
# thêm ở GĐ6: CSDL chưa chạy lại views.sql thì VIEW chưa có cột này và chỉ tiêu để thiếu (null).
COT_CHI_TIEU_XA = ("so_diem_ban", "khoang_cach_buu_cuc", "suc_mua", "so_diem_tham_quan")


def _lay_chi_tieu_poi(conn, table, ma_tinh, loai_doi_thu, chi_tieu):
    retail = [key for key in COT_CHI_TIEU_XA if key in chi_tieu]
    rivals = "so_doi_thu" in chi_tieu
    if table.empty or not (retail or rivals):
        return table

    views = conn.execute("""
        SELECT to_regclass('chi_tieu_xa') IS NOT NULL AS co_chi_tieu_xa,
               to_regclass('poi_dem') IS NOT NULL AS co_poi_dem,
               ARRAY(SELECT column_name::text FROM information_schema.columns
                     WHERE table_schema = current_schema() AND table_name = 'chi_tieu_xa') AS cot_chi_tieu_xa
    """).fetchone()
    if retail and views["co_chi_tieu_xa"]:
        co_cot = views.get("cot_chi_tieu_xa")
        cot = retail if co_cot is None else [key for key in retail if key in co_cot]
        if cot:
            # Tên cột lấy từ COT_CHI_TIEU_XA cố định ở trên, không từ dữ liệu người dùng
            rows = conn.execute(f"""
                SELECT c.ma_xa, {", ".join(f"c.{key}" for key in cot)}
                FROM chi_tieu_xa AS c JOIN xa_phuong AS x USING (ma_xa)
                WHERE x.ma_tinh = %s
            """, (ma_tinh,)).fetchall()
            extra = pd.DataFrame.from_records(rows, columns=["ma_xa", *cot])
            table = table.merge(extra, on="ma_xa", how="left", validate="one_to_one")

    if rivals and views["co_poi_dem"] and loai_doi_thu:
        rows = conn.execute("""
            SELECT p.ma_xa, p.loai, p.so_luong
            FROM poi_dem AS p JOIN xa_phuong AS x USING (ma_xa)
            WHERE x.ma_tinh = %s AND p.loai = ANY(%s)
        """, (ma_tinh, list(loai_doi_thu))).fetchall()
        if rows:
            counts = pd.DataFrame.from_records(rows).pivot(index="ma_xa", columns="loai", values="so_luong")
            # Không suy ra 0 từ dòng bị thiếu: view phải trả 0 tường minh nếu đã nạp loại POI.
            kinds = list(dict.fromkeys(loai_doi_thu))
            totals = counts.reindex(columns=kinds).sum(axis=1, min_count=len(kinds))
            table["so_doi_thu"] = table["ma_xa"].map(totals)

    for key in [*retail, *(["so_doi_thu"] if rivals else [])]:
        if key not in table:
            table[key] = np.nan
    return table


def lay_chi_tieu_xa(
    ma_tinh: str,
    *,
    loai_doi_thu: list[str] | None = None,
    chi_tieu: set[str] | None = None,
) -> pd.DataFrame:
    """Lấy xã/phường qua CSDL TV2; mặc định chỉ lấy dữ liệu dân cư GĐ2."""
    if not isinstance(ma_tinh, str) or re.fullmatch(r"[0-9]{2}", ma_tinh) is None:
        raise ValueError("Mã tỉnh phải là chuỗi gồm 2 chữ số")

    # Phân tích từ tệp vẫn dùng được hàm tính mật độ mà không cần CSDL.
    from app.db import get_conn

    with get_conn() as conn:
        rows = conn.execute(_SQL_XA_THEO_TINH, (ma_tinh,)).fetchall()
        table = tinh_mat_do(pd.DataFrame.from_records(rows, columns=_COT_XA))
        return _lay_chi_tieu_poi(conn, table, ma_tinh, loai_doi_thu, chi_tieu or set())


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
