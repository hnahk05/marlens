export const SCALE = ['#ffeda0', '#feb24c', '#fd8d3c', '#e31a1c', '#800026'];
export const NO_DATA = '#d0d3d4';

// Màu các lớp ranh giới
export const PROVINCE_FILL = '#feb24c';
export const PROVINCE_LINE = '#800026';
export const WARD_FILL = '#4dabf7';
export const WARD_LINE = '#1864ab';
export const HOVER_LINE = '#111111';
export const MATCH_LINE = '#ff6d00';

// Chọn n màu trải đều trên thang 5 bậc chung (n = 1..5)
export function classColors(n) {
  if (n <= 1) return [SCALE[2]];
  return Array.from({ length: n }, (_, i) => SCALE[Math.round((i * (SCALE.length - 1)) / (n - 1))]);
}