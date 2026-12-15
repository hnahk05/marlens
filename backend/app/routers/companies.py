from fastapi import APIRouter

from app.db import get_conn
from app.routers.geo import geojson_response

router = APIRouter(tags=["Công ty"])

SQL = """
SELECT json_build_object('type', 'FeatureCollection', 'features',
  COALESCE(json_agg(json_build_object(
    'type', 'Feature',
    'geometry', ST_AsGeoJSON(geom, 6)::json,
    'properties', json_build_object('id', id, 'ten', ten, 'nhom', nhom, 'dia_chi', dia_chi,
                                    'nguon', nguon, 'tin_cay', tin_cay, 'ma_xa', ma_xa)
  ) ORDER BY id), '[]'::json))::text AS fc
FROM cong_ty"""


@router.get("/companies")
def companies():
    """GeoJSON toàn bộ công ty (giao diện gom cụm nên cần cả lớp). `tin_cay` null với điểm OpenStreetMap."""
    with get_conn() as conn:
        return geojson_response(conn.execute(SQL).fetchone()["fc"])
