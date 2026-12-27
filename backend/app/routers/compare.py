from fastapi import APIRouter, HTTPException, Query

from app.db import get_conn
from app.mpi.mpi import tinh_mpi_theo_nganh
from app.routers.mpi import doc_nganh
from app.routers.statistics import CAP_THEO_DO_DAI, chi_tieu

router = APIRouter(tags=["So sánh"])

SQL_TINH = """
SELECT t.ma_tinh AS ma, t.ten, t.loai, t.ma_tinh, t.ten AS ten_tinh,
       t.dien_tich_km2, t.dan_so, t.ky, t.nguon,
       round(ST_X(c.tam)::numeric, 6)::float8 AS tam_lng, round(ST_Y(c.tam)::numeric, 6)::float8 AS tam_lat
FROM tinh t CROSS JOIN LATERAL (SELECT ST_PointOnSurface(t.geom) AS tam) c
WHERE t.ma_tinh = ANY(%(ma)s)"""

# Điểm đại diện và bưu cục gần nhất dùng đúng cách tính của VIEW chi_tieu_xa
# (ST_PointOnSurface, khoảng cách geography), để số km khớp với chỉ tiêu MPI.
# Tọa độ hai điểm trả về để giao diện vẽ đường đi bằng WeRouting.
SQL_XA = """
SELECT x.ma_xa AS ma, x.ten, x.loai, x.ma_tinh, t.ten AS ten_tinh,
       x.dien_tich_km2, x.dan_so, x.ky, x.nguon,
       round(ST_X(c.tam)::numeric, 6)::float8 AS tam_lng, round(ST_Y(c.tam)::numeric, 6)::float8 AS tam_lat,
       ct.so_diem_ban, ct.suc_mua, ct.so_diem_tham_quan,
       b.ten AS bc_ten, ST_X(b.geom) AS bc_lng, ST_Y(b.geom) AS bc_lat,
       (ST_Distance(c.tam::geography, b.geom::geography) / 1000)::float8 AS bc_km
FROM xa_phuong x
JOIN tinh t USING (ma_tinh)
CROSS JOIN LATERAL (SELECT ST_PointOnSurface(x.geom) AS tam) c
LEFT JOIN chi_tieu_xa ct ON ct.ma_xa = x.ma_xa
LEFT JOIN LATERAL (
  SELECT p.ten, p.geom FROM poi p
  WHERE p.loai = 'buu_cuc'
  ORDER BY p.geom <-> c.tam
  LIMIT 1
) b ON TRUE
WHERE x.ma_xa = ANY(%(ma)s)"""

# Tổng số đối thủ (các loại POI của ngành) trong từng xã; NULL khi chưa nạp loại đó.
SQL_DOI_THU = """
SELECT ma_xa, SUM(so_luong)::int AS so_doi_thu, COUNT(*) AS so_loai
FROM poi_dem WHERE ma_xa = ANY(%(ma)s) AND loai = ANY(%(loai)s)
GROUP BY ma_xa"""

# Nguồn và kỳ của lớp POI lấy từ bảng nguon_du_lieu (TV1 nạp), không ghi cứng.
SQL_NGUON_POI = "SELECT nguon, ky FROM nguon_du_lieu WHERE lop ILIKE '%%POI%%' LIMIT 1"


def tach_ma(ma: str) -> list[str]:
    """Tách và kiểm tra danh sách mã: 2–3 mã khác nhau, cùng cấp."""
    ds = [m.strip() for m in ma.split(",") if m.strip()]
    if not 2 <= len(ds) <= 3:
        raise HTTPException(422, "Cần 2 hoặc 3 mã khu vực, cách nhau bằng dấu phẩy")
    if len(set(ds)) != len(ds):
        raise HTTPException(422, "Các mã khu vực không được trùng nhau")
    cap = {CAP_THEO_DO_DAI.get(len(m)) if m.isdigit() else None for m in ds}
    if None in cap:
        raise HTTPException(
            422, "Mã khu vực là mã tỉnh 2 chữ số hoặc mã xã/phường 5 chữ số"
        )
    if len(cap) > 1:
        raise HTTPException(
            422,
            "Chỉ so sánh các khu vực cùng cấp (cùng là tỉnh hoặc cùng là xã/phường)",
        )
    return ds


@router.get("/compare")
def compare(
    ma: str = Query(
        description="2–3 mã cùng cấp, cách nhau bằng dấu phẩy, ví dụ 00004,00008,00025",
        examples=["00004,00008"],
    ),
    nganh: str | None = Query(
        None,
        description="Mã ngành (GET /api/nganh). Có thì kèm số đối thủ và MPI/hạng của từng xã/phường.",
    ),
):
    """So sánh chỉ tiêu (và MPI nếu chọn ngành) của 2–3 tỉnh hoặc 2–3 xã/phường.

    MPI và hạng lấy từ bảng xếp hạng toàn tỉnh theo trọng số mặc định của ngành,
    nên khớp với màn hình Phân tích. Cấp tỉnh chưa có MPI nên `mpi` là null.
    """
    ds = tach_ma(ma)
    cap = CAP_THEO_DO_DAI[len(ds[0])]

    config = None
    if nganh is not None:
        config = next((n for n in doc_nganh() if n["ma_nganh"] == nganh), None)
        if config is None:
            raise HTTPException(422, f"Không có ngành {nganh!r}")

    with get_conn() as conn:
        rows = conn.execute(SQL_XA if cap == "xa" else SQL_TINH, {"ma": ds}).fetchall()
        nguon_poi = conn.execute(SQL_NGUON_POI).fetchone() or {
            "nguon": None,
            "ky": None,
        }
        doi_thu = {}
        if cap == "xa" and config:
            doi_thu = {
                r["ma_xa"]: r
                for r in conn.execute(
                    SQL_DOI_THU, {"ma": ds, "loai": config["loai_doi_thu"]}
                ).fetchall()
            }

    theo_ma = {r["ma"].strip(): r for r in rows}
    thieu = [m for m in ds if m not in theo_ma]
    if thieu:
        raise HTTPException(404, f"Không có đơn vị hành chính mã {', '.join(thieu)}")

    # Một lần tính MPI cho mỗi tỉnh có mặt trong danh sách.
    xep_hang, tong_so, trong_so = {}, {}, None
    if cap == "xa" and config:
        for ma_tinh in dict.fromkeys(theo_ma[m]["ma_tinh"] for m in ds):
            kq = tinh_mpi_theo_nganh(ma_tinh, nganh)
            trong_so = kq["trong_so_da_chuan_hoa"]
            tong_so[ma_tinh] = len(kq["xep_hang"])
            xep_hang.update({r["ma"]: r for r in kq["xep_hang"]})

    khu_vuc = []
    for m in ds:
        r = theo_ma[m]
        dan_so, dien_tich = r["dan_so"], r["dien_tich_km2"]
        mat_do = (
            round(dan_so / dien_tich, 1) if dan_so is not None and dien_tich else None
        )
        ky, nguon = r["ky"], r["nguon"]
        cac_chi_tieu = [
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
        ]
        muc = {
            "ma": m,
            "cap": cap,
            "ten": r["ten"],
            "loai": r["loai"],
            "ma_tinh": r["ma_tinh"],
            "ten_tinh": r["ten_tinh"],
            "tam": [r["tam_lng"], r["tam_lat"]] if r["tam_lng"] is not None else None,
            "chi_tieu": cac_chi_tieu,
            "buu_cuc_gan_nhat": None,
            "mpi": None,
            "hang": None,
            "tong_so_xa": None,
            "thanh_phan": None,
            "thieu_du_lieu": None,
        }
        if cap == "xa":
            poi = (nguon_poi["ky"], nguon_poi["nguon"])
            km = round(r["bc_km"], 2) if r["bc_km"] is not None else None
            cac_chi_tieu += [
                chi_tieu(
                    "so_diem_ban", "Số điểm bán lẻ", r["so_diem_ban"], "điểm", *poi
                ),
                chi_tieu(
                    "khoang_cach_buu_cuc",
                    "Khoảng cách tới bưu cục gần nhất",
                    km,
                    "km",
                    *poi,
                ),
                chi_tieu(
                    "suc_mua",
                    "Sức mua ước lượng (ngân hàng, khách sạn 4–5 sao, TTTM)",
                    r["suc_mua"],
                    "điểm",
                    *poi,
                ),
                chi_tieu(
                    "so_diem_tham_quan", "Số điểm tham quan", r["so_diem_tham_quan"], "điểm", *poi
                ),
            ]
            if r["bc_lng"] is not None:
                muc["buu_cuc_gan_nhat"] = {
                    "ten": r["bc_ten"],
                    "toa_do": [r["bc_lng"], r["bc_lat"]],
                    "khoang_cach_km": km,
                }
            if config:
                dt = doi_thu.get(m)
                # Đủ mọi loại đối thủ của ngành mới có tổng; thiếu loại nào thì null.
                so_doi_thu = (
                    dt["so_doi_thu"]
                    if dt and dt["so_loai"] == len(set(config["loai_doi_thu"]))
                    else None
                )
                cac_chi_tieu.append(
                    chi_tieu(
                        "so_doi_thu", "Số đối thủ cùng ngành", so_doi_thu, "điểm", *poi
                    )
                )
                x = xep_hang.get(m, {})
                muc.update(
                    mpi=x.get("mpi"),
                    hang=x.get("hang"),
                    tong_so_xa=tong_so.get(r["ma_tinh"]),
                    thanh_phan=x.get("thanh_phan"),
                    thieu_du_lieu=x.get("thieu_du_lieu"),
                )
        khu_vuc.append(muc)

    return {"nganh": nganh, "trong_so_da_chuan_hoa": trong_so, "khu_vuc": khu_vuc}
