"""Nạp dữ liệu đã xử lý (data/processed) vào PostgreSQL + PostGIS. CSDL phải có sẵn bảng của backend/sql/schema.sql."""

import gzip
import json
import os
import sys
from pathlib import Path

import pandas as pd
import psycopg

DATA_DIR = Path("data/processed")
MA_TINH = "48"  # TP Đà Nẵng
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


def load_wards(cur: psycopg.Cursor) -> None:
    """Nạp 94 xã/phường/đặc khu Đà Nẵng; xóa dữ liệu cấp xã của tỉnh khác (bản Hà Nội cũ)."""
    cur.execute("DELETE FROM xa_phuong WHERE ma_tinh <> %s", (MA_TINH,))
    with open(DATA_DIR / "wards_danang.geojson", encoding="utf-8") as f:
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
        DATA_DIR / "population_danang.csv",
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


def load_city_outline(cur: psycopg.Cursor) -> None:
    """Viền thành phố dựng từ chính 94 xã/phường, để khớp khít với lớp xã (file 34 tỉnh đã đơn giản hóa)."""
    cur.execute(
        """
        UPDATE tinh SET geom = v.geom
        FROM (
          -- chỉ giữ vòng ngoài: khe hở nhỏ giữa các xã không thành lỗ trong thành phố
          SELECT ST_Multi(ST_Union(ST_MakePolygon(ST_ExteriorRing(d.geom)))) AS geom
          FROM (SELECT (ST_Dump(ST_Union(ST_MakeValid(geom)))).geom FROM xa_phuong WHERE ma_tinh = %(m)s) d
        ) v
        WHERE ma_tinh = %(m)s
        """,
        {"m": MA_TINH},
    )


def load_points(cur: psycopg.Cursor, table: str, file: str, cols: list[str]) -> tuple[int, int]:
    """Nạp lớp điểm GeoJSON vào `table`, gán ma_xa theo ranh giới. Trả (số điểm, số điểm có ma_xa)."""
    with open(DATA_DIR / file, encoding="utf-8") as f:
        features = json.load(f)["features"]
    cur.execute(f"TRUNCATE TABLE {table}")
    with cur.copy(f"COPY {table} ({', '.join(cols)}, geom) FROM STDIN") as copy:
        for feat in features:
            lng, lat = feat["geometry"]["coordinates"]
            # .get: cột tùy chọn (như sao) không có ở mọi điểm thì để NULL
            copy.write_row([feat["properties"].get(c) for c in cols] + [f"SRID=4326;POINT({lng} {lat})"])
    cur.execute(
        f"UPDATE {table} p SET ma_xa = x.ma_xa FROM xa_phuong x WHERE ST_Intersects(p.geom, x.geom)"
    )
    cur.execute(f"SELECT count(*), count(ma_xa) FROM {table}")
    return cur.fetchone()


def load_roads(cur: psycopg.Cursor) -> int:
    """Nạp mạng đường và tính sẵn số km đường trong từng xã/phường."""
    with gzip.open(DATA_DIR / "roads_danang.geojson.gz", "rt", encoding="utf-8") as f:
        features = json.load(f)["features"]
    cur.execute("TRUNCATE TABLE duong, duong_xa")
    with cur.copy("COPY duong (id, ten, loai, nhom, geom) FROM STDIN") as copy:
        for feat in features:
            p = feat["properties"]
            line = ",".join(f"{x} {y}" for x, y in feat["geometry"]["coordinates"])
            copy.write_row([p["id"], p["ten"], p["loai"], p["nhom"], f"SRID=4326;LINESTRING({line})"])
    cur.execute("ANALYZE duong")
    cur.execute(
        """
        INSERT INTO duong_xa (ma_xa, nhom, km)
        SELECT x.ma_xa, d.nhom, SUM(ST_Length(
                 (CASE WHEN ST_Covers(x.geom, d.geom) THEN d.geom
                       ELSE ST_Intersection(d.geom, x.geom) END)::geography)) / 1000
        FROM (SELECT ma_xa, ST_Subdivide(ST_MakeValid(geom), 128) AS geom FROM xa_phuong) x
        JOIN duong d ON ST_Intersects(d.geom, x.geom)
        GROUP BY x.ma_xa, d.nhom
        """
    )
    return len(features)


NGUON_XA = "Cổng sắp xếp ĐVHC sapnhap.bando.com.vn (Bộ NN&MT)"
# Số doanh nghiệp đang hoạt động của TP Đà Nẵng (sau hợp nhất), dùng để nói độ phủ của lớp công ty
DN_DANG_HOAT_DONG = 61_000
NGUON_DN = "Sở Tài chính Đà Nẵng, báo Tuổi Trẻ 17/4/2026"


def phan_tram_dn(cur: psycopg.Cursor) -> str:
    cur.execute("SELECT count(*) FROM cong_ty")
    return f"{100 * cur.fetchone()[0] / DN_DANG_HOAT_DONG:.1f}".replace(".", ",")


def load_sources(cur: psycopg.Cursor) -> None:
    """Điền bảng nguon_du_lieu cho mọi lớp. Số liệu trong ghi chú đếm trực tiếp từ CSDL."""
    def dem(sql: str) -> str:
        cur.execute(sql)
        return f"{cur.fetchone()[0]:,}".replace(",", ".")

    cur.execute("SELECT ky FROM xa_phuong WHERE ma_tinh = %s LIMIT 1", (MA_TINH,))
    ky_xa = cur.fetchone()[0]
    tong = dem("SELECT sum(dan_so) FROM xa_phuong")
    ghi_chu_xa = pd.read_csv(DATA_DIR / "population_danang.csv", encoding="utf-8-sig")["ghi_chu"].fillna("")
    so_xa_sua = int(ghi_chu_xa.str.contains("số 0").sum())
    so_khac = dem("SELECT count(*) FROM cong_ty WHERE nhom = 'khac'")
    so_dn = f"{DN_DANG_HOAT_DONG:,}".replace(",", ".")
    cur.execute("SELECT nguon FROM cong_ty WHERE nguon LIKE 'Overture%' LIMIT 1")
    ban = cur.fetchone()[0].split(" (")[0]
    rows = [
        (
            "Địa giới tỉnh/thành phố",
            "Vietnamese Provinces Database (sapnhap.bando.com.vn)",
            "2025",
            "Địa giới 2 cấp sau sắp xếp năm 2025. Viền Đà Nẵng dựng từ 94 xã/phường, gồm đặc khu Hoàng Sa.",
        ),
        (
            "Ranh giới 94 xã/phường/đặc khu",
            "Vietnamese Provinces Database (sapnhap.bando.com.vn)",
            "2025",
            "23 phường, 70 xã, 1 đặc khu (Hoàng Sa).",
        ),
        (
            "Dân số và diện tích toàn thành phố",
            "Nghị quyết 202/2025/QH15",
            "2025",
            "3.065.628 người, 11.859,59 km².",
        ),
        (
            "Dân số và diện tích theo xã/phường",
            NGUON_XA,
            ky_xa,
            f"Số liệu đề án sắp xếp cấp xã năm 2025, đăng trên cổng của Bộ Nông nghiệp và Môi trường. "
            f"Cộng 94 đơn vị được {tong} người, cao hơn số của Nghị quyết 202/2025/QH15 khoảng 1,9%. "
            f"{so_xa_sua} xã sửa lỗi mất số 0 cuối trên cổng.",
        ),
        (
            "Đường phố, ngõ/kiệt",
            "OpenStreetMap",
            "12/2026",
            f"{dem('SELECT count(*) FROM duong')} đoạn, {dem('SELECT round(sum(km)::numeric) FROM duong_xa')} km. "
            "Ngõ, kiệt chưa ai vẽ trên OpenStreetMap thì không có.",
        ),
        (
            "Điểm tiện ích, bán lẻ, bưu cục và đối thủ (POI)",
            "OpenStreetMap",
            "12/2026",
            f"{dem('SELECT count(*) FROM poi')} điểm, {dem('SELECT count(DISTINCT loai) FROM poi')} loại. "
            "Dày ở nội thành, thưa ở miền núi.",
        ),
        (
            "Công ty",
            f"OpenStreetMap; {ban}",
            "12/2026",
            f"{dem('SELECT count(*) FROM cong_ty')} điểm, trong đó "
            f"{dem('SELECT count(*) FROM cong_ty WHERE tin_cay IS NULL')} từ OpenStreetMap. Nguồn ghi ở từng điểm. "
            f"Chỉ là phần có tọa độ trên bản đồ mở, khoảng {phan_tram_dn(cur)}% trong hơn "
            f"{so_dn} doanh nghiệp đang hoạt động ({NGUON_DN}). "
            f"Nhóm ngành suy từ tên và phân loại của nguồn; {so_khac} "
            "điểm chưa rõ ngành. Không phải danh sách đăng ký kinh doanh.",
        ),
    ]
    cur.execute("TRUNCATE TABLE nguon_du_lieu")
    cur.executemany(
        "INSERT INTO nguon_du_lieu (lop, nguon, ky, ghi_chu) VALUES (%s, %s, %s, %s)",
        rows,
    )


def main() -> None:
    # Console Windows mặc định (cp1252) không in được tiếng Việt: ép UTF-8 cho dòng tổng kết.
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    with psycopg.connect(get_database_url()) as conn, conn.cursor() as cur:
        load_provinces(cur)
        load_wards(cur)
        load_city_outline(cur)
        poi = load_points(cur, "poi", "pois.geojson", ["id", "ten", "loai", "dia_chi", "nguon", "sao"])
        cty = load_points(
            cur, "cong_ty", "companies_danang.geojson",
            ["id", "ten", "nhom", "dia_chi", "nguon", "ma_goc", "tin_cay"],
        )
        n_duong = load_roads(cur)
        load_sources(cur)
        cur.execute("SELECT count(*) FROM xa_phuong")
        n_xa = cur.fetchone()[0]
    print(
        f"Đã nạp xong Đà Nẵng: {n_xa} xã/phường, {n_duong} đoạn đường, "
        f"POI {poi[0]} (gán xã {poi[1]}), công ty {cty[0]} (gán xã {cty[1]})."
    )


if __name__ == "__main__":
    main()
