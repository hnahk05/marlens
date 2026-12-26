// Thang độ lớn một màu (xanh nhạt -> xanh đậm). Không dùng cam/đỏ để đỏ chỉ mang nghĩa
// cảnh báo (ví dụ "thiếu cung" ở màn Thị trường).
export const SCALE = ['#d6e8fd', '#9dc8f7', '#519ced', '#1b64be', '#0e3d7e'];
export const NO_DATA = '#d0d3d4';

// Màu các lớp ranh giới
export const PROVINCE_FILL = '#8592a6';
export const PROVINCE_LINE = '#0d2440';
export const WARD_FILL = '#9dc8f7';
export const WARD_LINE = '#4a5a70';
export const HOVER_LINE = '#111111';
export const MATCH_LINE = '#ff6d00';

// Chọn n màu trải đều trên thang 5 bậc chung (n = 1..5)
export function classColors(n) {
  if (n <= 1) return [SCALE[2]];
  return Array.from({ length: n }, (_, i) => SCALE[Math.round((i * (SCALE.length - 1)) / (n - 1))]);
}