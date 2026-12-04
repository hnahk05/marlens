"""Đọc danh mục ngành từ nganh.json — dùng chung cho router và mpi.py."""

import json
from functools import lru_cache
from pathlib import Path

_PATH = Path(__file__).with_name("nganh.json")


@lru_cache(maxsize=1)
def danh_muc() -> list[dict]:
    return json.loads(_PATH.read_text(encoding="utf-8"))
