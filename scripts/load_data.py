"""Nạp ranh giới GeoJSON và số liệu dân số/diện tích vào PostgreSQL + PostGIS."""

import json
import os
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


def main() -> None:
    db_url = get_database_url()
    with psycopg.connect(db_url) as conn:
        with conn.cursor() as cur:
            load_provinces(cur)
            load_hanoi_wards(cur)
            cur.execute("SELECT COUNT(*) FROM tinh")
            n_tinh = cur.fetchone()[0]
            cur.execute("SELECT COUNT(*) FROM xa_phuong WHERE ma_tinh = '01'")
            n_xa = cur.fetchone()[0]
        conn.commit()
    print(f"Đã nạp xong: bảng tinh = {n_tinh} dòng, xa_phuong (Hà Nội) = {n_xa} dòng.")


if __name__ == "__main__":
    main()

