"""Vùng phục vụ: vùng đi xe tới được trong 5–30 phút quanh một điểm, dân số và đối thủ bên trong."""

import json
import threading

import numpy as np
from fastapi import APIRouter, HTTPException, Query, Response

from app.db import get_conn
from app.routers.mpi import doc_nganh
from app.routers.provinces import tinh_ton_tai
from app.vung_phuc_vu.mang_duong import (
    KHONG_DI_XE,
    TOC_DO_KMH,
    MangDuong,
    gop_luoi,
    toc_do,
)

router = APIRouter(tags=["Vùng phục vụ"])

BAN_KINH_M = 200  # vùng phục vụ = các đoạn đường tới được, nới thêm 200 m (đi bộ từ đường vào nhà)
CACH_DUONG_TOI_DA_M = 500  # điểm chọn xa đường hơn mức này thì không tính
PHUT_MAC_DINH = 10

# Mạng đường chỉ đổi khi nạp lại dữ liệu (scripts/load_data.py): dựng một lần (~0,5 s, ~150 MB RAM).
# Nạp lại đường thì khởi động lại backend, giống bộ nhớ đệm hình học của MPI.
_MANG: MangDuong | None = None
_KHOA = threading.Lock()


def mang_duong() -> MangDuong:
    global _MANG
    with _KHOA:
        if _MANG is None:
            with get_conn() as conn:
                rows = conn.execute(
                    "SELECT loai, ST_AsBinary(geom, 'NDR') AS wkb FROM duong WHERE loai <> ALL(%s) ORDER BY id",
                    (list(KHONG_DI_XE),),
                ).fetchall()
            if not rows:
                raise HTTPException(409, "Chưa nạp mạng đường, chạy python scripts/load_data.py")
            # WKB LineString: 1 byte thứ tự byte, 4 byte kiểu, 4 byte số điểm, rồi các cặp float64
            toa_do = [np.frombuffer(r["wkb"], "<f8", offset=9).reshape(-1, 2) for r in rows]
            _MANG = MangDuong(toa_do, [toc_do(r["loai"]) for r in rows])
        return _MANG


def o_luoi_m(phut: int) -> float:
    """Ô gộp điểm: vùng càng lớn thì ô càng to (vẫn nhỏ hơn bán kính nới) để vẽ vùng nhanh."""
    return min(150.0, 20.0 + 5.0 * phut)


SQL = """
WITH d AS (
  SELECT ST_Transform(ST_SetSRID(ST_MakePoint(x, y), 4326), 32649) AS g
  FROM unnest(%(x)s::float8[], %(y)s::float8[]) AS t(x, y)
), b AS (
  -- Gộp vòng tròn quanh từng điểm (ST_Union nhanh hơn nhiều so với ST_Buffer của cả tập điểm)
  SELECT ST_Transform(ST_SimplifyPreserveTopology(ST_Union(ST_Buffer(g, %(r)s, 'quad_segs=2')), 15), 4326) AS geom
  FROM d
), v AS (
  -- Cắt phần ra biển, ra ngoài thành phố
  SELECT ST_Multi(ST_CollectionExtract(ST_Intersection(b.geom, t.geom), 3)) AS geom
  FROM b, tinh t WHERE t.ma_tinh = %(ma_tinh)s
), xa AS (
  SELECT x.ma_xa, x.ten, x.dan_so,
         (ST_Area(ST_Intersection(x.geom, v.geom)::geography) / NULLIF(ST_Area(x.geom::geography), 0))::float8 AS ty_le
  FROM xa_phuong x, v
  WHERE x.ma_tinh = %(ma_tinh)s AND ST_Intersects(x.geom, v.geom)
), p AS (
  SELECT p.id, p.ten, p.loai, p.dia_chi, p.geom FROM poi p, v WHERE ST_Intersects(p.geom, v.geom)
)
SELECT ST_AsGeoJSON(v.geom, 6) AS vung,
       (ST_Area(v.geom::geography) / 1e6)::float8 AS dien_tich_km2,
       (SELECT COALESCE(json_agg(json_build_object('ma', ma_xa, 'ten', ten, 'dan_so', dan_so, 'ty_le', ty_le)
                                 ORDER BY ty_le * COALESCE(dan_so, 0) DESC), '[]') FROM xa) AS xa,
       (SELECT COALESCE(json_object_agg(loai, n), '{}') FROM (SELECT loai, count(*) AS n FROM p GROUP BY loai) s) AS poi,
       (SELECT json_build_object('type', 'FeatureCollection', 'features', COALESCE(json_agg(json_build_object(
                 'type', 'Feature', 'geometry', ST_AsGeoJSON(geom, 6)::json,
                 'properties', json_build_object('id', id, 'ten', ten, 'loai', loai, 'dia_chi', dia_chi)
               ) ORDER BY id), '[]'))
        FROM p WHERE loai = ANY(%(doi_thu)s)) AS doi_thu
FROM v"""


@router.get("/vung-phuc-vu")
def vung_phuc_vu(
    lng: float = Query(ge=-180, le=180, description="Kinh độ điểm chọn"),
    lat: float = Query(ge=-90, le=90, description="Vĩ độ điểm chọn"),
    phut: int = Query(PHUT_MAC_DINH, ge=1, le=30, description="Thời gian đi xe tối đa (phút)"),
    nganh: str = Query("my_pham", description="Mã ngành (GET /api/nganh) để đếm đối thủ cùng ngành"),
    ma_tinh: str = Query("48", pattern=r"^\d{2}$", description="Mã tỉnh; hiện có: 48 (Đà Nẵng)"),
):
    """Vùng đi xe tới được trong `phut` phút từ điểm chọn, dân số ước tính và đối thủ cùng ngành bên trong.

    Vùng tính trên mạng đường OpenStreetMap với tốc độ trung bình theo loại đường (xem `gia_dinh`),
    không xét đường một chiều và kẹt xe theo giờ. Dân số chia theo tỷ lệ diện tích xã/phường nằm trong vùng.
    """
    config = next((n for n in doc_nganh() if n["ma_nganh"] == nganh), None)
    if config is None:
        raise HTTPException(422, f"Không có ngành {nganh!r}")
    with get_conn() as conn:
        if not tinh_ton_tai(conn, ma_tinh):
            raise HTTPException(404, f"Không có tỉnh mã {ma_tinh}")

    mang = mang_duong()
    _, cach = mang.diem_gan_nhat(lng, lat)
    if cach > CACH_DUONG_TOI_DA_M:
        raise HTTPException(
            422, f"Điểm chọn cách đường gần nhất khoảng {cach / 1000:.1f} km; hãy chọn điểm gần đường hơn"
        )
    kq = mang.vung_toi_duoc(lng, lat, phut * 60)
    x, y = gop_luoi(kq.lng, kq.lat, o_luoi_m(phut), mang.lat0)

    with get_conn() as conn:
        r = conn.execute(SQL, {
            "x": x.tolist(), "y": y.tolist(), "r": BAN_KINH_M, "ma_tinh": ma_tinh,
            "doi_thu": config["loai_doi_thu"],
        }).fetchone()
    if r is None or r["vung"] is None:
        raise HTTPException(422, "Không dựng được vùng phục vụ quanh điểm này")

    xa = [
        {**x_, "dan_so_uoc_tinh": round(x_["dan_so"] * x_["ty_le"]) if x_["dan_so"] is not None else None}
        for x_ in r["xa"]
    ]
    co_dan = [x_["dan_so_uoc_tinh"] for x_ in xa if x_["dan_so_uoc_tinh"] is not None]
    doi_thu = r["doi_thu"]
    theo_loai = {loai: r["poi"].get(loai, 0) for loai in dict.fromkeys(config["loai_doi_thu"])}
    ket_qua = {
        "phut": phut,
        "nganh": nganh,
        "ten_nganh": config["ten"],
        "diem_chon": [lng, lat],
        "diem_xuat_phat": list(kq.diem_xuat_phat),
        "cach_duong_m": round(cach),
        "dien_tich_km2": round(r["dien_tich_km2"], 2),
        "dan_so_uoc_tinh": sum(co_dan) if co_dan else None,
        "xa_phuong": [{**x_, "ty_le": round(x_["ty_le"], 4)} for x_ in xa],
        "doi_thu": {"so_luong": len(doi_thu["features"]), "theo_loai": theo_loai},
        "poi_theo_loai": r["poi"],
        "gia_dinh": {
            "toc_do_kmh": TOC_DO_KMH,
            "ban_kinh_tiep_can_m": BAN_KINH_M,
            "ghi_chu": "Tốc độ trung bình theo loại đường OpenStreetMap, không xét đường một chiều, "
            "đèn tín hiệu và giờ cao điểm. Dân số ước tính theo tỷ lệ diện tích xã/phường nằm trong vùng.",
        },
        "vung": json.loads(r["vung"]),
        "diem_doi_thu": doi_thu,
    }
    return Response(
        content=json.dumps(ket_qua, ensure_ascii=False, separators=(",", ":")), media_type="application/json"
    )
