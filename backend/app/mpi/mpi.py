"""Chuẩn hóa chỉ tiêu và xếp hạng MPI, độc lập với CSDL và API."""

from decimal import Decimal
from math import fsum, isfinite
from numbers import Real

import pandas as pd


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


def tinh_mpi(df: pd.DataFrame, trong_so: dict, chieu: dict) -> pd.DataFrame:
    """Trả bảng sao chép, có điểm thành phần, MPI, hạng và chỉ tiêu bị thiếu.

    Chỉ dùng chỉ tiêu có trọng số dương. Nếu thiếu một chỉ tiêu đang dùng,
    điểm và hạng để trống. Chỉ xếp hạng các điểm tính được, không làm tròn trước.
    """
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
            direction = chieu.get(key)
            if pd.api.types.is_bool(direction) or not isinstance(direction, Real) or direction not in (-1, 1):
                raise ValueError(f"Chiều của chỉ tiêu {key} phải là 1 hoặc -1")
            active[key] = weight
    if not active:
        raise ValueError("Cần ít nhất một trọng số dương")

    # Chia theo trọng số lớn nhất trước để tổng không tràn khi nhận số rất lớn.
    max_weight = max(active.values())
    scaled = {key: weight / max_weight for key, weight in active.items()}
    total = fsum(scaled.values())

    out = df.copy()
    components = {}
    for key in active:
        values = df[key] if key in df else pd.Series(float("nan"), index=df.index)
        normalized = chuan_hoa_min_max(values)
        components[key] = normalized if chieu[key] == 1 else 1 - normalized
        out[f"tp_{key}"] = components[key]

    parts = pd.DataFrame(components, index=df.index)
    out["thieu_du_lieu"] = [
        [key for key, missing in zip(active, row) if missing]
        for row in parts.isna().itertuples(index=False, name=None)
    ]
    weights = {key: weight / total for key, weight in scaled.items()}
    out["mpi"] = (100 * parts.mul(weights).sum(axis=1, min_count=len(active))).clip(0, 100)
    out["hang"] = out["mpi"].rank(ascending=False, method="min").astype("Int64")
    return out.sort_values("mpi", ascending=False, kind="stable", na_position="last")
