from typing import Literal

from fastapi import APIRouter, HTTPException, Query

from app.db import get_conn

router = APIRouter(tags=["Tìm kiếm và lọc"])

# bbox lấy từ mảnh lớn nhất của vùng: Đà Nẵng (Hoàng Sa) và Khánh Hòa (Trường Sa)
# có đảo xa, nếu lấy bbox cả vùng thì bản đồ bay tới giữa Biển Đông.
BBOX = """
(SELECT ARRAY[ST_XMin(e.g), ST_YMin(e.g), ST_XMax(e.g), ST_YMax(e.g)]
 FROM (SELECT ST_Envelope(d.geom) AS g FROM ST_Dump({geom}) d
       ORDER BY ST_Area(d.geom) DESC LIMIT 1) e)"""

# unaccent(lower(...)) để "hai chau" khớp "Hải Châu". %(mau)s đã escape ký tự đặc biệt của LIKE.
SQL_SEARCH = f"""
SELECT ma, cap, ten, ma_tinh, ten_tinh, bbox FROM (
  SELECT ma_tinh AS ma, 'tinh' AS cap, ten, ma_tinh, NULL::text AS ten_tinh,
         {BBOX.format(geom="geom")} AS bbox,
         unaccent(lower(ten)) AS khoa
  FROM tinh
  UNION ALL
  SELECT x.ma_xa, 'xa', x.ten, x.ma_tinh, t.ten,
         {BBOX.format(geom="x.geom")},
         unaccent(lower(x.ten))
  FROM xa_phuong x JOIN tinh t USING (ma_tinh)
) r
WHERE (%(ma_tinh)s::text IS NULL OR ma_tinh = %(ma_tinh)s) AND khoa LIKE '%%' || %(mau)s || '%%' ESCAPE '\\'
ORDER BY (khoa LIKE %(mau)s || '%%' ESCAPE '\\') DESC,  -- tên bắt đầu bằng từ khóa xếp trước
         (cap = 'tinh') DESC, khoa, ma
LIMIT %(limit)s"""

SQL_FILTER = """
SELECT ma_xa AS ma, ten, loai, dan_so, mat_do
FROM (
  SELECT ma_xa, ten, loai, dan_so, ma_tinh,
         ROUND(dan_so / NULLIF(dien_tich_km2, 0), 1) AS mat_do
  FROM xa_phuong
) x
WHERE (%(ma_tinh)s::text IS NULL OR ma_tinh = %(ma_tinh)s)
  AND (%(loai)s::text IS NULL OR loai = %(loai)s)
  AND (%(dan_so_min)s::numeric IS NULL OR dan_so >= %(dan_so_min)s)
  AND (%(mat_do_min)s::numeric IS NULL OR mat_do >= %(mat_do_min)s)
  AND (NOT %(chua_co_buu_cuc)s OR NOT EXISTS (
        SELECT 1 FROM poi b WHERE b.ma_xa = x.ma_xa AND b.loai = 'buu_cuc'))
ORDER BY mat_do DESC NULLS LAST, ma_xa"""


# Đường, POI và công ty theo tên. Một con đường gồm nhiều đoạn, và Đà Nẵng - Hội An - Tam Kỳ có
# nhiều đường trùng tên: gom các đoạn cùng tên nằm gần nhau (~1 km) thành một kết quả.
SQL_PLACES = """
WITH d AS (
  SELECT ten, geom, ST_ClusterDBSCAN(geom, 0.01, 1) OVER (PARTITION BY ten) AS cum
  FROM duong WHERE unaccent(lower(ten)) LIKE '%%' || %(mau)s || '%%' ESCAPE '\\'
), ds AS (
  SELECT 'duong' AS cap, ten, NULL::text AS dia_chi, ST_Collect(geom) AS geom,
         (array_agg(ST_StartPoint(geom)))[1] AS diem, ST_Length(ST_Collect(geom)) AS uu_tien
  FROM d GROUP BY ten, cum
  UNION ALL
  SELECT 'poi', ten, dia_chi, geom, geom, 0 FROM poi
  WHERE unaccent(lower(ten)) LIKE '%%' || %(mau)s || '%%' ESCAPE '\\'
  UNION ALL
  SELECT 'cong_ty', ten, dia_chi, geom, geom, COALESCE(tin_cay, 1) FROM cong_ty
  WHERE unaccent(lower(ten)) LIKE '%%' || %(mau)s || '%%' ESCAPE '\\'
), hang AS (
  SELECT *, row_number() OVER (PARTITION BY cap ORDER BY
      (unaccent(lower(ten)) = %(mau)s) DESC,
      (unaccent(lower(ten)) LIKE %(mau)s || '%%' ESCAPE '\\') DESC, uu_tien DESC, ten) AS stt
  FROM ds
)
SELECT h.cap, h.ten, h.dia_chi, x.ten AS ten_xa, x.ma_xa,
       ARRAY[ST_XMin(h.geom), ST_YMin(h.geom), ST_XMax(h.geom), ST_YMax(h.geom)] AS bbox
FROM hang h LEFT JOIN LATERAL (
  SELECT ten, ma_xa FROM xa_phuong WHERE ST_Intersects(geom, h.diem) LIMIT 1
) x ON TRUE
WHERE h.stt <= %(limit)s
ORDER BY array_position(ARRAY['duong', 'poi', 'cong_ty'], h.cap), h.stt"""


def escape_like(s: str) -> str:
    return s.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def mau_tim(conn, q: str) -> str:
    """Từ khóa bỏ dấu, chữ thường, đã escape cho LIKE (cùng quy tắc với cột tên)."""
    return conn.execute("SELECT unaccent(lower(%s)) AS mau", (escape_like(q),)).fetchone()["mau"]


@router.get("/search")
def search(
    q: str = Query(min_length=2, description="Tên tỉnh/xã, có dấu hoặc không dấu"),
    limit: int = Query(10, ge=1, le=50),
    ma_tinh: str | None = Query(None, pattern=r"^\d{2}$", description="Chỉ tìm trong một tỉnh"),
):
    """Tìm tỉnh và xã/phường theo tên (không phân biệt dấu, hoa thường).

    Kết quả có tên bắt đầu bằng từ khóa xếp trước, tỉnh xếp trước xã.
    `ma_tinh` là mã tỉnh của kết quả (cấp tỉnh thì bằng `ma`); `ten_tinh` là null
    với kết quả cấp tỉnh. `bbox` = [minLng, minLat, maxLng, maxLat].
    """
    q = q.strip()
    if len(q) < 2:
        raise HTTPException(422, "Từ khóa cần ít nhất 2 ký tự")
    with get_conn() as conn:
        mau = mau_tim(conn, q)
        return conn.execute(SQL_SEARCH, {"mau": mau, "limit": limit, "ma_tinh": ma_tinh}).fetchall()


@router.get("/search/places")
def search_places(
    q: str = Query(min_length=2, description="Tên đường, địa điểm hoặc công ty, có dấu hoặc không dấu"),
    limit: int = Query(5, ge=1, le=20, description="Số kết quả tối đa cho mỗi nhóm"),
):
    """Tìm đường, POI và công ty theo tên. `cap` là duong, poi hoặc cong_ty."""
    q = q.strip()
    if len(q) < 2:
        raise HTTPException(422, "Từ khóa cần ít nhất 2 ký tự")
    with get_conn() as conn:
        return conn.execute(SQL_PLACES, {"mau": mau_tim(conn, q), "limit": limit}).fetchall()


@router.get("/filter")
def filter_wards(
    ma_tinh: str | None = Query(
        None, pattern=r"^\d{2}$", description="Mã tỉnh, ví dụ 48"
    ),
    dan_so_min: float | None = Query(
        None, ge=0, description="Dân số tối thiểu (người)"
    ),
    mat_do_min: float | None = Query(
        None, ge=0, description="Mật độ tối thiểu (người/km²)"
    ),
    loai: Literal["Phường", "Xã", "Đặc khu"] | None = Query(
        None, description="Chỉ lấy phường hoặc chỉ lấy xã; bỏ trống thì lấy cả hai"
    ),
    chua_co_buu_cuc: bool = Query(
        False, description="Chỉ xã/phường chưa có bưu cục nằm trong"
    ),
):
    """Lọc xã/phường theo loại (phường/xã), dân số, mật độ và việc có bưu cục.

    Xếp theo mật độ giảm dần.

    Xã thiếu dân số hoặc diện tích không qua được bộ lọc dân số/mật độ tương ứng
    (thiếu dữ liệu thì không coi là đạt).
    """
    with get_conn() as conn:
        if chua_co_buu_cuc:
            # Chưa nạp bưu cục thì "chưa có bưu cục" đúng với mọi xã: kết quả sẽ sai lệch.
            co_buu_cuc = conn.execute(
                "SELECT EXISTS (SELECT 1 FROM poi WHERE loai = 'buu_cuc') AS co"
            ).fetchone()["co"]
            if not co_buu_cuc:
                raise HTTPException(409, "Chưa có dữ liệu bưu cục để lọc")
        return conn.execute(
            SQL_FILTER,
            {
                "ma_tinh": ma_tinh,
                "loai": loai,
                "dan_so_min": dan_so_min,
                "mat_do_min": mat_do_min,
                "chua_co_buu_cuc": chua_co_buu_cuc,
            },
        ).fetchall()
