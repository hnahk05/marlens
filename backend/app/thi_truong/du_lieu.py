"""Bảng đặc trưng cấp xã/phường: dân số, diện tích, số POI theo loại, số công ty theo nhóm, km đường."""

import pandas as pd

# Đặc khu (Hoàng Sa) không có dân thường trú nên không đưa vào phân tích, giống MPI.
SQL_XA = """
SELECT ma_xa, ten, loai, dan_so::float8 AS dan_so, dien_tich_km2::float8 AS dien_tich_km2
FROM xa_phuong
WHERE ma_tinh = %s AND loai IS DISTINCT FROM 'Đặc khu'
ORDER BY ma_xa"""

SQL_POI = """
SELECT p.ma_xa, p.loai, count(*)::int AS n FROM poi p JOIN xa_phuong x USING (ma_xa)
WHERE x.ma_tinh = %s AND p.loai IS NOT NULL GROUP BY 1, 2"""

SQL_CONG_TY = """
SELECT c.ma_xa, c.nhom, count(*)::int AS n FROM cong_ty c JOIN xa_phuong x USING (ma_xa)
WHERE x.ma_tinh = %s GROUP BY 1, 2"""

SQL_DUONG = """
SELECT d.ma_xa, sum(d.km)::float8 AS km FROM duong_xa d JOIN xa_phuong x USING (ma_xa)
WHERE x.ma_tinh = %s GROUP BY 1"""


def _dem(rows, cot: str) -> pd.DataFrame:
    if not rows:
        return pd.DataFrame()
    return pd.DataFrame.from_records(rows).pivot(index="ma_xa", columns=cot, values="n")


def lay_bang_xa(conn, ma_tinh: str) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """Trả (xa, poi, cong_ty), cùng index ma_xa.

    poi và cong_ty là bảng đếm (cột = loại/nhóm), ghi 0 khi xã không có điểm nào.
    xa có thêm cột km_duong (0 khi chưa nạp đường).
    """
    xa = pd.DataFrame.from_records(
        conn.execute(SQL_XA, (ma_tinh,)).fetchall(),
        columns=["ma_xa", "ten", "loai", "dan_so", "dien_tich_km2"],
    ).set_index("ma_xa")
    poi = _dem(conn.execute(SQL_POI, (ma_tinh,)).fetchall(), "loai")
    cong_ty = _dem(conn.execute(SQL_CONG_TY, (ma_tinh,)).fetchall(), "nhom")
    duong = conn.execute(SQL_DUONG, (ma_tinh,)).fetchall()
    km = pd.Series({r["ma_xa"]: r["km"] for r in duong}, dtype="float64")
    xa["km_duong"] = km.reindex(xa.index).fillna(0.0)
    poi = poi.reindex(xa.index).fillna(0).astype(int)
    cong_ty = cong_ty.reindex(xa.index).fillna(0).astype(int)
    return xa, poi, cong_ty
