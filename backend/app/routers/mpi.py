import json
from pathlib import Path

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, Field

from app.db import get_conn
from app.mpi.mpi import tinh_mpi_theo_nganh
from app.routers.geo import SAI_SO_XA
from app.routers.provinces import tinh_ton_tai

router = APIRouter(tags=["Chọn ngành và MPI"])

NGANH_JSON = Path(__file__).resolve().parent.parent / "mpi" / "nganh.json"

SQL_HINH_HOC = """
SELECT ma_xa, ST_AsGeoJSON(ST_Multi(ST_SimplifyPreserveTopology(geom, %(sai_so)s)), 6) AS geometry
FROM xa_phuong WHERE ma_tinh = %(ma_tinh)s ORDER BY ma_xa"""

# Hình học đã đơn giản hóa theo tỉnh, giữ dạng chuỗi GeoJSON để ghép thẳng vào
# response. Đơn giản hóa 94 xã Đà Nẵng tốn ~200 ms mỗi lần mà ranh giới không đổi
# khi chạy app, nên chỉ làm một lần. Nạp lại ranh giới thì khởi động lại backend.
_HINH_HOC_CACHE: dict[str, list[tuple[str, str]]] = {}


def doc_nganh() -> list[dict]:
    return json.loads(NGANH_JSON.read_text(encoding="utf-8"))


def hinh_hoc_xa(conn, ma_tinh: str) -> list[tuple[str, str]]:
    """[(ma_xa, chuỗi GeoJSON geometry)] của các xã trong tỉnh, sắp theo mã."""
    if ma_tinh not in _HINH_HOC_CACHE:
        rows = conn.execute(
            SQL_HINH_HOC, {"sai_so": SAI_SO_XA, "ma_tinh": ma_tinh}
        ).fetchall()
        if not rows:
            return []  # không cache: tỉnh có thể được nạp dữ liệu sau
        _HINH_HOC_CACHE[ma_tinh] = [(r["ma_xa"], r["geometry"]) for r in rows]
    return _HINH_HOC_CACHE[ma_tinh]


def _dumps(obj) -> str:
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"))


class MpiRequest(BaseModel):
    ma_tinh: str = Field(
        "48", pattern=r"^\d{2}$", description="Mã tỉnh; hiện có: 48 (Đà Nẵng)"
    )
    nganh: str = Field(description="Mã ngành, lấy từ GET /api/nganh")
    trong_so: dict[str, float] | None = Field(
        None,
        description="Trọng số theo dan_so, mat_do, so_diem_ban, khoang_cach_buu_cuc, so_doi_thu, "
        "suc_mua, so_diem_tham_quan. "
        "Bỏ trống thì dùng trọng số mặc định của ngành; luôn được chia lại để tổng = 1.",
    )


@router.get("/nganh")
def nganh():
    """Danh mục ngành và trọng số mặc định (đọc từ app/mpi/nganh.json của TV4)."""
    return [
        {
            "ma_nganh": n["ma_nganh"],
            "ten": n["ten"],
            "trong_so_mac_dinh": n["trong_so_mac_dinh"],
        }
        for n in doc_nganh()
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
        hinh_hoc = hinh_hoc_xa(conn, body.ma_tinh)
    if not hinh_hoc:
        raise HTTPException(409, f"Tỉnh {body.ma_tinh} chưa có dữ liệu cấp xã/phường")

    try:
        ket_qua = tinh_mpi_theo_nganh(body.ma_tinh, body.nganh, body.trong_so)
    except ValueError as e:
        raise HTTPException(422, str(e)) from e

    # Ghép chuỗi JSON thay vì để FastAPI duyệt lại ~470 kB tọa độ (tiết kiệm ~0,5 s).
    theo_ma = {r["ma"]: r for r in ket_qua["xep_hang"]}
    features = []
    for ma_xa, geometry in hinh_hoc:
        r = theo_ma.get(ma_xa)
        if r is None:
            continue  # đặc khu Hoàng Sa không xếp hạng (xem indicators.py)
        properties = {
            "ma_xa": ma_xa,
            "ten": r.get("ten"),
            "ma_tinh": body.ma_tinh,
            "mpi": r.get("mpi"),
            "hang": r.get("hang"),
        }
        features.append(
            f'{{"type":"Feature","geometry":{geometry},"properties":{_dumps(properties)}}}'
        )
    geojson = '{"type":"FeatureCollection","features":[' + ",".join(features) + "]}"
    noi_dung = _dumps(ket_qua)[:-1] + ',"geojson":' + geojson + "}"
    return Response(content=noi_dung, media_type="application/json")
