import os

import psycopg
import pytest
from fastapi.testclient import TestClient

# Mặc định trỏ vào PostGIS của docker-compose; đặt DATABASE_URL để dùng CSDL khác.
os.environ.setdefault(
    "DATABASE_URL", "postgresql://marlens:marlens@localhost:5432/marlens"
)

from app.main import app


@pytest.fixture(scope="session")
def client():
    return TestClient(app)


@pytest.fixture(scope="session")
def db_client(client):
    """Client cho các test cần CSDL đã nạp dữ liệu (python scripts/load_data.py)."""
    try:
        with psycopg.connect(os.environ["DATABASE_URL"], connect_timeout=3) as conn:
            n = conn.execute("SELECT count(*) FROM tinh").fetchone()[0]
    except psycopg.Error as e:
        pytest.skip(f"Không kết nối được CSDL: {e}")
    if n == 0:
        pytest.skip("CSDL chưa có dữ liệu, chạy python scripts/load_data.py trước")
    return client


@pytest.fixture(scope="session")
def poi_client(db_client):
    """Client cho test cần POI Đà Nẵng, nguồn dữ liệu và 2 VIEW (backend/sql/views.sql)."""
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        n_poi = conn.execute("SELECT count(*) FROM poi").fetchone()[0]
        co_view = conn.execute(
            "SELECT to_regclass('poi_dem') IS NOT NULL AND to_regclass('chi_tieu_xa') IS NOT NULL"
        ).fetchone()[0]
        n_nguon = conn.execute("SELECT count(*) FROM nguon_du_lieu").fetchone()[0]
    if n_poi == 0 or n_nguon == 0:
        pytest.skip("Chưa nạp POI/nguồn dữ liệu, chạy python scripts/load_data.py")
    if not co_view:
        pytest.skip("Chưa có VIEW, chạy backend/sql/views.sql")
    return db_client
