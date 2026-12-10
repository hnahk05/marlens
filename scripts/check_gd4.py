"""Kiểm tra độ phủ POI 6 ngành và tính bưu cục gần nhất cho 126 xã/phường Hà Nội (GĐ4)."""

import csv
import math
from pathlib import Path

import geopandas as gpd
import pandas as pd

DATA_DIR = Path("data/processed")

NGANH_LOAI = {
    "my_pham": ["my_pham"],
    "nha_cua": ["nha_cua"],
    "thoi_trang": ["thoi_trang"],
    "bach_hoa": ["tien_loi", "sieu_thi"],
    "dien_tu": ["dien_tu"],
    "an_uong": ["an_uong"],
}


def haversine_km(lng1: float, lat1: float, lng2: float, lat2: float) -> float:
    """Tính khoảng cách đường chim bay (km) theo công thức Haversine."""
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def main() -> None:
    wards = gpd.read_file(DATA_DIR / "wards_hanoi.geojson")
    pois = gpd.read_file(DATA_DIR / "pois.geojson")

    # 1. Gán ma_xa cho POI bằng within (tương đương ST_Within trong PostGIS)
    joined = gpd.sjoin(pois, wards[["ma_xa", "geometry"]], how="left", predicate="within")
    # Nếu điểm nằm đúng trên ranh giới hai xã, giữ bản ghi đầu tiên để tránh đếm trùng
    joined = joined.drop_duplicates(subset=["id"])

    n_total = len(joined)
    n_inside = int(joined["ma_xa"].notna().sum())
    n_outside = n_total - n_inside
    print(f"Tổng POI: {n_total} | Trong ranh giới 126 xã HN: {n_inside} | Ngoài ranh giới: {n_outside}")

    # 2. Kiểm tra độ phủ 6 ngành trên 126 xã/phường
    print("\nĐộ phủ đối thủ 6 ngành trên 126 xã/phường Hà Nội:")
    for nganh, loai_list in NGANH_LOAI.items():
        sub = joined[(joined["loai"].isin(loai_list)) & (joined["ma_xa"].notna())]
        counts_by_ward = sub.groupby("ma_xa").size()
        n_wards_with_poi = len(counts_by_ward)
        n_wards_zero = len(wards) - n_wards_with_poi
        print(
            f"  - {nganh}: {len(sub)} điểm trong HN | "
            f"{n_wards_with_poi}/126 xã có điểm | {n_wards_zero} xã có 0 điểm"
        )

    # 3. Tính bưu cục gần nhất cho từng xã/phường (dùng representative_point tương đương ST_PointOnSurface)
    post_offices = pois[pois["loai"] == "buu_cuc"].copy()
    bc_list = [
        (row["ten"] or "Bưu cục (chưa có tên trên OSM)", row.geometry.x, row.geometry.y)
        for _, row in post_offices.iterrows()
    ]

    out_rows = []
    for _, w in wards.sort_values("ma_xa").iterrows():
        pt = w.geometry.representative_point()
        tam_lng, tam_lat = round(pt.x, 6), round(pt.y, 6)
        best = min(
            bc_list,
            key=lambda b: haversine_km(tam_lng, tam_lat, b[1], b[2]),
        )
        dist_km = round(haversine_km(tam_lng, tam_lat, best[1], best[2]), 3)
        out_rows.append(
            {
                "ma_xa": str(w["ma_xa"]).zfill(5),
                "ten_xa": w["ten"],
                "tam_lng": tam_lng,
                "tam_lat": tam_lat,
                "bc_ten": best[0],
                "bc_lng": round(best[1], 6),
                "bc_lat": round(best[2], 6),
                "khoang_cach_km": dist_km,
            }
        )

    out_csv = DATA_DIR / "nearest_post_office.csv"
    with open(out_csv, "w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(
            f,
            fieldnames=[
                "ma_xa",
                "ten_xa",
                "tam_lng",
                "tam_lat",
                "bc_ten",
                "bc_lng",
                "bc_lat",
                "khoang_cach_km",
            ],
        )
        writer.writeheader()
        writer.writerows(out_rows)

    df = pd.DataFrame(out_rows)
    print(f"\nĐã xuất {len(df)} dòng -> {out_csv}")
    print(
        f"Khoảng cách tới bưu cục gần nhất: min={df['khoang_cach_km'].min()} km, "
        f"median={df['khoang_cach_km'].median():.3f} km, max={df['khoang_cach_km'].max()} km"
    )


if __name__ == "__main__":
    main()
