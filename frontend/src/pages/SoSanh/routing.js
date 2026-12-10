import { api } from '../../api/client';

const hav = ([lng1, lat1], [lng2, lat2]) => {
  const r = (d) => (d * Math.PI) / 180;
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a)); // km
};
export const bboxCenter = (b) => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];

const KEY = (ma) => `route:v1:${ma}`;
const cached = (ma) => {
  try {
    return JSON.parse(localStorage.getItem(KEY(ma)));
  } catch {
    return null;
  }
};
const store = (ma, v) => {
  try {
    localStorage.setItem(KEY(ma), JSON.stringify(v));
  } catch {
    /* bỏ qua */
  }
};

// Bưu cục quanh một điểm (~6,5 km mỗi phía). /api/pois chưa lọc theo loại nên lọc ở đây.
async function postOffices(c) {
  const d = 0.06;
  const fc = await api.pois([c[0] - d, c[1] - d, c[0] + d, c[1] + d]);
  return (fc.features || []).filter((f) => /buu|post/i.test(f.properties?.loai ?? ''));
}

// ĐIỂM THAY THẾ DUY NHẤT: muốn dùng dịch vụ chỉ đường khác (WeRouting) thì chỉ sửa hàm này,
// trả về { km, phut, line: [[lng, lat], ...], uoc }.
async function fetchRoute(a, b) {
  try {
    const u = `https://router.project-osrm.org/route/v1/driving/${a[0]},${a[1]};${b[0]},${b[1]}?overview=full&geometries=geojson`;
    const res = await fetch(u, { signal: AbortSignal.timeout(6000) });
    const r = (await res.json()).routes[0];
    return { km: r.distance / 1000, phut: r.duration / 60, line: r.geometry.coordinates, uoc: false };
  } catch {
    const km = hav(a, b) * 1.3; // mất mạng: đường chim bay x1,3, tốc độ 25 km/h
    return { km, phut: (km / 25) * 60, line: [a, b], uoc: true };
  }
}

// Từ tâm xã/phường tới bưu cục gần nhất bằng ô tô.
export async function routeToNearestPost(ma, center) {
  const hit = cached(ma);
  if (hit) return hit;
  const posts = await postOffices(center);
  if (!posts.length) throw new Error('Không có bưu cục trong bán kính ~6 km');
  const best = posts.reduce((m, p) => (hav(center, p.geometry.coordinates) < hav(center, m.geometry.coordinates) ? p : m));
  const coord = best.geometry.coordinates;
  const out = { ...(await fetchRoute(center, coord)), center, post: { ten: best.properties?.ten || 'Bưu cục', coord } };
  if (!out.uoc) store(ma, out); // lưu sẵn để demo không phụ thuộc mạng
  return out;
}