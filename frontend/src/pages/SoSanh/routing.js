import { api } from '../../api/client';

const TOKEN = import.meta.env.VITE_WEMAP_TOKEN;

const hav = ([lng1, lat1], [lng2, lat2]) => {
  const r = (d) => (d * Math.PI) / 180;
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a)); // km
};
export const bboxCenter = (b) => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];

// v2: đổi sang WeRouting (cache v1 là kết quả OSRM, bỏ qua)
const KEY = (ma) => `route:v2:${ma}`;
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

// Dự phòng khi /api/compare không trả bưu cục: tìm quanh tâm (~6,5 km mỗi phía).
async function postOffices(c) {
  const d = 0.06;
  const fc = await api.pois([c[0] - d, c[1] - d, c[0] + d, c[1] + d]);
  return (fc.features || []).filter((f) => /buu|post/i.test(f.properties?.loai ?? ''));
}

// WeRouting (GraphHopper của WeMap, cùng dịch vụ WeRouting trong wemap-gl-js), profile ô tô.
async function weRouting(a, b) {
  const qs = new URLSearchParams({ profile: 'car', locale: 'vi', points_encoded: 'false', instructions: 'false', key: TOKEN });
  qs.append('point', `${a[1]},${a[0]}`); // WeRouting nhận "vĩ độ,kinh độ"
  qs.append('point', `${b[1]},${b[0]}`);
  const res = await fetch(`https://apis.wemap.asia/v2/route-api/route?${qs}`, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`WeRouting ${res.status}`);
  const p = (await res.json()).paths?.[0];
  if (!p) throw new Error('WeRouting không có tuyến');
  return { km: p.distance / 1000, phut: p.time / 60000, line: p.points.coordinates, nguon: 'WeRouting' };
}

// Trả về { km, phut, line: [[lng, lat], ...], uoc, nguon }.
async function fetchRoute(a, b) {
  try {
    if (!TOKEN) throw new Error('Thiếu token WeMap');
    return { ...(await weRouting(a, b)), uoc: false };
  } catch (e) {
    console.warn('WeRouting lỗi, dùng ước lượng:', e.message);
    const km = hav(a, b) * 1.3; // không gọi được WeRouting: đường chim bay x1,3, tốc độ 25 km/h
    return { km, phut: (km / 25) * 60, line: [a, b], uoc: true, nguon: 'ước lượng' };
  }
}

// Từ tâm xã/phường tới bưu cục gần nhất bằng ô tô.
// post = { ten, toa_do } lấy từ /api/compare (buu_cuc_gan_nhat), không giới hạn bán kính.
export async function routeToNearestPost(ma, center, post) {
  const hit = cached(ma);
  if (hit) return hit;
  let target = post?.toa_do ? { ten: post.ten || 'Bưu cục', coord: post.toa_do } : null;
  if (!target) {
    const posts = await postOffices(center);
    if (!posts.length) throw new Error('Không tìm thấy bưu cục gần khu vực');
    const best = posts.reduce((m, p) => (hav(center, p.geometry.coordinates) < hav(center, m.geometry.coordinates) ? p : m));
    target = { ten: best.properties?.ten || 'Bưu cục', coord: best.geometry.coordinates };
  }
  const out = { ...(await fetchRoute(center, target.coord)), center, post: target };
  if (!out.uoc) store(ma, out); // lưu sẵn để demo không phụ thuộc mạng
  return out;
}
