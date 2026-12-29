import { bboxOf } from '../utils/geo';
import { normalizeText } from '../utils/format';

// Bản build lên Vercel (npm run build) gọi API cùng tên miền ở /api, nên không cần đặt VITE_API_URL.
// Chạy trên máy (npm run dev) vẫn gọi backend ở cổng 8000 như cũ.
export const BASE = import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '/api' : 'http://localhost:8000/api');
// Bật VITE_USE_MOCK=true trong .env để đọc file giả ở public/mock/ khi backend chưa chạy.
const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

// Phạm vi của hệ thống: TP Đà Nẵng
export const CITY = '48';

// Ô vector tile của lớp đường (bản đồ cần URL tuyệt đối)
export const roadTileUrl = `${new URL(BASE, window.location.href).href}/tiles/duong/{z}/{x}/{y}`;

async function request(path, options) {
  const res = await fetch(`${BASE}${path}`, options);
  if (!res.ok) throw new Error(`API ${res.status}: ${path}`);
  return res.json();
}

// Như request nhưng lỗi kèm lời giải thích của backend (trường detail), để hiện cho người dùng
async function requestDetail(path) {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) {
    let detail = '';
    try {
      const body = await res.json();
      detail = typeof body.detail === 'string' ? body.detail : '';
    } catch {
      /* không có JSON */
    }
    const err = new Error(detail || `API ${res.status}: ${path}`);
    err.detail = detail;
    throw err;
  }
  return res.json();
}

async function mockJson(file) {
  const res = await fetch(`/mock/${file}`);
  if (!res.ok) throw new Error(`Thiếu file giả public/mock/${file}`);
  return res.json();
}

const mockWardFc = () => mockJson('wards_danang.geojson').catch(() => ({ features: [] }));

async function mockWards(maTinh) {
  const fc = await mockWardFc();
  return {
    type: 'FeatureCollection',
    features: fc.features.filter((f) => f.properties.ma_tinh === maTinh),
  };
}

// Dựng đúng dạng /api/statistics/{ma} từ properties của GeoJSON giả.
async function mockStatistics(ma) {
  const [tinh, xa] = await Promise.all([mockJson('provinces.geojson'), mockWardFc()]);
  const ward = xa.features.find((f) => f.properties.ma_xa === ma);
  const feature = ward ?? tinh.features.find((f) => f.properties.ma_tinh === ma);
  if (!feature) throw new Error(`API 404: /statistics/${ma}`);
  const p = feature.properties;
  const ct = (ma_chi_tieu, ten, gia_tri, don_vi) => ({
    ma_chi_tieu, ten, gia_tri: gia_tri ?? null, don_vi,
    ky: p.ky ?? null, nguon: p.nguon ?? 'Dữ liệu giả (mock)', loai_du_lieu: 'mo_phong',
  });
  return {
    ma,
    cap: ward ? 'xa' : 'tinh',
    ten: p.ten,
    chi_tieu: [
      ct('dan_so', 'Dân số', p.dan_so, 'người'),
      ct('mat_do', 'Mật độ dân số', p.mat_do, 'người/km²'),
      ct('dien_tich_km2', 'Diện tích', p.dien_tich_km2, 'km²'),
    ],
  };
}

// Tìm có dấu/không dấu, tên bắt đầu bằng từ khóa xếp trước (giống /api/search)
async function mockSearch(q, limit) {
  const [tinh, xa] = await Promise.all([mockJson('provinces.geojson'), mockWardFc()]);
  const nq = normalizeText(q);
  const tenTinh = new Map(tinh.features.map((f) => [f.properties.ma_tinh, f.properties.ten]));
  const items = [
    ...tinh.features.map((f) => ({
      ma: f.properties.ma_tinh, cap: 'tinh', ten: f.properties.ten,
      ma_tinh: f.properties.ma_tinh, ten_tinh: null, bbox: bboxOf(f.geometry),
    })),
    ...xa.features.map((f) => ({
      ma: f.properties.ma_xa, cap: 'xa', ten: f.properties.ten, ma_tinh: f.properties.ma_tinh,
      ten_tinh: tenTinh.get(f.properties.ma_tinh) ?? '', bbox: bboxOf(f.geometry),
    })),
  ].filter((x) => x.ma_tinh === CITY && normalizeText(x.ten).includes(nq));
  const starts = (x) => (normalizeText(x.ten).startsWith(nq) ? 0 : 1);
  items.sort((a, b) => starts(a) - starts(b) || a.ten.localeCompare(b.ten, 'vi'));
  return items.slice(0, limit);
}

// Lọc xã/phường theo dân số, mật độ (giả không có dữ liệu bưu cục nên bỏ qua chua_co_buu_cuc)
async function mockFilter(p) {
  const fc = await mockWardFc();
  return fc.features
    .map((f) => f.properties)
    .filter((x) => !p.ma_tinh || x.ma_tinh === p.ma_tinh)
    .filter((x) => !p.loai || x.loai === p.loai)
    .filter((x) => !(p.dan_so_min > 0) || (typeof x.dan_so === 'number' && x.dan_so >= p.dan_so_min))
    .filter((x) => !(p.mat_do_min > 0) || (typeof x.mat_do === 'number' && x.mat_do >= p.mat_do_min))
    .map((x) => ({
      ma: x.ma_xa, ten: x.ten, loai: x.loai ?? null, dan_so: x.dan_so ?? null, mat_do: x.mat_do ?? null,
    }));
}

async function mockPois(bbox) {
  const fc = await mockJson('pois.geojson');
  return {
    type: 'FeatureCollection',
    features: fc.features.filter((f) => {
      const [x, y] = f.geometry.coordinates;
      return x >= bbox[0] && x <= bbox[2] && y >= bbox[1] && y <= bbox[3];
    }),
  };
}

// So sánh 2-3 khu vực: dùng /compare, chưa có (hoặc đang dùng dữ liệu giả) thì ghép từ /statistics.
// nganh (tùy chọn): kèm MPI, hạng và số đối thủ của ngành đó.
async function compareAreas(codes, nganh) {
  if (!USE_MOCK) {
    try {
      const q = nganh ? `&nganh=${encodeURIComponent(nganh)}` : '';
      return await request(`/compare?ma=${codes.join(',')}${q}`);
    } catch {
      /* ghép từ statistics bên dưới */
    }
  }
  return Promise.all(codes.map((ma) => api.statistics(ma)));
}

export const api = {
  // Ranh giới thành phố (một vùng)
  geoProvinces: () => (USE_MOCK
    ? mockJson('provinces.geojson').then((fc) => ({ ...fc, features: fc.features.filter((f) => f.properties.ma_tinh === CITY) }))
    : request(`/geo/provinces?ma_tinh=${CITY}`)),
  geoWards: (maTinh) => (USE_MOCK ? mockWards(maTinh) : request(`/geo/wards?ma_tinh=${maTinh}`)),
  statistics: (ma) => (USE_MOCK ? mockStatistics(ma) : request(`/statistics/${ma}`)),
  search: (q, limit = 10) => (USE_MOCK
    ? mockSearch(q, limit)
    : request(`/search?q=${encodeURIComponent(q)}&limit=${limit}&ma_tinh=${CITY}`)),
  // Đường, POI, công ty theo tên: [{ cap: 'duong' | 'poi' | 'cong_ty', ten, dia_chi, ten_xa, ma_xa, bbox }]
  searchPlaces: (q, limit = 5) => (USE_MOCK
    ? Promise.resolve([])
    : request(`/search/places?q=${encodeURIComponent(q)}&limit=${limit}`)),
  companies: () => (USE_MOCK ? mockJson('companies_danang.geojson') : request('/companies')),
  // p = { ma_tinh, loai ('Phường' | 'Xã'), dan_so_min, mat_do_min, chua_co_buu_cuc }: chỉ gửi tham số có giá trị
  filter: (p) => {
    if (USE_MOCK) return mockFilter(p);
    const qs = new URLSearchParams();
    if (p.ma_tinh) qs.set('ma_tinh', p.ma_tinh);
    if (p.loai) qs.set('loai', p.loai);
    if (p.dan_so_min > 0) qs.set('dan_so_min', String(p.dan_so_min));
    if (p.mat_do_min > 0) qs.set('mat_do_min', String(p.mat_do_min));
    if (p.chua_co_buu_cuc) qs.set('chua_co_buu_cuc', 'true');
    return request(`/filter?${qs.toString()}`);
  },
  // bbox = [minLng, minLat, maxLng, maxLat]. Chưa gửi tham số loai (lọc theo loại làm ở frontend);
  // nếu docs/api.md bắt buộc loai thì thêm vào đây.
  pois: (bbox) => (USE_MOCK ? mockPois(bbox) : request(`/pois?bbox=${bbox.join(',')}`)),
  // Toàn bộ POI của thành phố (bản đồ nhiệt)
  poisAll: () => (USE_MOCK ? mockJson('pois.geojson') : request('/pois')),
  // Nguồn, kỳ số liệu, ghi chú từng lớp (bảng nguon_du_lieu): [{ lop, nguon, ky, ghi_chu }]
  sources: () => request('/sources'),
  nganh: () => request('/nganh'),
  compare: (codes, nganh) => compareAreas(codes, nganh),
  // Thị trường & nhu cầu (backend/app/routers/thi_truong.py)
  thiTruongTongQuan: () => request(`/thi-truong/tong-quan?ma_tinh=${CITY}`),
  thiTruongPhanCum: (k = 5) => request(`/thi-truong/phan-cum?ma_tinh=${CITY}&k=${k}`),
  thiTruongThieuCung: (nhom, k = 5) => request(`/thi-truong/thieu-cung?ma_tinh=${CITY}&nhom=${nhom}&k=${k}`),
  // Công ty theo nhóm ngành, thống kê theo xã và cụm tập trung (backend/app/routers/doanh_nghiep.py).
  // toiThieu null: backend tự chọn theo số công ty đang lọc.
  doanhNghiep: ({ nhom, banKinh, toiThieu }) => {
    const qs = new URLSearchParams({ nhom: nhom.join(','), ban_kinh_m: String(banKinh), ma_tinh: CITY });
    if (toiThieu) qs.set('toi_thieu', String(toiThieu));
    return requestDetail(`/doanh-nghiep?${qs.toString()}`);
  },
  // Vùng đi xe tới được trong `phut` phút quanh một điểm (backend/app/routers/vung_phuc_vu.py)
  vungPhucVu: ({ lng, lat, phut, nganh }) => requestDetail(
    `/vung-phuc-vu?lng=${lng}&lat=${lat}&phut=${phut}&nganh=${encodeURIComponent(nganh)}&ma_tinh=${CITY}`,
  ),
  mpi: (body) => request('/mpi', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
};