const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api';
// Bật VITE_USE_MOCK=true trong .env để đọc file giả ở public/mock/ khi backend chưa chạy.
const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

async function request(path, options) {
  const res = await fetch(`${BASE}${path}`, options);
  if (!res.ok) throw new Error(`API ${res.status}: ${path}`);
  return res.json();
}

async function mockJson(file) {
  const res = await fetch(`/mock/${file}`);
  if (!res.ok) throw new Error(`Thiếu file giả public/mock/${file}`);
  return res.json();
}

async function mockWards(maTinh) {
  const fc = await mockJson('wards_hanoi.geojson').catch(() => ({ features: [] }));
  return {
    type: 'FeatureCollection',
    features: fc.features.filter((f) => f.properties.ma_tinh === maTinh),
  };
}

// Dựng đúng dạng /api/statistics/{ma} từ properties của GeoJSON giả.
async function mockStatistics(ma) {
  const [tinh, xa] = await Promise.all([
    mockJson('provinces.geojson'),
    mockJson('wards_hanoi.geojson').catch(() => ({ features: [] })),
  ]);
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

export const api = {
  geoProvinces: () => (USE_MOCK ? mockJson('provinces.geojson') : request('/geo/provinces')),
  geoWards: (maTinh) => (USE_MOCK ? mockWards(maTinh) : request(`/geo/wards?ma_tinh=${maTinh}`)),
  statistics: (ma) => (USE_MOCK ? mockStatistics(ma) : request(`/statistics/${ma}`)),
  search: (q) => request(`/search?q=${encodeURIComponent(q)}`),
  nganh: () => request('/nganh'),
  mpi: (body) => request('/mpi', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
};