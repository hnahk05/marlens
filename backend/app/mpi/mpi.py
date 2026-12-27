"""Chuẩn hóa chỉ tiêu và xếp hạng MPI, độc lập với CSDL và API."""

import json
from decimal import Decimal
from math import fsum, isfinite
from numbers import Real
from pathlib import Path

import pandas as pd

from . import indicators

CHIEU = {
    "dan_so": 1,
    "mat_do": 1,
    "so_diem_ban": 1,
    "khoang_cach_buu_cuc": -1,
    "so_doi_thu": -1,
    # GĐ6: sức mua ước lượng (ngân hàng/ATM, khách sạn 4–5 sao, TTTM) và điểm tham quan
    "suc_mua": 1,
    "so_diem_tham_quan": 1,
}


def chuan_hoa_min_max(s: pd.Series) -> pd.Series:
    """Chuẩn hóa giá trị hữu hạn về [0, 1]; giữ nguyên trạng thái thiếu."""
    values = pd.to_numeric(s).astype("float64").replace([float("inf"), -float("inf")], float("nan"))
    lo, hi = float(values.min()), float(values.max())
    if pd.isna(lo) or hi == lo:
        return values * 0 + 0.5
    if not isfinite(hi - lo):
        scale = max(abs(lo), abs(hi))
        return (values / scale - lo / scale) / (hi / scale - lo / scale)
    return (values - lo) / (hi - lo)


def _chuan_hoa_trong_so(trong_so: dict) -> dict:
    active = {}
    for key, value in trong_so.items():
        if pd.api.types.is_bool(value) or not isinstance(value, (Real, Decimal)):
            raise ValueError(f"Trọng số {key} phải là số hữu hạn không âm")
        try:
            weight = float(value)
        except OverflowError as exc:
            raise ValueError(f"Trọng số {key} phải là số hữu hạn không âm") from exc
        if not isfinite(weight) or weight < 0:
            raise ValueError(f"Trọng số {key} phải là số hữu hạn không âm")
        if weight > 0:
            active[key] = weight
    if not active:
        raise ValueError("Cần ít nhất một trọng số dương")

    # Chia theo trọng số lớn nhất trước để tổng không tràn khi nhận số rất lớn.
    max_weight = max(active.values())
    scaled = {key: weight / max_weight for key, weight in active.items()}
    total = fsum(scaled.values())
    return {key: weight / total for key, weight in scaled.items()}


def tinh_mpi(df: pd.DataFrame, trong_so: dict, chieu: dict) -> pd.DataFrame:
    """Chuẩn hóa trọng số, tính điểm thành phần và xếp hạng MPI."""
    return _xep_hang(df, _chuan_hoa_trong_so(trong_so), chieu)


def _xep_hang(df: pd.DataFrame, weights: dict, chieu: dict) -> pd.DataFrame:
    out = df.copy()
    components = {}
    for key in weights:
        direction = chieu.get(key)
        if pd.api.types.is_bool(direction) or not isinstance(direction, Real) or direction not in (-1, 1):
            raise ValueError(f"Chiều của chỉ tiêu {key} phải là 1 hoặc -1")
        values = df[key] if key in df else pd.Series(float("nan"), index=df.index)
        normalized = chuan_hoa_min_max(values)
        components[key] = normalized if direction == 1 else 1 - normalized
        out[f"tp_{key}"] = components[key]

    parts = pd.DataFrame(components, index=df.index)
    out["thieu_du_lieu"] = [
        [key for key, missing in zip(weights, row) if missing]
        for row in parts.isna().itertuples(index=False, name=None)
    ]
    out["mpi"] = (100 * parts.mul(weights).sum(axis=1, min_count=len(weights))).clip(0, 100)
    out["hang"] = out["mpi"].rank(ascending=False, method="min").astype("Int64")
    return out.sort_values("mpi", ascending=False, kind="stable", na_position="last")


def tinh_mpi_theo_nganh(ma_tinh: str, nganh: str, trong_so: dict | None = None) -> dict:
    """Trả trọng số đã chuẩn hóa và bảng xếp hạng JSON; router ghép GeoJSON."""
    catalog = json.loads(Path(__file__).with_name("nganh.json").read_text(encoding="utf-8"))
    config = next((item for item in catalog if item["ma_nganh"] == nganh), None)
    if config is None:
        raise ValueError(f"Không có ngành {nganh!r}")

    raw = config["trong_so_mac_dinh"] if trong_so is None else trong_so
    if not isinstance(raw, dict) or raw.keys() - CHIEU.keys():
        raise ValueError("Trọng số phải là bảng mã chỉ tiêu MPI hợp lệ")
    weights = _chuan_hoa_trong_so({key: raw[key] for key in CHIEU if key in raw})
    df = indicators.lay_chi_tieu_xa(ma_tinh, loai_doi_thu=config["loai_doi_thu"], chi_tieu=set(weights))
    ranked = _xep_hang(df, weights, CHIEU)

    def number(value, convert):
        return None if pd.isna(value) else convert(value)

    rows = []
    for row in ranked.to_dict("records"):
        rows.append({
            "ma": row["ma_xa"],
            "ten": row["ten"],
            "mpi": number(row["mpi"], float),
            "hang": number(row["hang"], int),
            "thanh_phan": {key: number(row[f"tp_{key}"], float) for key in weights},
            # Số liệu gốc (chưa chuẩn hóa) của các chỉ tiêu có trọng số, cho biểu đồ phân tích
            "gia_tri": {key: number(row[key], float) for key in weights if key in row},
            "thieu_du_lieu": row["thieu_du_lieu"],
        })
    return {"trong_so_da_chuan_hoa": {key: weights.get(key, 0.0) for key in CHIEU}, "xep_hang": rows}
