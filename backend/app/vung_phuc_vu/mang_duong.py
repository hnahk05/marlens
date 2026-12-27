"""Đồ thị mạng đường và tìm vùng đi xe tới được trong T phút (đường đẳng thời, isochrone).

Không cần pgRouting hay thư viện đồ thị: dựng đồ thị bằng numpy từ bảng `duong`, rồi chạy
Dijkstra có ngưỡng thời gian bằng heapq. Đồ thị chỉ giữ nút giao (điểm chung của nhiều đoạn
và đầu mút), còn các đỉnh giữa nút giao được giữ lại để lấy hình dạng con đường.

Giả định (ghi ở docs/api.md):
- Tốc độ trung bình theo loại đường, đã tính chậm do giao thông đô thị (TOC_DO_KMH).
- Không xét đường một chiều, đèn tín hiệu, giờ cao điểm (dữ liệu không có thẻ oneway).
- Xe máy đi được cả kiệt, lối nhỏ; bậc thang (steps) thì không.
"""

import heapq
from dataclasses import dataclass
from math import cos, radians

import numpy as np

# km/h. *_link (nhánh rẽ) đi chậm như đường cùng cấp.
TOC_DO_KMH = {
    "motorway": 70, "trunk": 50, "primary": 40, "secondary": 35, "tertiary": 30,
    "unclassified": 25, "road": 25, "residential": 20, "living_street": 15, "service": 15,
    "track": 12, "path": 10, "footway": 10, "pedestrian": 10, "cycleway": 12, "bridleway": 10,
}
TOC_DO_KHAC = 20
KHONG_DI_XE = ("steps",)

M_MOT_DO_VI = 110_574.0  # mét trên một độ vĩ
BUOC_LAY_MAU_M = 80.0  # đoạn thẳng dài hơn thì thêm điểm ở giữa để vùng không bị đứt quãng


def toc_do(loai: str | None) -> float:
    base = (loai or "").removesuffix("_link")
    return float(TOC_DO_KMH.get(base, TOC_DO_KHAC))


def _met(lng, lat, lat0):
    """Đổi độ sang mét theo phép chiếu phẳng quanh vĩ độ lat0 (đủ chính xác trong một thành phố)."""
    return lng * (M_MOT_DO_VI * cos(radians(lat0))), lat * M_MOT_DO_VI


@dataclass
class KetQua:
    """Các điểm (kinh, vĩ độ) đi tới được và thời gian tới từng điểm (giây)."""

    lng: np.ndarray
    lat: np.ndarray
    giay: np.ndarray
    diem_xuat_phat: tuple[float, float]
    cach_duong_m: float


class MangDuong:
    def __init__(self, toa_do: list[np.ndarray], toc_do_kmh: list[float]):
        """toa_do: mỗi phần tử là mảng (n, 2) kinh/vĩ độ của một đoạn đường (n ≥ 2)."""
        keep = [i for i, c in enumerate(toa_do) if len(c) >= 2]
        coords = [np.asarray(toa_do[i], dtype="float64") for i in keep]
        lengths = np.array([len(c) for c in coords], dtype=np.int64)
        xy = np.concatenate(coords) if coords else np.zeros((0, 2))
        way = np.repeat(np.arange(len(coords)), lengths)
        start = np.concatenate([[0], np.cumsum(lengths)])
        self.lng, self.lat = xy[:, 0].copy(), xy[:, 1].copy()
        self.lat0 = float(self.lat.mean()) if len(xy) else 16.0
        self.x, self.y = _met(self.lng, self.lat, self.lat0)

        # Thời gian (giây) cộng dồn dọc theo mảng đỉnh; chỉ hiệu giữa hai đỉnh cùng đoạn là có nghĩa.
        speed = np.array([toc_do_kmh[i] for i in keep], dtype="float64")[way] / 3.6
        seg = np.hypot(np.diff(self.x), np.diff(self.y))
        cung_doan = way[1:] == way[:-1]
        t_seg = np.where(cung_doan, seg / speed[:-1], 0.0)
        self.cum = np.concatenate([[0.0], np.cumsum(t_seg)])

        # Nhận dạng đỉnh trùng nhau giữa các đoạn (OSM dùng chung node nên tọa độ giống hệt).
        key = (np.round(self.lng * 1e6).astype(np.int64) << 25) | np.round(self.lat * 1e6).astype(np.int64)
        _, node, so_lan = np.unique(key, return_inverse=True, return_counts=True)
        dau_mut = np.zeros(len(xy), dtype=bool)
        if len(coords):
            dau_mut[start[:-1]] = True
            dau_mut[start[1:] - 1] = True
        la_nut = dau_mut | (so_lan[node] >= 2)
        self.vi_tri_nut = np.flatnonzero(la_nut)
        self.way = way

        # Cạnh: hai nút giao liên tiếp trên cùng một đoạn
        a, b = self.vi_tri_nut[:-1], self.vi_tri_nut[1:]
        ok = way[a] == way[b]
        self.canh_a, self.canh_b = a[ok], b[ok]
        self.canh_w = self.cum[self.canh_b] - self.cum[self.canh_a]

        # Đánh số lại nút giao 0..n-1
        nut, self.nut_cua_vi_tri = np.unique(node[la_nut], return_inverse=True)
        self.so_nut = len(nut)
        nut_tai = np.full(len(xy), -1, dtype=np.int64)
        nut_tai[self.vi_tri_nut] = self.nut_cua_vi_tri
        self.nut_tai = nut_tai
        u, v = nut_tai[self.canh_a], nut_tai[self.canh_b]

        # Danh sách kề dạng CSR (hai chiều), đổi sang list Python để vòng Dijkstra chạy nhanh.
        src = np.concatenate([u, v])
        dst = np.concatenate([v, u])
        w = np.concatenate([self.canh_w, self.canh_w])
        order = np.argsort(src, kind="stable")
        self._ke = dst[order].tolist()
        self._w = w[order].tolist()
        self._dau = np.searchsorted(src[order], np.arange(self.so_nut + 1)).tolist()

        # Cạnh chứa mỗi đỉnh nằm giữa (để tính thời gian tới đỉnh giữa và điểm xuất phát)
        canh_cua = np.full(len(xy), -1, dtype=np.int64)
        if len(self.canh_a):
            idx = np.arange(len(xy))
            k = np.searchsorted(self.canh_a, idx, side="right") - 1
            hop_le = (k >= 0) & (idx <= self.canh_b[np.clip(k, 0, None)])
            canh_cua[hop_le] = k[hop_le]
        self.canh_cua = canh_cua

    @property
    def so_dinh(self) -> int:
        return len(self.lng)

    def diem_gan_nhat(self, lng: float, lat: float) -> tuple[int, float]:
        """Vị trí đỉnh gần nhất (thuộc một cạnh) và khoảng cách (m)."""
        x, y = _met(lng, lat, self.lat0)
        d2 = (self.x - x) ** 2 + (self.y - y) ** 2
        d2[self.canh_cua < 0] = np.inf
        p = int(np.argmin(d2))
        return p, float(np.sqrt(d2[p]))

    def _dijkstra(self, nguon: dict[int, float], gioi_han: float) -> np.ndarray:
        dist = [float("inf")] * self.so_nut
        heap = []
        for n, t in nguon.items():
            if t < dist[n]:
                dist[n] = t
                heap.append((t, n))
        heapq.heapify(heap)
        ke, w, dau = self._ke, self._w, self._dau
        while heap:
            t, n = heapq.heappop(heap)
            if t > dist[n]:
                continue
            for i in range(dau[n], dau[n + 1]):
                t2 = t + w[i]
                m = ke[i]
                if t2 < dist[m] and t2 <= gioi_han:
                    dist[m] = t2
                    heapq.heappush(heap, (t2, m))
        return np.array(dist)

    def vung_toi_duoc(self, lng: float, lat: float, giay: float) -> KetQua:
        """Mọi đỉnh và điểm lấy mẫu trên đường đi tới được trong `giay` giây từ điểm gần (lng, lat) nhất."""
        p, cach = self.diem_gan_nhat(lng, lat)
        k = int(self.canh_cua[p])
        a, b = int(self.canh_a[k]), int(self.canh_b[k])
        ua, ub = int(self.nut_tai[a]), int(self.nut_tai[b])
        nguon = {ua: self.cum[p] - self.cum[a]}
        nguon[ub] = min(nguon.get(ub, np.inf), self.cum[b] - self.cum[p])
        dist = self._dijkstra(nguon, giay)

        # Thời gian tới mọi đỉnh: nút giao lấy thẳng, đỉnh giữa đi từ một trong hai đầu cạnh.
        t = np.full(self.so_dinh, np.inf)
        co_canh = self.canh_cua >= 0
        kk = self.canh_cua[co_canh]
        ca, cb = self.canh_a[kk], self.canh_b[kk]
        cum = self.cum[co_canh]
        t[co_canh] = np.minimum(
            dist[self.nut_tai[ca]] + cum - self.cum[ca],
            dist[self.nut_tai[cb]] + self.cum[cb] - cum,
        )
        nut = self.vi_tri_nut
        t[nut] = dist[self.nut_tai[nut]]
        # Cạnh xuất phát: đi thẳng từ điểm xuất phát dọc theo đoạn
        trong = np.arange(a, b + 1)
        t[trong] = np.minimum(t[trong], np.abs(self.cum[trong] - self.cum[p]))

        # Lấy mẫu trên các đoạn thẳng dài có ít nhất một đầu tới được
        i = np.flatnonzero((self.way[1:] == self.way[:-1]) & (np.minimum(t[:-1], t[1:]) <= giay))
        dai = np.hypot(self.x[i + 1] - self.x[i], self.y[i + 1] - self.y[i])
        n = np.floor(dai / BUOC_LAY_MAU_M).astype(np.int64)
        i, n = i[n > 0], n[n > 0]
        lap = np.repeat(i, n)
        f = (np.arange(n.sum()) - np.repeat(np.cumsum(n) - n, n) + 1) / (np.repeat(n, n) + 1)
        dt = self.cum[lap + 1] - self.cum[lap]
        t_mau = np.minimum(t[lap] + f * dt, t[lap + 1] + (1 - f) * dt)
        lng_mau = self.lng[lap] + f * (self.lng[lap + 1] - self.lng[lap])
        lat_mau = self.lat[lap] + f * (self.lat[lap + 1] - self.lat[lap])

        toi = t <= giay
        lay = t_mau <= giay
        return KetQua(
            lng=np.concatenate([self.lng[toi], lng_mau[lay]]),
            lat=np.concatenate([self.lat[toi], lat_mau[lay]]),
            giay=np.concatenate([t[toi], t_mau[lay]]),
            diem_xuat_phat=(float(self.lng[p]), float(self.lat[p])),
            cach_duong_m=cach,
        )


def gop_luoi(lng: np.ndarray, lat: np.ndarray, o_m: float, lat0: float) -> tuple[np.ndarray, np.ndarray]:
    """Gộp các điểm gần nhau vào ô lưới o_m mét (giữ một điểm mỗi ô) để vẽ vùng nhanh hơn."""
    if not len(lng):
        return lng, lat
    x, y = _met(lng, lat, lat0)
    key = np.floor(x / o_m).astype(np.int64) * 1_000_003 + np.floor(y / o_m).astype(np.int64)
    _, idx = np.unique(key, return_index=True)
    return lng[idx], lat[idx]
