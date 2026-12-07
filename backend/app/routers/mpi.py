import json
from pathlib import Path

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.db import get_conn
from app.mpi.mpi import tinh_mpi_theo_nganh
from app.routers.geo import SAI_SO_XA
from app.routers.provinces import tinh_ton_tai

router = APIRouter(tags=["Chọn ngành và MPI"])

NGANH_JSON = Path(__file__).resolve().parent.parent / "mpi" / "nganh.json"

SQL_HINH_HOC = """
SELECT ma_xa, ST_AsGeoJSON(ST_Multi(ST_SimplifyPreserveTopology(geom, %(sai_so)s)), 6)::json AS geometry
FROM xa_phuong WHERE ma_tinh = %(ma_tinh)s ORDER BY ma_xa"""


class MpiRequest(BaseModel):
    ma_tinh: str = Field(
        "01", pattern=r"^\d{2}$", description="Mã tỉnh; thí điểm: 01 (Hà Nội)"
    )
    nganh: str = Field(description="Mã ngành, lấy từ GET /api/nganh")
    trong_so: dict[str, float] | None = Field(
        None,
        description="Trọng số theo dan_so, mat_do, so_diem_ban, khoang_cach_buu_cuc, so_doi_thu. "
        "Bỏ trống thì dùng trọng số mặc định của ngành; luôn được chia lại để tổng = 1.",
    )


@router.get("/nganh")
def nganh():
    """Danh mục ngành và trọng số mặc định (đọc từ app/mpi/nganh.json của TV4)."""
    catalog = json.loads(NGANH_JSON.read_text(encoding="utf-8"))
    return [
        {
            "ma_nganh": n["ma_nganh"],
            "ten": n["ten"],
            "trong_so_mac_dinh": n["trong_so_mac_dinh"],
        }
        for n in catalog
    ]


@router.post("/mpi")
def mpi(body: MpiRequest):
    """Xếp hạng MPI các xã/phường của một tỉnh theo ngành và trọng số.

    Lỗi trọng số (âm, tổng bằng 0, mã chỉ tiêu lạ) hoặc ngành không có: 422.
    Khu vực thiếu chỉ tiêu nào thì `mpi` là null và `thieu_du_lieu` ghi tên chỉ tiêu đó.
    """
    with get_conn() as conn:
        if not tinh_ton_tai(conn, body.ma_tinh):
            raise HTTPException(404, f"Không có tỉnh mã {body.ma_tinh}")
        hinh_hoc = conn.execute(
            SQL_HINH_HOC, {"sai_so": SAI_SO_XA, "ma_tinh": body.ma_tinh}
        ).fetchall()
    if not hinh_hoc:
        raise HTTPException(409, f"Tỉnh {body.ma_tinh} chưa có dữ liệu cấp xã/phường")

    try:
        ket_qua = tinh_mpi_theo_nganh(body.ma_tinh, body.nganh, body.trong_so)
    except ValueError as e:
        raise HTTPException(422, str(e)) from e

    theo_ma = {r["ma"]: r for r in ket_qua["xep_hang"]}
    features = []
    for h in hinh_hoc:
        r = theo_ma.get(h["ma_xa"])
        features.append(
            {
                "type": "Feature",
                "geometry": h["geometry"],
                "properties": {
                    "ma_xa": h["ma_xa"],
                    "ten": r["ten"] if r else None,
                    "ma_tinh": body.ma_tinh,
                    "mpi": r["mpi"] if r else None,
                    "hang": r["hang"] if r else None,
                },
            }
        )
    return {**ket_qua, "geojson": {"type": "FeatureCollection", "features": features}}
