from fastapi import APIRouter, HTTPException

from app.db import get_conn

router = APIRouter(tags=["Thống kê"])

SQL = {
    "tinh": """
        SELECT ma_tinh AS ma, ten, dien_tich_km2, dan_so, ky, nguon
        FROM tinh WHERE ma_tinh = %s""",
    "xa": """
        SELECT ma_xa AS ma, ten, dien_tich_km2, dan_so, ky, nguon
        FROM xa_phuong WHERE ma_xa = %s""",
}

CAP_THEO_DO_DAI = {2: "tinh", 5: "xa"}


def chi_tieu(ma_chi_tieu, ten, gia_tri, don_vi, ky, nguon, loai_du_lieu="quan_sat"):
    """Một dòng chỉ tiêu. Thiếu giá trị thì ky, nguon, loai_du_lieu cũng là null."""
    if gia_tri is None:
        ky = nguon = loai_du_lieu = None
    return {
        "ma_chi_tieu": ma_chi_tieu,
        "ten": ten,
        "gia_tri": gia_tri,
        "don_vi": don_vi,
        "ky": ky,
        "nguon": nguon,
        "loai_du_lieu": loai_du_lieu,
    }


@router.get("/statistics/{ma}")
def statistics(ma: str):
    """Chỉ tiêu của một tỉnh (mã 2 ký tự) hoặc xã/phường (mã 5 ký tự)."""
    cap = CAP_THEO_DO_DAI.get(len(ma)) if ma.isdigit() else None
    if cap is None:
        raise HTTPException(404, f"Không có đơn vị hành chính mã {ma}")

    with get_conn() as conn:
        row = conn.execute(SQL[cap], (ma,)).fetchone()
    if row is None:
        raise HTTPException(404, f"Không có đơn vị hành chính mã {ma}")

    dan_so, dien_tich = row["dan_so"], row["dien_tich_km2"]
    mat_do = round(dan_so / dien_tich, 1) if dan_so is not None and dien_tich else None
    ky, nguon = row["ky"], row["nguon"]

    return {
        "ma": row["ma"],
        "cap": cap,
        "ten": row["ten"],
        "chi_tieu": [
            chi_tieu("dan_so", "Dân số", dan_so, "người", ky, nguon),
            chi_tieu("dien_tich_km2", "Diện tích", dien_tich, "km²", ky, nguon),
            chi_tieu(
                "mat_do",
                "Mật độ dân số",
                mat_do,
                "người/km²",
                ky,
                f"Tính từ dân số và diện tích ({nguon})" if nguon else None,
            ),
        ],
    }
