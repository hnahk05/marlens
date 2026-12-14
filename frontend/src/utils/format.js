export const NO_DATA_TEXT = 'Chưa có dữ liệu';
const NO_DATA_EN = 'No data';

// Ngôn ngữ hiển thị số và chữ "Chưa có dữ liệu"; LangProvider đặt lại mỗi khi đổi VI/EN.
let LANG = 'vi';
export function setFormatLang(lang) { LANG = lang === 'en' ? 'en' : 'vi'; }
export const noData = () => (LANG === 'en' ? NO_DATA_EN : NO_DATA_TEXT);

// VI: 48.200 ; 12.400,5 — EN: 48,200 ; 12,400.5. Thiếu dữ liệu (null/undefined) -> "Chưa có dữ liệu".
export function fmtNumber(n, digits = 0) {
  if (n === null || n === undefined || n === '' || Number.isNaN(Number(n))) return noData();
  return Number(n).toLocaleString(LANG === 'en' ? 'en-US' : 'vi-VN', { maximumFractionDigits: digits });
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