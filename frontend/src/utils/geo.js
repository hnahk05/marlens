// Khung bao [minLng, minLat, maxLng, maxLat] của một geometry (Polygon/MultiPolygon...)
export function bboxOf(geometry) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const walk = (c) => {
    if (typeof c[0] === 'number') {
      if (c[0] < minX) minX = c[0];
      if (c[0] > maxX) maxX = c[0];
      if (c[1] < minY) minY = c[1];
      if (c[1] > maxY) maxY = c[1];
    } else {
      c.forEach(walk);
    }
  };
  if (geometry?.coordinates) walk(geometry.coordinates);
  return Number.isFinite(minX) ? [minX, minY, maxX, maxY] : null;
}

// Khung bao của mảnh lớn nhất. Đà Nẵng có Hoàng Sa cách bờ hơn 300 km: lấy cả vùng thì bản đồ bay ra giữa biển.
export function mainBboxOf(geometry) {
  if (geometry?.type !== 'MultiPolygon') return bboxOf(geometry);
  const area = (b) => (b[2] - b[0]) * (b[3] - b[1]);
  return geometry.coordinates
    .map((coordinates) => bboxOf({ type: 'Polygon', coordinates }))
    .filter(Boolean)
    .reduce((a, b) => (a && area(a) >= area(b) ? a : b), null);
}

// Các điểm chia theo phân vị để chia `classes` bậc màu. Bỏ qua null/không phải số.
// Trả về mảng tăng dần ngặt, có thể ngắn hơn classes - 1 khi dữ liệu có nhiều giá trị trùng.
export function computeBreaks(values, classes = 5) {
  const nums = values
    .filter((v) => typeof v === 'number' && Number.isFinite(v))
    .sort((a, b) => a - b);
  if (nums.length === 0) return [];
  const out = [];
  for (let i = 1; i < classes; i += 1) {
    const idx = Math.min(nums.length - 1, Math.floor((i * nums.length) / classes));
    const v = Math.round(nums[idx]);
    if (v > nums[0] && (out.length === 0 || v > out[out.length - 1])) out.push(v);
  }
  return out;
}