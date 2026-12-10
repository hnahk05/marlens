from fastapi import APIRouter, HTTPException, Path

from app.db import get_conn

router = APIRouter(tags=["Tỉnh, xã/phường"])

MA_TINH = Path(pattern=r"^\d{2}$", description="Mã tỉnh 2 ký tự, ví dụ 01")

SQL_TINH = """
SELECT ma_tinh, ten, loai, dien_tich_km2, dan_so,
       ROUND(dan_so / NULLIF(dien_tich_km2, 0), 1) AS mat_do
FROM tinh
ORDER BY ma_tinh"""

SQL_XA = """
SELECT ma_xa, ten, loai, ma_tinh, dien_tich_km2, dan_so,
       ROUND(dan_so / NULLIF(dien_tich_km2, 0), 1) AS mat_do
FROM xa_phuong
WHERE ma_tinh = %s
ORDER BY ma_xa"""


def tinh_ton_tai(conn, ma_tinh: str) -> bool:
    return (
        conn.execute("SELECT 1 FROM tinh WHERE ma_tinh = %s", (ma_tinh,)).fetchone()
        is not None
    )


@router.get("/provinces")
def list_provinces():
    """Danh sách 34 tỉnh/thành phố kèm diện tích, dân số, mật độ."""
    with get_conn() as conn:
        return conn.execute(SQL_TINH).fetchall()


@router.get("/provinces/{ma_tinh}/wards")
def list_wards(ma_tinh: str = MA_TINH):
    """Danh sách xã/phường của một tỉnh. Tỉnh chưa có dữ liệu cấp xã trả danh sách rỗng."""
    with get_conn() as conn:
        if not tinh_ton_tai(conn, ma_tinh):
            raise HTTPException(404, f"Không có tỉnh mã {ma_tinh}")
        return conn.execute(SQL_XA, (ma_tinh,)).fetchall()
