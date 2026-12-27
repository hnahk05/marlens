"""Phân cụm xã/phường bằng K-means (viết bằng numpy, không thêm thư viện).

Mỗi xã được mô tả bằng 5 đặc trưng, chuẩn hóa z-score rồi gom cụm. Cụm được đặt tên theo
"kiểu khu vực" dựa trên tâm cụm, để người xem hiểu mỗi nhóm khách hàng sống ở đâu.
"""

import numpy as np
import pandas as pd

# Thứ tự cột cũng là thứ tự hiển thị.
DAC_TRUNG = ["mat_do", "poi_km2", "cong_ty_km2", "ty_le_du_lich", "ty_le_san_xuat"]

LOAI_DU_LICH = ["luu_tru", "du_lich", "giai_tri"]
NHOM_SAN_XUAT = ["san_xuat"]
# Số điểm "ảo" kéo tỉ lệ về mức chung của thành phố (làm trơn kiểu Bayes thực nghiệm):
# xã chỉ có 2 POI mà 1 là nhà nghỉ không bị coi là khu du lịch 50%.
LAM_TRON_POI = 20
LAM_TRON_CONG_TY = 10

SO_LAN_KHOI_TAO = 30
SO_VONG_TOI_DA = 100
K_MAC_DINH = 5
K_DANH_GIA = range(2, 9)

# Kiểu khu vực theo thứ tự ưu tiên đặt tên; cụm còn lại là "dan_cu".
KIEU = ["loi_do_thi", "du_lich", "san_xuat", "thua_dan"]
NGUONG_KIEU = 0.5  # điểm z tối thiểu của tâm cụm để nhận một kiểu


def tinh_dac_trung(xa: pd.DataFrame, poi: pd.DataFrame, cong_ty: pd.DataFrame) -> pd.DataFrame:
    """Bảng đặc trưng (đơn vị gốc) cho các xã có dân số và diện tích."""
    dien_tich = pd.to_numeric(xa["dien_tich_km2"], errors="coerce")
    dan_so = pd.to_numeric(xa["dan_so"], errors="coerce")
    ok = dien_tich.gt(0) & dan_so.gt(0)
    tong_poi = poi.sum(axis=1)
    tong_ct = cong_ty.sum(axis=1)
    du_lich = poi.reindex(columns=LOAI_DU_LICH, fill_value=0).sum(axis=1)
    san_xuat = cong_ty.reindex(columns=NHOM_SAN_XUAT, fill_value=0).sum(axis=1)
    muc_dl = du_lich.sum() / tong_poi.sum() if tong_poi.sum() else 0.0
    muc_sx = san_xuat.sum() / tong_ct.sum() if tong_ct.sum() else 0.0
    bang = pd.DataFrame({
        "mat_do": dan_so / dien_tich,
        "poi_km2": tong_poi / dien_tich,
        "cong_ty_km2": tong_ct / dien_tich,
        "ty_le_du_lich": (du_lich + LAM_TRON_POI * muc_dl) / (tong_poi + LAM_TRON_POI),
        "ty_le_san_xuat": (san_xuat + LAM_TRON_CONG_TY * muc_sx) / (tong_ct + LAM_TRON_CONG_TY),
    })
    return bang[ok]


def chuan_hoa(bang: pd.DataFrame) -> np.ndarray:
    """Log cho các mật độ (lệch phải rất mạnh), rồi z-score từng cột."""
    x = bang[DAC_TRUNG].copy()
    for c in ("mat_do", "poi_km2", "cong_ty_km2"):
        x[c] = np.log1p(x[c])
    std = x.std(ddof=0).replace(0, 1)
    return ((x - x.mean()) / std).to_numpy(dtype="float64")


def _kmeans_mot_lan(x: np.ndarray, k: int, rng: np.random.Generator):
    # Khởi tạo k-means++: tâm sau ưu tiên điểm xa các tâm đã chọn.
    tam = [x[rng.integers(len(x))]]
    for _ in range(k - 1):
        d2 = ((x[:, None, :] - np.array(tam)[None]) ** 2).sum(-1).min(1)
        tam.append(x[rng.choice(len(x), p=d2 / d2.sum())] if d2.sum() > 0 else x[rng.integers(len(x))])
    tam = np.array(tam)
    for _ in range(SO_VONG_TOI_DA):
        nhan = ((x[:, None, :] - tam[None]) ** 2).sum(-1).argmin(1)
        moi = np.array([x[nhan == j].mean(0) if (nhan == j).any() else tam[j] for j in range(k)])
        if np.allclose(moi, tam):
            break
        tam = moi
    nhan = ((x[:, None, :] - tam[None]) ** 2).sum(-1).argmin(1)
    return nhan, tam, float(((x - tam[nhan]) ** 2).sum())


def kmeans(x: np.ndarray, k: int, seed: int = 0) -> tuple[np.ndarray, np.ndarray, float]:
    """K-means chạy nhiều lần khởi tạo, lấy lần có tổng bình phương trong cụm (inertia) nhỏ nhất.

    Hạt giống cố định nên cùng dữ liệu luôn cho cùng kết quả.
    """
    if not 1 <= k <= len(x):
        raise ValueError("k phải từ 1 đến số xã")
    rng = np.random.default_rng(seed)
    return min((_kmeans_mot_lan(x, k, rng) for _ in range(SO_LAN_KHOI_TAO)), key=lambda t: t[2])


def silhouette(x: np.ndarray, nhan: np.ndarray) -> float:
    """Hệ số silhouette trung bình (-1..1): càng cao thì các cụm càng tách bạch."""
    cac_cum = np.unique(nhan)
    if len(cac_cum) < 2:
        return 0.0
    d = np.sqrt(((x[:, None, :] - x[None]) ** 2).sum(-1))
    s = np.zeros(len(x))
    for i in range(len(x)):
        cung = nhan == nhan[i]
        if cung.sum() <= 1:
            continue  # cụm một phần tử: s = 0 theo định nghĩa
        a = d[i, cung].sum() / (cung.sum() - 1)
        b = min(d[i, nhan == j].mean() for j in cac_cum if j != nhan[i])
        s[i] = (b - a) / max(a, b)
    return float(s.mean())


def dat_ten_cum(tam_z: np.ndarray) -> list[str]:
    """Gán kiểu khu vực cho từng cụm theo tâm (điểm z). Mỗi kiểu đặc thù chỉ gán cho một cụm."""
    i = {c: DAC_TRUNG.index(c) for c in DAC_TRUNG}
    diem = {
        "loi_do_thi": tam_z[:, [i["mat_do"], i["poi_km2"], i["cong_ty_km2"]]].mean(1),
        "du_lich": tam_z[:, i["ty_le_du_lich"]],
        "san_xuat": tam_z[:, i["ty_le_san_xuat"]],
        "thua_dan": -tam_z[:, i["mat_do"]],
    }
    ten = ["dan_cu"] * len(tam_z)
    for kieu in KIEU:
        con_lai = [j for j in range(len(tam_z)) if ten[j] == "dan_cu"]
        if not con_lai:
            break
        j = max(con_lai, key=lambda j: diem[kieu][j])
        if diem[kieu][j] >= NGUONG_KIEU:
            ten[j] = kieu
    return ten


def phan_cum(bang: pd.DataFrame, k: int = K_MAC_DINH) -> dict:
    """Gom cụm và mô tả từng cụm. Cụm xếp theo thứ tự kiểu (lõi đô thị trước) để màu ổn định."""
    x = chuan_hoa(bang)
    nhan, tam, inertia = kmeans(x, k)
    ten = dat_ten_cum(tam)
    thu_tu = sorted(range(k), key=lambda j: ((KIEU + ["dan_cu"]).index(ten[j]), -tam[j, 0]))
    doi = {cu: moi for moi, cu in enumerate(thu_tu)}
    nhan = np.array([doi[n] for n in nhan])
    cum = []
    for moi, cu in enumerate(thu_tu):
        thanh_vien = bang[nhan == moi]
        cum.append({
            "id": moi,
            "kieu": ten[cu],
            "so_xa": len(thanh_vien),
            # Trung vị theo đơn vị gốc: dễ đọc hơn tâm z-score, ít bị một xã cực trị kéo lệch.
            "trung_vi": {c: round(float(thanh_vien[c].median()), 4) for c in DAC_TRUNG},
            "z": {c: round(float(tam[cu, j]), 2) for j, c in enumerate(DAC_TRUNG)},
        })
    return {
        "k": k,
        "inertia": round(inertia, 2),
        "silhouette": round(silhouette(x, nhan), 3),
        "nhan": pd.Series(nhan, index=bang.index),
        "cum": cum,
    }


def danh_gia_k(bang: pd.DataFrame) -> list[dict]:
    """Inertia (phương pháp khuỷu tay) và silhouette cho k = 2..8, để chọn số cụm có căn cứ."""
    x = chuan_hoa(bang)
    kq = []
    for k in K_DANH_GIA:
        if k >= len(x):
            break
        nhan, _, inertia = kmeans(x, k)
        kq.append({"k": k, "inertia": round(inertia, 2), "silhouette": round(silhouette(x, nhan), 3)})
    return kq
