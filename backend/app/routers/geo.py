from fastapi import APIRouter, HTTPException, Query, Response

from app.db import get_conn
from app.routers.provinces import tinh_ton_tai

router = APIRouter(tags=["Bản đồ (GeoJSON)"])

# Sai số đơn giản hóa (độ): ~500 m cho tỉnh, ~10 m cho xã/phường.
# Đo trên dữ liệu thật: tỉnh ~200 kB, 94 xã Đà Nẵng ~480 kB.
SAI_SO_TINH = 0.005
SAI_SO_XA = 0.0001

SQL_TINH = """
SELECT json_build_object('type', 'FeatureCollection', 'features',
  COALESCE(json_agg(json_build_object(
    'type', 'Feature',
    'geometry', ST_AsGeoJSON(ST_Multi(ST_SimplifyPreserveTopology(geom, %(sai_so)s)), 6)::json,
    'properties', json_build_object(
      'ma_tinh', ma_tinh, 'ten', ten, 'loai', loai,
      'dien_tich_km2', dien_tich_km2, 'dan_so', dan_so,
      'mat_do', ROUND(dan_so / NULLIF(dien_tich_km2, 0), 1))
  ) ORDER BY ma_tinh), '[]'::json))::text AS fc
FROM tinh
WHERE %(ma_tinh)s::text IS NULL OR ma_tinh = %(ma_tinh)s"""

SQL_XA = """
SELECT json_build_object('type', 'FeatureCollection', 'features',
  COALESCE(json_agg(json_build_object(
    'type', 'Feature',
    'geometry', ST_AsGeoJSON(ST_Multi(ST_SimplifyPreserveTopology(geom, %(sai_so)s)), 6)::json,
    'properties', json_build_object(
      'ma_xa', ma_xa, 'ten', ten, 'loai', loai, 'ma_tinh', ma_tinh,
      'dien_tich_km2', dien_tich_km2, 'dan_so', dan_so,
      'mat_do', ROUND(dan_so / NULLIF(dien_tich_km2, 0), 1),
      'mpi', NULL)
  ) ORDER BY ma_xa), '[]'::json))::text AS fc
FROM xa_phuong
WHERE ma_tinh = %(ma_tinh)s"""


def geojson_response(text: str) -> Response:
    # PostGIS đã dựng sẵn chuỗi JSON, trả thẳng để khỏi parse rồi serialize lại.
    return Response(content=text, media_type="application/geo+json")


@router.get("/geo/provinces")
def geo_provinces(
    ma_tinh: str | None = Query(None, pattern=r"^\d{2}$", description="Chỉ lấy một tỉnh, ví dụ 48 (Đà Nẵng)"),
):
    """GeoJSON ranh giới 34 tỉnh, properties như /api/provinces.

    Lấy một tỉnh thì giữ chi tiết như lớp xã/phường để hai viền trùng nhau.
    """
    with get_conn() as conn:
        if ma_tinh and not tinh_ton_tai(conn, ma_tinh):
            raise HTTPException(404, f"Không có tỉnh mã {ma_tinh}")
        fc = conn.execute(
            SQL_TINH, {"sai_so": SAI_SO_XA if ma_tinh else SAI_SO_TINH, "ma_tinh": ma_tinh}
        ).fetchone()["fc"]
    return geojson_response(fc)


@router.get("/geo/wards")
def geo_wards(
    ma_tinh: str = Query(pattern=r"^\d{2}$", description="Mã tỉnh, ví dụ 48"),
):
    """GeoJSON ranh giới xã/phường của một tỉnh (hiện có: Đà Nẵng, 48)."""
    with get_conn() as conn:
        if not tinh_ton_tai(conn, ma_tinh):
            raise HTTPException(404, f"Không có tỉnh mã {ma_tinh}")
        fc = conn.execute(SQL_XA, {"sai_so": SAI_SO_XA, "ma_tinh": ma_tinh}).fetchone()[
            "fc"
        ]
    return geojson_response(fc)
