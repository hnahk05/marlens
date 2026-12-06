from fastapi import APIRouter

from app.db import get_conn

router = APIRouter(tags=["Nguồn dữ liệu"])


@router.get("/sources")
def sources():
    """Nguồn, kỳ số liệu và ghi chú của từng lớp dữ liệu (bảng nguon_du_lieu).

    Giữ thứ tự nạp (bảng không có cột thứ tự), nên khi sửa dòng nào thì xếp lại cuối.
    """
    with get_conn() as conn:
        return conn.execute(
            "SELECT lop, nguon, ky, ghi_chu FROM nguon_du_lieu ORDER BY ctid"
        ).fetchall()
