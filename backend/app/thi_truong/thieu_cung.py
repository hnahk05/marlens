"""Chỉ số thiếu cung: số điểm phục vụ một nhóm nhu cầu so với số điểm "kỳ vọng" theo dân số.

Kỳ vọng của một xã = dân số xã × mức phổ biến (trung vị số điểm trên dân) của nhóm so sánh
(cả thành phố, hoặc các xã cùng cụm). Số điểm thực tế được coi như biến Poisson với trung bình bằng kỳ vọng; xã chỉ
bị gắn "thiếu" hay "dư" khi chênh lệch đủ lớn để không thể do ngẫu nhiên (p ≤ 0,05), nhờ vậy
xã ít dân với 0 hay 1 cửa hàng không bị kết luận vội.
"""

import math

import numpy as np
import pandas as pd

# Nhóm nhu cầu → các loại POI phục vụ nhóm đó (mã loại trong bảng poi).
# 5 nhóm đầu là nhu cầu thiết yếu của dân cư, đủ điểm để phân tích; 4 nhóm sau là ngành bán lẻ
# của MPI, OpenStreetMap còn ít điểm nên kết quả chỉ để tham khảo (xem IT_DU_LIEU).
NHOM_NHU_CAU = {
    "an_uong": ["an_uong"],
    "mua_sam": ["cho", "sieu_thi", "tien_loi", "tttm"],
    "y_te": ["y_te"],
    "giao_duc": ["giao_duc"],
    "tai_chinh": ["ngan_hang"],
    "thoi_trang": ["thoi_trang"],
    "dien_tu": ["dien_tu"],
    "my_pham": ["my_pham"],
    "nha_cua": ["nha_cua"],
}

IT_DU_LIEU = 100  # tổng số điểm của nhóm dưới mức này thì cảnh báo kết quả không chắc
KY_VONG_TOI_THIEU = 2.0  # kỳ vọng dưới 2 điểm: quá ít để kết luận
NGUONG_P = 0.05
NGUONG_THIEU = 0.8  # thực tế dưới 80% kỳ vọng
NGUONG_DU = 1.25  # thực tế trên 125% kỳ vọng


def poisson_cdf(k: int, lam: float) -> float:
    """P(X ≤ k) với X ~ Poisson(lam). Cộng trong không gian log để không tràn số khi lam lớn."""
    if k < 0:
        return 0.0
    if lam <= 0:
        return 1.0
    log_lam = math.log(lam)
    tong = 0.0
    for i in range(int(k) + 1):
        tong += math.exp(i * log_lam - lam - math.lgamma(i + 1))
    return min(tong, 1.0)


def muc_do(thuc_te: int, ky_vong: float) -> tuple[str, float | None]:
    """Phân loại một xã: thieu, du, can_bang hoặc it_du_lieu; kèm p-value của phía được kết luận."""
    if not ky_vong or ky_vong < KY_VONG_TOI_THIEU:
        return "it_du_lieu", None
    ty_le = thuc_te / ky_vong
    if ty_le < NGUONG_THIEU:
        p = poisson_cdf(thuc_te, ky_vong)
        return ("thieu" if p <= NGUONG_P else "can_bang"), p
    if ty_le > NGUONG_DU:
        p = 1.0 - poisson_cdf(thuc_te - 1, ky_vong)
        return ("du" if p <= NGUONG_P else "can_bang"), p
    return "can_bang", None


def tinh_thieu_cung(
    xa: pd.DataFrame,
    poi: pd.DataFrame,
    loai_poi: list[str],
    nhom_so_sanh: pd.Series | None = None,
) -> tuple[pd.DataFrame, dict]:
    """Bảng thiếu cung theo xã và số liệu chung.

    xa: index ma_xa, cột dan_so (và ten). poi: bảng đếm theo loại, cùng index.
    nhom_so_sanh: nhãn nhóm của từng xã (ví dụ cụm); None thì so với cả thành phố.
    Xã không có dân số thì bỏ qua (không tính được kỳ vọng).
    """
    cot = [c for c in loai_poi if c in poi.columns]
    cung = poi[cot].sum(axis=1) if cot else pd.Series(0, index=xa.index)
    dan_so = pd.to_numeric(xa["dan_so"], errors="coerce")
    co_dan = dan_so.gt(0) & np.isfinite(dan_so)
    nhom = (nhom_so_sanh if nhom_so_sanh is not None else pd.Series("tp", index=xa.index)).reindex(xa.index)

    bang = pd.DataFrame({
        "ten": xa.get("ten"),
        "dan_so": dan_so,
        "nhom": nhom,
        "so_diem": cung.astype(int),
    })[co_dan]
    bang = bang[bang["nhom"].notna()]
    bang["tren_10k_dan"] = bang["so_diem"] / bang["dan_so"] * 10_000
    # Mức "phổ biến" của nhóm là trung vị mật độ điểm trên dân, không phải tổng điểm / tổng dân:
    # vài trung tâm du lịch (Hội An, Ngũ Hành Sơn) có rất nhiều quán phục vụ khách vãng lai sẽ kéo
    # mức trung bình lên, làm gần như mọi xã khác bị coi là thiếu.
    muc_pho_bien = bang.groupby("nhom")["tren_10k_dan"].median()
    bang["ky_vong"] = bang["dan_so"] * bang["nhom"].map(muc_pho_bien) / 10_000
    bang["ty_le"] = bang["so_diem"] / bang["ky_vong"].where(bang["ky_vong"] > 0)
    bang["khoang_trong"] = bang["ky_vong"] - bang["so_diem"]
    ket = [muc_do(int(s), float(k)) for s, k in zip(bang["so_diem"], bang["ky_vong"])]
    bang["muc"] = [m for m, _ in ket]
    bang["p"] = [p for _, p in ket]

    tong_diem = int(bang["so_diem"].sum())
    tong_dan = float(bang["dan_so"].sum())
    chung = {
        "tong_diem": tong_diem,
        "tong_dan": tong_dan,
        "tren_10k_dan": round(tong_diem / tong_dan * 10_000, 2) if tong_dan else None,
        "it_du_lieu": tong_diem < IT_DU_LIEU,
        # Mức phổ biến (điểm trên 10.000 dân) của từng nhóm so sánh
        "muc_pho_bien": {str(n): round(float(v), 2) for n, v in muc_pho_bien.items()},
        "dem_muc": {m: int((bang["muc"] == m).sum()) for m in ("thieu", "can_bang", "du", "it_du_lieu")},
    }
    return bang, chung
