export const NO_DATA_TEXT = 'Chưa có dữ liệu';

// Số kiểu Việt Nam: 48.200 ; 12.400,5. Thiếu dữ liệu (null/undefined) -> "Chưa có dữ liệu".
export function fmtNumber(n, digits = 0) {
  if (n === null || n === undefined || n === '' || Number.isNaN(Number(n))) return NO_DATA_TEXT;
  return Number(n).toLocaleString('vi-VN', { maximumFractionDigits: digits });
}

export function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Bỏ dấu tiếng Việt để lọc danh sách không phân biệt dấu.
export function normalizeText(s) {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}