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
