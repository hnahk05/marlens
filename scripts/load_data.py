"""Nạp ranh giới GeoJSON và số liệu dân số/diện tích vào PostgreSQL + PostGIS."""

import json
import os
import sys
from pathlib import Path

import pandas as pd
import psycopg

DATA_DIR = Path("data/processed")
DEFAULT_DB_URL = "postgresql://marlens:marlens@localhost:5432/marlens"


def get_database_url() -> str:
    """Lấy DATABASE_URL từ biến môi trường, backend/.env hoặc giá trị mặc định."""
    if url := os.getenv("DATABASE_URL"):
        return url
    env_file = Path("backend/.env")
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line.startswith("DATABASE_URL="):
                return line.split("=", 1)[1].strip().strip('"').strip("'")
    return DEFAULT_DB_URL


def to_none(val):
    """Chuyển NaN của pandas thành None để lưu NULL vào CSDL."""
    return None if pd.isna(val) else val


def load_provinces(cur: psycopg.Cursor) -> None:
    """Nạp hình học 34 tỉnh từ GeoJSON và cập nhật diện tích, dân số từ CSV."""
    with open(DATA_DIR / "provinces.geojson", encoding="utf-8") as f:
        features = json.load(f)["features"]

    sql_geo = """
        INSERT INTO tinh (ma_tinh, ten, loai, geom)
        VALUES (%s, %s, %s, ST_SetSRID(ST_Multi(ST_GeomFromGeoJSON(%s)), 4326))
        ON CONFLICT (ma_tinh) DO UPDATE SET
            ten = EXCLUDED.ten,
            loai = EXCLUDED.loai,
            geom = EXCLUDED.geom
    """
    for feat in features:
        p = feat["properties"]
        cur.execute(
            sql_geo,
            (str(p["ma_tinh"]).zfill(2), p["ten"], p["loai"], json.dumps(feat["geometry"])),
        )

    df = pd.read_csv(
        DATA_DIR / "population_tinh.csv",
        dtype={"ma_tinh": str, "ky": str},
        encoding="utf-8-sig",
    )
    sql_stat = """
        UPDATE tinh
        SET dien_tich_km2 = %s, dan_so = %s, nguon = %s, ky = %s
        WHERE ma_tinh = %s
    """
    for _, row in df.iterrows():
        cur.execute(
            sql_stat,
            (
                to_none(row["dien_tich_km2"]),
                int(row["dan_so"]) if not pd.isna(row["dan_so"]) else None,
                to_none(row["nguon"]),
                to_none(row["ky"]),
                str(row["ma_tinh"]).zfill(2),
            ),
        )


def load_hanoi_wards(cur: psycopg.Cursor) -> None:
    """Nạp hình học 126 xã/phường Hà Nội từ GeoJSON và cập nhật diện tích, dân số từ CSV."""
    with open(DATA_DIR / "wards_hanoi.geojson", encoding="utf-8") as f:
        features = json.load(f)["features"]

    sql_geo = """
        INSERT INTO xa_phuong (ma_xa, ten, loai, ma_tinh, geom)
        VALUES (%s, %s, %s, %s, ST_SetSRID(ST_Multi(ST_GeomFromGeoJSON(%s)), 4326))
        ON CONFLICT (ma_xa) DO UPDATE SET
            ten = EXCLUDED.ten,
            loai = EXCLUDED.loai,
            ma_tinh = EXCLUDED.ma_tinh,
            geom = EXCLUDED.geom
    """
    for feat in features:
        p = feat["properties"]
        cur.execute(
            sql_geo,
            (
                str(p["ma_xa"]).zfill(5),
                p["ten"],
                p["loai"],
                str(p["ma_tinh"]).zfill(2),
                json.dumps(feat["geometry"]),
            ),
        )

    df = pd.read_csv(
        DATA_DIR / "population_hanoi.csv",
        dtype={"ma_xa": str, "ky": str},
        encoding="utf-8-sig",
    )
    sql_stat = """
        UPDATE xa_phuong
        SET dien_tich_km2 = %s, dan_so = %s, nguon = %s, ky = %s
        WHERE ma_xa = %s
    """
    for _, row in df.iterrows():
        cur.execute(
            sql_stat,
            (
                to_none(row["dien_tich_km2"]),
                int(row["dan_so"]) if not pd.isna(row["dan_so"]) else None,
                to_none(row["nguon"]),
                to_none(row["ky"]),
                str(row["ma_xa"]).zfill(5),
            ),
        )


def load_pois(cur: psycopg.Cursor) -> tuple[int, int]:
    """Nạp POI Hà Nội từ pois.geojson vào bảng poi và gán ma_xa bằng ST_Within."""
    with open(DATA_DIR / "pois.geojson", encoding="utf-8") as f:
        features = json.load(f)["features"]

    cur.execute("TRUNCATE TABLE poi RESTART IDENTITY")
    sql_poi = """
        INSERT INTO poi (id, ten, loai, geom)
        VALUES (%s, %s, %s, ST_SetSRID(ST_GeomFromGeoJSON(%s), 4326))
    """
    for feat in features:
        p = feat["properties"]
        cur.execute(
            sql_poi,
            (p["id"], p["ten"], p["loai"], json.dumps(feat["geometry"])),
        )

    cur.execute(
        """
        UPDATE poi p
        SET ma_xa = x.ma_xa
        FROM xa_phuong x
        WHERE ST_Within(p.geom, x.geom)
        """
    )
    cur.execute("SELECT COUNT(*) FROM poi")
    total_poi = cur.fetchone()[0]
    cur.execute("SELECT COUNT(*) FROM poi WHERE ma_xa IS NOT NULL")
    matched_poi = cur.fetchone()[0]
    return total_poi, matched_poi


def load_sources(cur: psycopg.Cursor) -> None:
    """Điền bảng nguon_du_lieu cho mọi lớp dữ liệu của MarLens."""
    cur.execute("TRUNCATE TABLE nguon_du_lieu")
    rows = [
        (
            "Ranh giới 34 tỉnh/thành phố",
            "Vietnamese Provinces Database v5.2.0 (sapnhap.bando.com.vn, Bộ NN&MT)",
            "2025",
            "Địa giới 2 cấp theo QĐ 19/2025/QĐ-TTg; CRS EPSG:4326; gồm Hoàng Sa, Trường Sa.",
        ),
        (
            "Ranh giới 126 xã/phường Hà Nội",
            "Vietnamese Provinces Database v5.2.0 (sapnhap.bando.com.vn, Bộ NN&MT)",
            "2025",
            "Thí điểm cấp xã tại Hà Nội (ma_tinh = 01); CRS EPSG:4326.",
        ),
        (
            "Dân số và diện tích (34 tỉnh)",
            "Nghị quyết 202/2025/QH15",
            "2025",
            "Tổng hợp 34 tỉnh/TP ~113,6 triệu người (bao gồm dân số quản lý hành chính/tạm trú tại địa phương).",
        ),
        (
            "Dân số và diện tích (126 xã/phường Hà Nội)",
            "Nghị quyết 1656/NQ-UBTVQH15",
            "2025",
            "Khớp 126/126 đơn vị và tổng dân số 8.807.523 người của TP Hà Nội.",
        ),
        (
            "Điểm bán lẻ, bưu cục và đối thủ (POI Hà Nội)",
            "OpenStreetMap (Overpass Turbo)",
            "12/2026",
            "6.998 điểm (Point, 10 mã loại); độ phủ OSM không đều ở ngoại thành (my_pham 21/126 xã, nha_cua 28/126 xã).",
        ),
    ]
    cur.executemany(
        "INSERT INTO nguon_du_lieu (lop, nguon, ky, ghi_chu) VALUES (%s, %s, %s, %s)",
        rows,
    )


def main() -> None:
    # Console Windows mặc định (cp1252) không in được tiếng Việt: ép UTF-8 cho dòng tổng kết.
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    db_url = get_database_url()
    with psycopg.connect(db_url) as conn:
        with conn.cursor() as cur:
            load_provinces(cur)
            load_hanoi_wards(cur)
            total_poi, matched_poi = load_pois(cur)
            load_sources(cur)
            cur.execute("SELECT COUNT(*) FROM tinh")
            n_tinh = cur.fetchone()[0]
            cur.execute("SELECT COUNT(*) FROM xa_phuong WHERE ma_tinh = '01'")
            n_xa = cur.fetchone()[0]
        conn.commit()
    print(
        f"Đã nạp xong: tinh = {n_tinh} dòng, xa_phuong (Hà Nội) = {n_xa} dòng, "
        f"poi = {total_poi} điểm (gán ma_xa = {matched_poi} điểm)."
    )


if __name__ == "__main__":
    main()

