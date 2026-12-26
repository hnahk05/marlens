"""Thị trường & nhu cầu: tổng quan, thiếu cung theo nhóm nhu cầu, phân cụm xã/phường."""

import math
from typing import Literal

from fastapi import APIRouter, HTTPException, Query

from app.db import get_conn
from app.routers.provinces import tinh_ton_tai
from app.thi_truong.du_lieu import lay_bang_xa
from app.thi_truong.phan_cum import K_MAC_DINH, danh_gia_k, phan_cum, tinh_dac_trung
from app.thi_truong.thieu_cung import NHOM_NHU_CAU, tinh_thieu_cung

router = APIRouter(prefix="/thi-truong", tags=["Thị trường & nhu cầu"])

MA_TINH = Query("48", pattern=r"^\d{2}$", description="Mã tỉnh; hiện có: 48 (Đà Nẵng)")
K = Query(K_MAC_DINH, ge=2, le=8, description="Số cụm")

# Dữ liệu chỉ đổi khi nạp lại (scripts/load_data.py), nên tính một lần cho mỗi tỉnh.
# Nạp lại dữ liệu thì khởi động lại backend, giống bộ nhớ đệm hình học của MPI.
_BANG: dict[str, tuple] = {}
_CUM: dict[tuple[str, int], dict] = {}
_DANH_GIA: dict[str, list] = {}


def _bang(ma_tinh: str):
    if ma_tinh not in _BANG:
        with get_conn() as conn:
            if not tinh_ton_tai(conn, ma_tinh):
                raise HTTPException(404, f"Không có tỉnh mã {ma_tinh}")
            xa, poi, cong_ty = lay_bang_xa(conn, ma_tinh)
        if len(xa) < K_MAC_DINH * 2:
            raise HTTPException(409, f"Tỉnh {ma_tinh} chưa có đủ dữ liệu cấp xã để phân tích")
        _BANG[ma_tinh] = (xa, poi, cong_ty, tinh_dac_trung(xa, poi, cong_ty))
    return _BANG[ma_tinh]


def _cum(ma_tinh: str, k: int) -> dict:
    if (ma_tinh, k) not in _CUM:
        _CUM[ma_tinh, k] = phan_cum(_bang(ma_tinh)[3], k)
    return _CUM[ma_tinh, k]


def _so(v, nd=2):
    """Số thực sạch cho JSON: NaN/inf thành None."""
    if v is None:
        return None
    v = float(v)
    return round(v, nd) if math.isfinite(v) else None


@router.get("/phan-cum")
def phan_cum_xa(ma_tinh: str = MA_TINH, k: int = K):
    """Phân cụm K-means các xã/phường theo mật độ dân, mật độ POI, mật độ công ty, tỉ lệ POI du lịch
    và tỉ lệ công ty sản xuất.

    - `cum[].kieu`: loi_do_thi, du_lich, san_xuat, thua_dan hoặc dan_cu (đặt theo tâm cụm).
    - `cum[].trung_vi`: trung vị từng đặc trưng (đơn vị gốc); `cum[].z`: tâm cụm (điểm z).
    - `danh_gia`: inertia và silhouette cho k = 2..8 để chọn số cụm.
    """
    xa, _, _, bang = _bang(ma_tinh)
    kq = _cum(ma_tinh, k)
    if ma_tinh not in _DANH_GIA:
        _DANH_GIA[ma_tinh] = danh_gia_k(bang)
    nhan = kq["nhan"]
    cum = []
    for c in kq["cum"]:
        ma = nhan.index[nhan == c["id"]]
        cum.append({**c, "dan_so": int(xa.loc[ma, "dan_so"].sum(skipna=True))})
    return {
        "ma_tinh": ma_tinh,
        "k": k,
        "dac_trung": list(bang.columns),
        "silhouette": kq["silhouette"],
        "danh_gia": _DANH_GIA[ma_tinh],
        "cum": cum,
        "xa": [
            {
                "ma_xa": ma, "ten": xa.at[ma, "ten"], "cum": int(nhan[ma]),
                **{c: _so(bang.at[ma, c], 4) for c in bang.columns},
            }
            for ma in nhan.index
        ],
    }


@router.get("/thieu-cung")
def thieu_cung(
    ma_tinh: str = MA_TINH,
    nhom: Literal[tuple(NHOM_NHU_CAU)] = Query("mua_sam", description="Nhóm nhu cầu"),
    k: int = K,
):
    """Số điểm phục vụ nhóm nhu cầu trên 10.000 dân của từng xã, so với các xã cùng cụm.

    Kỳ vọng = dân số × mức phổ biến (trung vị điểm/dân) của cụm. So trong cụm để xã miền núi không
    bị so với trung tâm, và vì OpenStreetMap ở vùng thưa dân còn thiếu nhiều điểm (trung vị cả
    thành phố gần như bằng 0 với mọi nhóm).

    `muc`: thieu (thực tế < 80% kỳ vọng và p ≤ 0,05), du (> 125%, p ≤ 0,05), can_bang, hoặc
    it_du_lieu (kỳ vọng dưới 2 điểm). `khoang_trong` = kỳ vọng − thực tế (số điểm còn thiếu).
    """
    xa, poi, _, _ = _bang(ma_tinh)
    bang, chung = tinh_thieu_cung(xa, poi, NHOM_NHU_CAU[nhom], _cum(ma_tinh, k)["nhan"])
    bang = bang.sort_values(["khoang_trong"], ascending=False)
    return {
        "ma_tinh": ma_tinh,
        "nhom": nhom,
        "loai_poi": NHOM_NHU_CAU[nhom],
        "k": k,
        **chung,
        "xa": [
            {
                "ma_xa": ma,
                "ten": r.ten,
                "dan_so": int(r.dan_so),
                "cum": int(r.nhom),
                "so_diem": int(r.so_diem),
                "ky_vong": _so(r.ky_vong, 1),
                "tren_10k_dan": _so(r.tren_10k_dan),
                "ty_le": _so(r.ty_le),
                "khoang_trong": _so(r.khoang_trong, 1),
                "p": _so(r.p, 4),
                "muc": r.muc,
            }
            for ma, r in bang.iterrows()
        ],
    }


@router.get("/tong-quan")
def tong_quan(ma_tinh: str = MA_TINH):
    """Số liệu cho trang tổng quan: quy mô, cơ cấu POI và công ty, mức phủ từng nhóm nhu cầu."""
    xa, poi, cong_ty, _ = _bang(ma_tinh)
    nhu_cau = []
    for ma, loai in NHOM_NHU_CAU.items():
        _, chung = tinh_thieu_cung(xa, poi, loai)
        nhu_cau.append({
            "nhom": ma, "tong_diem": chung["tong_diem"], "tren_10k_dan": chung["tren_10k_dan"],
            "it_du_lieu": chung["it_du_lieu"],
        })
    poi_xa = poi.sum(axis=1).sort_values(ascending=False)
    return {
        "ma_tinh": ma_tinh,
        "so_xa": len(xa),
        "dan_so": int(xa["dan_so"].sum()),
        "dien_tich_km2": _so(xa["dien_tich_km2"].sum(), 1),
        "so_poi": int(poi.to_numpy().sum()),
        "so_cong_ty": int(cong_ty.to_numpy().sum()),
        "km_duong": _so(xa["km_duong"].sum(), 1),
        "poi_theo_loai": sorted(
            ({"loai": c, "so_luong": int(poi[c].sum())} for c in poi.columns), key=lambda r: -r["so_luong"]
        ),
        "cong_ty_theo_nhom": sorted(
            ({"nhom": c, "so_luong": int(cong_ty[c].sum())} for c in cong_ty.columns), key=lambda r: -r["so_luong"]
        ),
        "nhu_cau": nhu_cau,
        "top_xa_poi": [
            {"ma_xa": ma, "ten": xa.at[ma, "ten"], "so_poi": int(n), "dan_so": _so(xa.at[ma, "dan_so"], 0)}
            for ma, n in poi_xa.head(10).items()
        ],
    }
