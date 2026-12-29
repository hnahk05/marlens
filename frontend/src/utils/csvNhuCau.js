// Đọc file CSV người dùng tự nhập ở màn Nhu cầu khách hàng online (chỉ xử lý trong trình duyệt,
// không gửi lên máy chủ): file xu hướng tìm kiếm tải từ Google Trends và file đơn hàng của shop.
import { normalizeText } from './format.js';

// Tách CSV có dấu ngoặc kép; tự nhận dấu phân cách , ; hoặc tab theo dòng đầu có dữ liệu.
export function parseCsv(text) {
  const src = String(text ?? '').replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  const firstLine = src.split('\n').find((l) => l.trim()) ?? '';
  const count = (ch) => firstLine.split(ch).length - 1;
  const delim = [',', ';', '\t'].reduce((best, ch) => (count(ch) > count(best) ? ch : best), ',');
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i += 1; } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === delim) { row.push(cell); cell = ''; } else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((c) => c.trim()));
}

// Số kiểu Việt Nam (1.234,5) hoặc kiểu Anh (1,234.5); trả null nếu không đọc được
export function toNumber(s) {
  if (s == null) return null;
  let t = String(s).trim().replace(/\s|đ|vnd/gi, '');
  if (!t) return null;
  if (/^<\s*1$/.test(t)) return 0.5; // Google Trends ghi "<1" khi mức quan tâm dưới 1
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');
  else t = t.replace(',', '.');
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

const DATE = /^\d{4}-\d{2}(-\d{2})?$/;

// File CSV của Google Trends (tab "Mức độ quan tâm theo thời gian" hoặc "theo tiểu vùng").
// Đầu file có dòng "Danh mục: ..." rồi một dòng trống; dòng tiêu đề kiểu "Tuần,mỹ phẩm: (Việt Nam)".
// Trả { kind: 'time' | 'region', series: [tên từ khóa], rows: [{ x, values: [số|null] }] }.
export function parseTrends(text) {
  const rows = parseCsv(text).filter((r) => r.some((c) => c));
  const headerAt = rows.findIndex((r, i) => r.length >= 2 && rows[i + 1]?.length === r.length
    && rows[i + 1].slice(1).some((c) => toNumber(c) != null));
  if (headerAt < 0) throw new Error('Không thấy bảng số liệu trong file. Hãy tải file CSV từ Google Trends.');
  const header = rows[headerAt];
  const series = header.slice(1).map((h) => h.replace(/:\s*\(.*\)\s*$/, '').trim() || h);
  const data = rows.slice(headerAt + 1)
    .filter((r) => r.length === header.length && r[0])
    .map((r) => ({ x: r[0], values: r.slice(1).map(toNumber) }));
  if (!data.length) throw new Error('File không có dòng số liệu nào.');
  const kind = data.every((d) => DATE.test(d.x)) ? 'time' : 'region';
  return { kind, series, rows: data };
}

const PREFIX = /^(phuong|xa|dac khu)\s+/;
export const tenKhop = (s) => normalizeText(s).toLowerCase().replace(/\s+/g, ' ').trim().replace(PREFIX, '');

function findCol(header, names) {
  const h = header.map((c) => normalizeText(c).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''));
  return h.findIndex((c) => names.includes(c));
}

// File đơn hàng của shop theo xã/phường: cột ma_xa hoặc ten_xa, cột so_don, cột doanh_thu (không bắt buộc).
// wards: [{ ma_xa, ten }]. Một xã xuất hiện nhiều dòng thì cộng dồn.
// Trả { rows: [{ ma_xa, ten, so_don, doanh_thu }], unmatched: [tên], skipped: số dòng bỏ qua }.
export function parseDonHang(text, wards) {
  const all = parseCsv(text).filter((r) => r.some((c) => c));
  if (all.length < 2) throw new Error('File không có dòng số liệu nào.');
  const header = all[0];
  const iMa = findCol(header, ['ma_xa', 'ma', 'ma_phuong', 'ma_xa_phuong']);
  const iTen = findCol(header, ['ten_xa', 'ten', 'xa_phuong', 'xa', 'phuong', 'ten_xa_phuong']);
  const iDon = findCol(header, ['so_don', 'don', 'don_hang', 'so_don_hang', 'orders']);
  const iTien = findCol(header, ['doanh_thu', 'tien', 'revenue']);
  if (iDon < 0) throw new Error('Thiếu cột so_don (số đơn hàng).');
  if (iMa < 0 && iTen < 0) throw new Error('Thiếu cột ma_xa hoặc ten_xa để biết đơn thuộc xã/phường nào.');

  const byMa = new Map(wards.map((w) => [String(w.ma_xa), w]));
  const byTen = new Map(wards.map((w) => [tenKhop(w.ten), w]));
  const sum = new Map();
  const unmatched = new Set();
  let skipped = 0;
  for (const r of all.slice(1)) {
    const soDon = toNumber(r[iDon]);
    if (soDon == null) { skipped += 1; continue; }
    let w = null;
    if (iMa >= 0 && r[iMa]) w = byMa.get(r[iMa].replace(/\D/g, '').padStart(5, '0')) ?? null;
    if (!w && iTen >= 0 && r[iTen]) w = byTen.get(tenKhop(r[iTen])) ?? null;
    if (!w) { unmatched.add(r[iTen] || r[iMa]); continue; }
    const cur = sum.get(w.ma_xa) ?? { ma_xa: w.ma_xa, ten: w.ten, so_don: 0, doanh_thu: null };
    cur.so_don += soDon;
    const tien = iTien >= 0 ? toNumber(r[iTien]) : null;
    if (tien != null) cur.doanh_thu = (cur.doanh_thu ?? 0) + tien;
    sum.set(w.ma_xa, cur);
  }
  return { rows: [...sum.values()], unmatched: [...unmatched], skipped };
}

// Hạng (trung bình khi bằng nhau), dùng cho hệ số Spearman
function ranks(a) {
  const idx = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]);
  const r = new Array(a.length);
  for (let i = 0; i < idx.length;) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j += 1;
    for (let k = i; k <= j; k += 1) r[idx[k][1]] = (i + j) / 2 + 1;
    i = j + 1;
  }
  return r;
}

// Hệ số tương quan hạng Spearman (-1..1); null khi dưới 3 cặp hoặc một bên không đổi
export function spearman(xs, ys) {
  if (xs.length !== ys.length || xs.length < 3) return null;
  const rx = ranks(xs);
  const ry = ranks(ys);
  const n = xs.length;
  const mean = (n + 1) / 2;
  let num = 0; let dx = 0; let dy = 0;
  for (let i = 0; i < n; i += 1) {
    num += (rx[i] - mean) * (ry[i] - mean);
    dx += (rx[i] - mean) ** 2;
    dy += (ry[i] - mean) ** 2;
  }
  return dx && dy ? num / Math.sqrt(dx * dy) : null;
}

// Ngưỡng chia lớp theo phân vị (k lớp), bỏ ngưỡng trùng
export function quantileBreaks(values, k = 5) {
  const v = values.filter((x) => x != null && Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return [];
  const out = [];
  for (let i = 1; i < k; i += 1) {
    const q = v[Math.min(v.length - 1, Math.floor((i * v.length) / k))];
    if (!out.length || q > out[out.length - 1]) out.push(q);
  }
  return out;
}
