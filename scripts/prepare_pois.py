"""Chuẩn hóa POI Hà Nội từ OpenStreetMap (Overpass Turbo) ra data/processed/pois.geojson."""

import json
from collections import Counter
from pathlib import Path

RAW_PATH = Path("data/raw/hanoi_osm_raw.geojson")
OUT_PATH = Path("data/processed/pois.geojson")

AMENITY_MAP = {
    "marketplace": "cho",
    "post_office": "buu_cuc",
    "restaurant": "an_uong",
    "cafe": "an_uong",
    "fast_food": "an_uong",
}

SHOP_MAP = {
    "supermarket": "sieu_thi",
    "mall": "tttm",
    "convenience": "tien_loi",
    "cosmetics": "my_pham",
    "perfumery": "my_pham",
    "houseware": "nha_cua",
    "furniture": "nha_cua",
    "interior_decoration": "nha_cua",
    "clothes": "thoi_trang",
    "shoes": "thoi_trang",
    "bag": "thoi_trang",
    "mobile_phone": "dien_tu",
    "electronics": "dien_tu",
    "computer": "dien_tu",
}


def map_loai(props: dict) -> str | None:
    """Ánh xạ tag OSM (shop/amenity) sang mã loai chuẩn của MarLens."""
    shop = props.get("shop")
    if shop in SHOP_MAP:
        return SHOP_MAP[shop]
    amenity = props.get("amenity")
    if amenity in AMENITY_MAP:
        return AMENITY_MAP[amenity]
    return None


def to_point_geometry(geom: dict) -> dict:
    """Đảm bảo hình học là Point [lng, lat]; lấy tâm nếu là Polygon/MultiPolygon."""
    gtype = geom.get("type")
    coords = geom.get("coordinates")
    if gtype == "Point":
        return {"type": "Point", "coordinates": [round(coords[0], 6), round(coords[1], 6)]}
    if gtype == "Polygon":
        ring = coords[0]
        lng = sum(pt[0] for pt in ring) / len(ring)
        lat = sum(pt[1] for pt in ring) / len(ring)
        return {"type": "Point", "coordinates": [round(lng, 6), round(lat, 6)]}
    if gtype == "MultiPolygon":
        ring = coords[0][0]
        lng = sum(pt[0] for pt in ring) / len(ring)
        lat = sum(pt[1] for pt in ring) / len(ring)
        return {"type": "Point", "coordinates": [round(lng, 6), round(lat, 6)]}
    raise ValueError(f"Không hỗ trợ loại hình học: {gtype}")


def main() -> None:
    with open(RAW_PATH, encoding="utf-8") as f:
        raw_features = json.load(f)["features"]

    seen_osm_ids = set()
    features = []
    counts = Counter()
    skipped_dup = 0
    skipped_unmapped = 0
    missing_name = 0

    for feat in raw_features:
        props = feat.get("properties") or {}
        osm_id = props.get("@id") or feat.get("id")
        if osm_id in seen_osm_ids:
            skipped_dup += 1
            continue
        loai = map_loai(props)
        if not loai:
            skipped_unmapped += 1
            continue

        seen_osm_ids.add(osm_id)
        ten = props.get("name") or props.get("name:vi") or None
        if ten is None:
            missing_name += 1

        features.append(
            {
                "type": "Feature",
                "geometry": to_point_geometry(feat["geometry"]),
                "properties": {
                    "id": len(features) + 1,
                    "ten": ten,
                    "loai": loai,
                },
            }
        )
        counts[loai] += 1

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "features": features}, f, ensure_ascii=False)

    size_mb = OUT_PATH.stat().st_size / (1024 * 1024)
    print(f"Đã xuất {len(features)} điểm POI -> {OUT_PATH} ({size_mb:.2f} MB)")
    print(f"Bỏ qua trùng lặp: {skipped_dup}, không khớp mã: {skipped_unmapped}, thiếu tên (null): {missing_name}")
    print("Thống kê theo loai:")
    for loai, n in sorted(counts.items()):
        print(f"  - {loai}: {n}")


if __name__ == "__main__":
    main()
