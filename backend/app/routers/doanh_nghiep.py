"""Doanh nghiệp: lọc công ty theo nhóm ngành, thống kê theo xã/phường và tìm cụm tập trung (DBSCAN)."""

from fastapi import APIRouter, HTTPException, Query

from app.db import get_conn

router = APIRouter(tags=["Doanh nghiệp"])

# Cụm tập trung: ST_ClusterDBSCAN của PostGIS trên tọa độ mét (UTM 49N, vùng chứa Đà Nẵng).
# Một công ty thuộc cụm khi trong bán kính `ban_kinh_m` có ít nhất `toi_thieu` công ty (kể cả nó).
# Điểm biên nằm giữa hai cụm chỉ được gán cho một cụm, nên một cụm có thể còn ít hơn `toi_thieu` điểm:
# bỏ các cụm đó để cụm nào hiện ra cũng đủ ngưỡng.
SQL_CUM = """
WITH c AS (
  SELECT id, nhom, ma_xa, geom,
         ST_ClusterDBSCAN(ST_Transform(geom, 32649), eps := %(eps)s, minpoints := %(minp)s) OVER () AS cum
  FROM cong_ty
  WHERE nhom = ANY(%(nhom)s)
), g AS (
  SELECT cum, count(*)::int AS so_cong_ty,
         ST_Centroid(ST_Collect(geom)) AS tam,
         ST_Transform(ST_Buffer(ST_ConvexHull(ST_Collect(ST_Transform(geom, 32649))), 60, 'quad_segs=4'), 4326) AS vung,
         mode() WITHIN GROUP (ORDER BY ma_xa) AS ma_xa
  FROM c WHERE cum IS NOT NULL GROUP BY cum
  HAVING count(*) >= %(minp)s
), n AS (
  SELECT cum, json_object_agg(nhom, so) AS theo_nhom FROM (
    SELECT cum, nhom, count(*)::int AS so FROM c WHERE cum IS NOT NULL GROUP BY cum, nhom
  ) s GROUP BY cum
)
SELECT g.so_cong_ty, ST_AsGeoJSON(g.vung, 6)::json AS vung,
       round(ST_X(g.tam)::numeric, 6)::float8 AS lng, round(ST_Y(g.tam)::numeric, 6)::float8 AS lat,
       g.ma_xa, x.ten AS ten_xa, n.theo_nhom,
       (ST_Area(g.vung::geography) / 1e6)::float8 AS dien_tich_km2
FROM g JOIN n USING (cum) LEFT JOIN xa_phuong x ON x.ma_xa = g.ma_xa
ORDER BY g.so_cong_ty DESC, g.ma_xa"""

SQL_TONG = """
SELECT (SELECT count(*) FROM cong_ty WHERE nhom = ANY(%(nhom)s))::int AS tong,
       (SELECT count(*) FROM cong_ty)::int AS tong_tat_ca,
       (SELECT COALESCE(json_object_agg(nhom, so), '{}') FROM (
          SELECT nhom, count(*)::int AS so FROM cong_ty WHERE nhom = ANY(%(nhom)s) GROUP BY nhom) s) AS theo_nhom"""

SQL_XA = """
SELECT x.ma_xa AS ma, x.ten, x.dan_so, x.dien_tich_km2::float8 AS dien_tich_km2, count(c.id)::int AS so_cong_ty
FROM xa_phuong x
JOIN cong_ty c ON c.ma_xa = x.ma_xa AND c.nhom = ANY(%(nhom)s)
WHERE x.ma_tinh = %(ma_tinh)s
GROUP BY x.ma_xa
ORDER BY so_cong_ty DESC, x.ma_xa"""


def toi_thieu_mac_dinh(so_cong_ty: int) -> int:
    """Ngưỡng tự chọn: khoảng 1 công ty trên 250 công ty đang lọc, ít nhất 4.

    Ngưỡng cố định không hợp cả hai trường hợp: lọc tất cả (5.772 điểm) với ngưỡng nhỏ thì cụm nối
    nhau thành một vùng lớn cả nội thành; lọc một nhóm (vài trăm điểm) với ngưỡng lớn thì không có cụm nào.
    """
    return max(4, round(so_cong_ty / 250))


def nhom_hop_le(conn) -> list[str]:
    return [r["nhom"] for r in conn.execute("SELECT DISTINCT nhom FROM cong_ty ORDER BY nhom").fetchall()]


@router.get("/doanh-nghiep")
def doanh_nghiep(
    nhom: str | None = Query(
        None, description="Mã nhóm ngành, cách nhau dấu phẩy (xay_dung_bds, cong_nghe, ...); bỏ trống là tất cả"
    ),
    ban_kinh_m: int = Query(200, ge=50, le=2000, description="Bán kính gom cụm (mét)"),
    toi_thieu: int | None = Query(
        None, ge=3, le=100,
        description="Số công ty tối thiểu trong bán kính để thành cụm; bỏ trống thì tự chọn theo số công ty",
    ),
    ma_tinh: str = Query("48", pattern=r"^\d{2}$", description="Mã tỉnh; hiện có: 48 (Đà Nẵng)"),
):
    """Công ty theo nhóm ngành: tổng số, số theo nhóm, theo xã/phường và các cụm tập trung.

    Cụm tìm bằng DBSCAN (ST_ClusterDBSCAN). Mỗi cụm có đường bao (bao lồi nới 60 m), số công ty,
    số theo nhóm và xã/phường chứa nhiều công ty của cụm nhất. Danh sách công ty không phải danh
    sách đăng ký kinh doanh (xem data/sources.md).
    """
    with get_conn() as conn:
        co = nhom_hop_le(conn)
        ds = [v.strip() for v in (nhom or "").split(",") if v.strip()] or co
        la = sorted(set(ds) - set(co))
        if la:
            raise HTTPException(422, f"Nhóm không có trong dữ liệu: {', '.join(la)}. Hợp lệ: {', '.join(co)}")
        params = {"nhom": ds, "eps": ban_kinh_m, "ma_tinh": ma_tinh}
        tong = conn.execute(SQL_TONG, params).fetchone()
        toi_thieu = toi_thieu or toi_thieu_mac_dinh(tong["tong"])
        cum = conn.execute(SQL_CUM, {**params, "minp": toi_thieu}).fetchall()
        xa = conn.execute(SQL_XA, params).fetchall()

    features = []
    for i, r in enumerate(cum, start=1):
        theo_nhom = dict(sorted(r["theo_nhom"].items(), key=lambda kv: (-kv[1], kv[0])))
        nhom_chinh, so_chinh = next(iter(theo_nhom.items()))
        features.append({
            "type": "Feature",
            "geometry": r["vung"],
            "properties": {
                "hang": i,
                "so_cong_ty": r["so_cong_ty"],
                "nhom_chinh": nhom_chinh,
                "ty_le_nhom_chinh": round(so_chinh / r["so_cong_ty"], 3),
                "theo_nhom": theo_nhom,
                "ma_xa": r["ma_xa"],
                "ten_xa": r["ten_xa"],
                "tam": [r["lng"], r["lat"]],
                "dien_tich_km2": round(r["dien_tich_km2"], 3),
            },
        })
    trong_cum = sum(f["properties"]["so_cong_ty"] for f in features)
    theo_xa = [
        {
            **r,
            "tren_10k_dan": round(r["so_cong_ty"] / r["dan_so"] * 10_000, 2) if r["dan_so"] else None,
            "tren_km2": round(r["so_cong_ty"] / r["dien_tich_km2"], 2) if r["dien_tich_km2"] else None,
        }
        for r in xa
    ]
    return {
        "nhom": ds,
        "ban_kinh_m": ban_kinh_m,
        "toi_thieu": toi_thieu,
        "tong": tong["tong"],
        "tong_tat_ca": tong["tong_tat_ca"],
        "theo_nhom": tong["theo_nhom"],
        "trong_cum": trong_cum,
        "theo_xa": theo_xa,
        "cum": {"type": "FeatureCollection", "features": features},
    }
