import assert from 'node:assert/strict';
import test from 'node:test';
import {
  parseCsv, parseDonHang, parseTrends, quantileBreaks, spearman, tenKhop, toNumber,
} from './csvNhuCau.js';

test('parseCsv: ngoặc kép, dấu chấm phẩy, BOM', () => {
  assert.deepEqual(parseCsv('\ufeffa,"b, c",d\n1,"x ""y""",3\n'), [['a', 'b, c', 'd'], ['1', 'x "y"', '3']]);
  assert.deepEqual(parseCsv('ma;ten\r\n1;Hải Châu'), [['ma', 'ten'], ['1', 'Hải Châu']]);
});

test('toNumber: kiểu Việt, kiểu Anh, <1 của Google Trends', () => {
  assert.equal(toNumber('1.234.567'), 1234567);
  assert.equal(toNumber('1,234.5'), 1234.5);
  assert.equal(toNumber('12,5'), 12.5);
  assert.equal(toNumber('<1'), 0.5);
  assert.equal(toNumber(''), null);
  assert.equal(toNumber('abc'), null);
});

test('parseTrends: file theo thời gian, bỏ dòng danh mục ở đầu', () => {
  const f = 'Danh mục: Tất cả danh mục\n\nTuần,mỹ phẩm: (Việt Nam),son môi: (Việt Nam)\n2025-12-07,80,<1\n2025-12-14,100,3\n';
  const t = parseTrends(f);
  assert.equal(t.kind, 'time');
  assert.deepEqual(t.series, ['mỹ phẩm', 'son môi']);
  assert.deepEqual(t.rows, [{ x: '2025-12-07', values: [80, 0.5] }, { x: '2025-12-14', values: [100, 3] }]);
});

test('parseTrends: file theo tiểu vùng', () => {
  const f = 'Category: All categories\n\nRegion,cosmetics: (1/1/25 - 12/31/25)\nDa Nang,100\nHanoi,74\nHo Chi Minh City,\n';
  const t = parseTrends(f);
  assert.equal(t.kind, 'region');
  assert.equal(t.rows.length, 3);
  assert.equal(t.rows[2].values[0], null);
  assert.throws(() => parseTrends('chỉ có chữ\nkhông có số'), /Không thấy bảng/);
});

test('parseDonHang: ghép theo mã hoặc tên, cộng dồn, báo tên không khớp', () => {
  const wards = [{ ma_xa: '20242', ten: 'Hải Châu' }, { ma_xa: '20194', ten: 'Hải Vân' }];
  const f = 'ma_xa,ten_xa,so_don,doanh_thu\n20242,,10,"1.000.000"\n,Phường Hải Vân,4,\n,hai chau,5,500000\n,Hội An,3,\n,Hải Vân,,\n';
  const r = parseDonHang(f, wards);
  const hc = r.rows.find((x) => x.ma_xa === '20242');
  assert.equal(hc.so_don, 15);
  assert.equal(hc.doanh_thu, 1500000);
  assert.equal(r.rows.find((x) => x.ma_xa === '20194').doanh_thu, null);
  assert.deepEqual(r.unmatched, ['Hội An']);
  assert.equal(r.skipped, 1);
  assert.throws(() => parseDonHang('ten_xa,x\nA,1', wards), /so_don/);
  assert.equal(tenKhop('Xã  Bà Nà'), 'ba na');
});

test('spearman và quantileBreaks', () => {
  assert.equal(spearman([1, 2, 3, 4], [10, 20, 30, 40]), 1);
  assert.equal(spearman([1, 2, 3, 4], [4, 3, 2, 1]), -1);
  assert.equal(spearman([1, 2], [1, 2]), null);
  assert.equal(spearman([1, 1, 1], [1, 2, 3]), null);
  assert.deepEqual(quantileBreaks([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5), [3, 5, 7, 9]);
  assert.deepEqual(quantileBreaks([0, 0, 0, 5], 4), [0, 5]);
});
