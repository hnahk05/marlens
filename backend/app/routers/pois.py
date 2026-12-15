from fastapi import APIRouter, HTTPException, Query

from app.db import get_conn
from app.routers.geo import geojson_response

router = APIRouter(tags=["Điểm bán, bưu cục (POI)"])

SQL = """
SELECT json_build_object('type', 'FeatureCollection', 'features',
  COALESCE(json_agg(json_build_object(
    'type', 'Feature',
    'geometry', ST_AsGeoJSON(geom, 6)::json,
    'properties', json_build_object('id', id, 'ten', ten, 'loai', loai,
                                    'dia_chi', dia_chi, 'nguon', nguon)
  ) ORDER BY id), '[]'::json))::text AS fc
FROM poi
WHERE (%(loai)s::text[] IS NULL OR loai = ANY(%(loai)s::text[]))
  AND (%(bbox)s::float8[] IS NULL
       -- ST_Intersects thay vì chỉ &&: && so bằng hộp bao float4 nên lọt điểm sát ngoài khung
       OR ST_Intersects(geom, ST_MakeEnvelope((%(bbox)s::float8[])[1], (%(bbox)s::float8[])[2],
                                              (%(bbox)s::float8[])[3], (%(bbox)s::float8[])[4], 4326)))"""


def parse_bbox(bbox: str | None) -> list[float] | None:
    if bbox is None:
        return None
    try:
        min_lng, min_lat, max_lng, max_lat = (float(v) for v in bbox.split(","))
    except ValueError:
        raise HTTPException(
            422, "bbox phải là minLng,minLat,maxLng,maxLat (4 số)"
        ) from None
    if not (-180 <= min_lng <= max_lng <= 180 and -90 <= min_lat <= max_lat <= 90):
        raise HTTPException(422, "bbox ngoài phạm vi kinh/vĩ độ hoặc min lớn hơn max")
    return [min_lng, min_lat, max_lng, max_lat]


@router.get("/pois")
def pois(
    bbox: str | None = Query(
        None, description="minLng,minLat,maxLng,maxLat; bỏ trống thì lấy toàn bộ"
    ),
    loai: str | None = Query(
        None,
        description="Mã loại, cách nhau dấu phẩy: cho, buu_cuc, my_pham, an_uong, ...",
    ),
):
    """GeoJSON điểm POI (properties: id, ten, loai, dia_chi, nguon); `ten` null nếu OSM không có tên."""
    khung = parse_bbox(bbox)
    loai_ds = [v.strip() for v in (loai or "").split(",") if v.strip()] or None
    with get_conn() as conn:
        if loai_ds:
            co = {
                r["loai"]
                for r in conn.execute(
                    "SELECT DISTINCT loai FROM poi WHERE loai IS NOT NULL"
                )
            }
            la = sorted(set(loai_ds) - co)
            if la:
                raise HTTPException(
                    422,
                    f"Loại không có trong dữ liệu: {', '.join(la)}. Hợp lệ: {', '.join(sorted(co))}",
                )
        fc = conn.execute(SQL, {"loai": loai_ds, "bbox": khung}).fetchone()["fc"]
    return geojson_response(fc)
