from fastapi import APIRouter, Query

from app.db import get_conn

router = APIRouter(tags=["Tìm kiếm"])

SQL = """
SELECT ma_tinh AS ma, ten, loai, 'tinh' AS cap
FROM tinh
WHERE unaccent(lower(ten)) LIKE unaccent(lower(%s))
UNION ALL
SELECT ma_xa AS ma, ten, loai, 'xa' AS cap
FROM xa_phuong
WHERE unaccent(lower(ten)) LIKE unaccent(lower(%s))
ORDER BY ten
LIMIT 20
"""


@router.get("/search")
def search(q: str = Query(min_length=1, max_length=100, description="Tên tỉnh hoặc xã/phường")):
    """Tìm kiếm tỉnh và xã/phường theo tên (không phân biệt dấu)."""
    pattern = f"%{q}%"
    with get_conn() as conn:
        rows = conn.execute(SQL, (pattern, pattern)).fetchall()
    return rows
