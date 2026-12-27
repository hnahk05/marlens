"""Sinh backend/sql/seed.sql.gz từ CSDL đang có dữ liệu (GĐ4, TV2 cùng TV1).

seed.sql.gz là bộ dữ liệu demo cố định: 34 tỉnh, 94 xã/phường Đà Nẵng, đường, POI,
công ty và bảng nguồn. Docker tự chạy nó khi tạo volume mới (sau schema.sql, trước views.sql),
nên máy mới không cần chạy scripts/load_data.py.

Khi TV1 cập nhật dữ liệu: nạp bằng scripts/load_data.py rồi chạy lại từ backend/
    python tools/tao_seed.py
và commit backend/sql/seed.sql.gz.

Hình học ghi dạng EWKT 6 chữ số thập phân (~0,1 m), bằng độ chính xác của
data/processed/*.geojson, nên không mất thông tin mà file nhỏ hơn dump hex WKB.
"""

import gzip
import os
import sys
from pathlib import Path

import psycopg

OUT = Path(__file__).resolve().parent.parent / "sql" / "seed.sql.gz"

# Thứ tự theo khóa ngoại: tinh trước xa_phuong.
BANG = {
    "tinh": "ma_tinh, ten, loai, dien_tich_km2, dan_so, ky, nguon",
    "xa_phuong": "ma_xa, ten, loai, ma_tinh, dien_tich_km2, dan_so, ky, nguon",
    "poi": "id, ten, loai, ma_xa, dia_chi, nguon, sao",
    "cong_ty": "id, ten, nhom, dia_chi, nguon, ma_goc, tin_cay, ma_xa",
    "duong": "id, ten, loai, nhom",
    "duong_xa": "ma_xa, nhom, km",
    "nguon_du_lieu": "lop, nguon, ky, ghi_chu",
}
CO_GEOM = {"tinh", "xa_phuong", "poi", "cong_ty", "duong"}
KHOA = {"tinh": "ma_tinh", "xa_phuong": "ma_xa", "poi": "id", "cong_ty": "id", "duong": "id", "duong_xa": "ma_xa, nhom", "nguon_du_lieu": "ctid"}

HEADER = """\
-- Dữ liệu demo cố định của MarLens (GĐ4). FILE SINH TỰ ĐỘNG, không sửa tay:
--   cd backend; python tools/tao_seed.py
-- Docker chạy file này khi tạo volume mới (sau schema.sql). Nạp lại vào CSDL đang có
-- (xóa sạch các bảng rồi nạp, các VIEW vẫn giữ):
--   docker compose exec -T db sh -c "gunzip -c /docker-entrypoint-initdb.d/seed.sql.gz | psql -U marlens -d marlens -v ON_ERROR_STOP=1"
-- Nguồn từng lớp: bảng nguon_du_lieu ở cuối file, chi tiết ở data/sources.md.
SET client_encoding = 'UTF8';
SET client_min_messages = warning;
BEGIN;
TRUNCATE tinh, xa_phuong, poi, cong_ty, duong, duong_xa, nguon_du_lieu RESTART IDENTITY CASCADE;
"""

FOOTER = """\
SELECT setval('poi_id_seq', COALESCE((SELECT max(id) FROM poi), 1));
COMMIT;
ANALYZE tinh;
ANALYZE xa_phuong;
ANALYZE poi;
ANALYZE cong_ty;
ANALYZE duong;
ANALYZE nguon_du_lieu;
"""


def main() -> None:
    url = os.environ.get(
        "DATABASE_URL", "postgresql://marlens:marlens@localhost:5432/marlens"
    )
    with (
        psycopg.connect(url) as conn,
        gzip.open(OUT, "wt", encoding="utf-8", newline="\n") as f,
    ):
        f.write(HEADER)
        for bang, cot in BANG.items():
            chon = f"{cot}, ST_AsEWKT(geom, 6)" if bang in CO_GEOM else cot
            ds_cot = f"{cot}, geom" if bang in CO_GEOM else cot
            n = conn.execute(f"SELECT count(*) FROM {bang}").fetchone()[0]
            f.write(f"\n-- {bang}: {n} dòng\nCOPY {bang} ({ds_cot}) FROM stdin;\n")
            with conn.cursor().copy(
                f"COPY (SELECT {chon} FROM {bang} ORDER BY {KHOA[bang]}) TO STDOUT"
            ) as copy:
                for chunk in copy:
                    f.write(bytes(chunk).decode("utf-8"))
            f.write("\\.\n")
            print(f"{bang}: {n} dòng", file=sys.stderr)
        f.write("\n" + FOOTER)
    print(f"Đã ghi {OUT} ({OUT.stat().st_size / 1e6:.1f} MB)", file=sys.stderr)


if __name__ == "__main__":
    main()
