const BASE = import.meta.env.VITE_API_URL;

async function request(path, options) {
  const res = await fetch(`${BASE}${path}`, options);
  if (!res.ok) throw new Error(`API ${res.status}: ${path}`);
  return res.json();
}

export const api = {
  geoProvinces: () => request('/geo/provinces'),
  geoWards: (maTinh) => request(`/geo/wards?ma_tinh=${maTinh}`),
  statistics: (ma) => request(`/statistics/${ma}`),
  search: (q) => request(`/search?q=${encodeURIComponent(q)}`),
  nganh: () => request('/nganh'),
  mpi: (body) =>
    request('/mpi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
};