"""Dựng CSDL MarLens trên một PostgreSQL ở trên mạng (Neon, Supabase...) để chạy bản web trên Vercel.

Chạy MỘT lần từ thư mục gốc repo, sau khi tạo CSDL có PostGIS trên mạng:

    backend\\.venv\\Scripts\\python scripts\\nap_csdl_online.py "postgresql://...?sslmode=require"

(hoặc đặt biến môi trường DATABASE_URL rồi chạy không cần tham số). Script làm đúng các bước
docker compose làm khi tạo CSDL trên máy: backend/sql/schema.sql -> seed.sql.gz -> views.sql,
rồi in số dòng từng bảng để đối chiếu. Chạy lại được: seed.sql.gz xóa sạch bảng dữ liệu rồi nạp lại;
bảng tài khoản, phiên, đơn hàng của màn Gói dịch vụ không bị xóa.

Chỉ dùng psycopg (đã có trong backend/requirements.txt), không cần cài psql.
"""

import gzip
import os
import sys
import time
from pathlib import Path

import psycopg

SQL_DIR = Path(__file__).resolve().parent.parent / "backend" / "sql"
BANG = ["tinh", "xa_phuong", "poi", "cong_ty", "duong", "duong_xa", "nguon_du_lieu"]


def chay_file_sql(cur: psycopg.Cursor, path: Path) -> None:
    """Chạy cả file SQL (không có COPY) trong một lần gửi."""
    cur.execute(path.read_text(encoding="utf-8"))


def chay_seed(cur: psycopg.Cursor, path: Path) -> None:
    """Chạy seed.sql.gz: câu lệnh thường gửi nguyên văn, khối COPY ... FROM stdin chuyển qua cur.copy()."""
    cau_lenh: list[str] = []
    with gzip.open(path, "rt", encoding="utf-8", newline="\n") as f:
        dong_iter = iter(f)
        for dong in dong_iter:
            if not cau_lenh and (not dong.strip() or dong.startswith("--")):
                continue
            if not cau_lenh and dong.startswith("COPY ") and dong.rstrip().endswith("FROM stdin;"):
                lenh = dong.rstrip().removesuffix(";")
                bang = lenh.split()[1]
                print(f"  - {bang} ...", flush=True)
                with cur.copy(lenh) as copy:
                    khoi: list[str] = []
                    for du_lieu in dong_iter:
                        if du_lieu.rstrip("\n") == "\\.":
                            break
                        khoi.append(du_lieu)
                        if len(khoi) >= 2000:
                            copy.write("".join(khoi))
                            khoi.clear()
                    if khoi:
                        copy.write("".join(khoi))
                continue
            cau_lenh.append(dong)
            if dong.rstrip().endswith(";"):
                cur.execute("".join(cau_lenh))
                cau_lenh.clear()
    if "".join(cau_lenh).strip():
        cur.execute("".join(cau_lenh))


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")  # in tiếng Việt cả khi chạy trong PowerShell cũ
    url = sys.argv[1] if len(sys.argv) > 1 else os.getenv("DATABASE_URL", "")
    if not url.startswith(("postgresql://", "postgres://")):
        sys.exit(
            "Thiếu chuỗi kết nối. Cách chạy:\n"
            '  backend\\.venv\\Scripts\\python scripts\\nap_csdl_online.py "postgresql://...?sslmode=require"'
        )
    if "localhost" in url or "127.0.0.1" in url:
        print("Lưu ý: đây là CSDL trên máy, không phải CSDL trên mạng.")

    bat_dau = time.time()
    with psycopg.connect(url, connect_timeout=30) as conn, conn.cursor() as cur:
        print("[1/3] Tạo bảng (schema.sql) ...", flush=True)
        chay_file_sql(cur, SQL_DIR / "schema.sql")
        conn.commit()
        print("[2/3] Nạp dữ liệu Đà Nẵng (seed.sql.gz, vài phút tùy mạng) ...", flush=True)
        chay_seed(cur, SQL_DIR / "seed.sql.gz")
        conn.commit()
        print("[3/3] Tạo VIEW và chỉ mục (views.sql) ...", flush=True)
        chay_file_sql(cur, SQL_DIR / "views.sql")
        conn.commit()
        cur.execute("ANALYZE")

        print("\nSố dòng từng bảng:")
        for bang in BANG:
            n = cur.execute(f"SELECT count(*) FROM {bang}").fetchone()[0]
            print(f"  {bang:<15} {n:>7,}".replace(",", "."))
        n_xa = cur.execute("SELECT count(*) FROM xa_phuong WHERE ma_tinh = '48'").fetchone()[0]
    print(f"\nXong sau {time.time() - bat_dau:.0f} giây. Xã/phường Đà Nẵng: {n_xa} (cần 94).")


if __name__ == "__main__":
    main()
