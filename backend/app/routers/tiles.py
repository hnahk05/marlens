"""Vector tile mạng đường. Hơn 80 nghìn đoạn (~40 MB GeoJSON) nên không gửi cả lớp một lần."""

from fastapi import APIRouter, HTTPException, Path, Response

from app.db import get_conn

router = APIRouter(tags=["Bản đồ (vector tile)"])

SQL = """
WITH o AS (SELECT ST_TileEnvelope(%(z)s, %(x)s, %(y)s) AS khung)
SELECT ST_AsMVT(t, 'duong', 4096, 'geom') AS mvt FROM (
  SELECT d.ten, d.loai, d.nhom,
         ST_AsMVTGeom(ST_Transform(d.geom, 3857), o.khung, 4096, 64) AS geom
  FROM duong d, o
  WHERE d.geom && ST_Transform(o.khung, 4326) AND d.nhom = ANY(%(nhom)s)
) t WHERE geom IS NOT NULL"""


def nhom_theo_zoom(z: int) -> list[str]:
    """Thu nhỏ chỉ vẽ trục chính, phóng to dần mới có đường phố rồi ngõ/kiệt (khớp minzoom ở frontend)."""
    return ["truc_chinh"] + (["duong_pho"] if z >= 11 else []) + (["ngo_hem"] if z >= 13 else [])


@router.get("/tiles/duong/{z}/{x}/{y}", responses={200: {"content": {"application/vnd.mapbox-vector-tile": {}}}})
def tile_duong(z: int = Path(ge=0, le=20), x: int = Path(ge=0), y: int = Path(ge=0)):
    """Ô bản đồ MVT của lớp đường (layer `duong`; thuộc tính ten, loai, nhom)."""
    if x >= 2**z or y >= 2**z:
        raise HTTPException(422, "x, y ngoài phạm vi của mức zoom")
    with get_conn() as conn:
        mvt = conn.execute(SQL, {"z": z, "x": x, "y": y, "nhom": nhom_theo_zoom(z)}).fetchone()["mvt"]
    return Response(
        content=bytes(mvt),
        media_type="application/vnd.mapbox-vector-tile",
        headers={"Cache-Control": "public, max-age=3600"},
    )
