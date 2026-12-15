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

# Số điểm POI, công ty và km đường trong vùng. Chỉ tỉnh đã nạp cấp xã mới có, còn lại là null.
SQL_LOP = """
WITH xa AS (SELECT ma_xa FROM xa_phuong WHERE ma_xa = %(ma)s OR ma_tinh = %(ma)s)
SELECT (SELECT count(*) FROM poi WHERE ma_xa IN (TABLE xa)) AS so_poi,
       (SELECT count(*) FROM cong_ty WHERE ma_xa IN (TABLE xa)) AS so_cong_ty,
       (SELECT COALESCE(round(sum(km)::numeric, 1), 0)::float8 FROM duong_xa WHERE ma_xa IN (TABLE xa)) AS km_duong
WHERE EXISTS (TABLE xa)"""

SQL_NGUON = "SELECT lop, nguon, ky FROM nguon_du_lieu"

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
        lop = conn.execute(SQL_LOP, {"ma": ma}).fetchone() or {}
        nguon_lop = conn.execute(SQL_NGUON).fetchall()
    if row is None:
        raise HTTPException(404, f"Không có đơn vị hành chính mã {ma}")

    dan_so, dien_tich = row["dan_so"], row["dien_tich_km2"]
    mat_do = round(dan_so / dien_tich, 1) if dan_so is not None and dien_tich else None
    ky, nguon = row["ky"], row["nguon"]

    def nguon_cua(tu_khoa):
        r = next((r for r in nguon_lop if tu_khoa in r["lop"].lower()), {})
        return r.get("ky"), r.get("nguon")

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
            chi_tieu("so_poi", "Số điểm POI", lop.get("so_poi"), "điểm", *nguon_cua("poi")),
            chi_tieu("so_cong_ty", "Số công ty", lop.get("so_cong_ty"), "công ty", *nguon_cua("công ty")),
            chi_tieu("km_duong", "Chiều dài đường", lop.get("km_duong"), "km", *nguon_cua("đường")),
        ],
    }
