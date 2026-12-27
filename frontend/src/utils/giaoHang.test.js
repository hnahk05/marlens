import assert from 'node:assert/strict';
import test from 'node:test';
import { GIA_DINH_MAC_DINH, uocTinhGiaoHang } from './giaoHang.js';

const g = {
  kenh: 'san', tyLeMuaOnline: 50, tyLeKhach: 1, donMoiKhach: 2, giaTriDon: 200_000,
  laiGop: 50, phiKenh: 20, phiGiao: 20_000, tyLeHoan: 10, coDinh: 6_800_000,
};
const gan = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} khác ${b}`);

test('tính tay: 100.000 dân', () => {
  const r = uocTinhGiaoHang(100_000, g);
  gan(r.don, 1000); // 100.000 × 50% × 1% × 2
  gan(r.doanhThu, 180_000_000); // 900 đơn thành công × 200.000
  gan(r.phiKenh, 36_000_000);
  gan(r.phiGiao, 20_000_000); // đơn hoàn vẫn mất phí giao
  gan(r.conLaiMoiDon, 34_000); // 0,9 × 200.000 × 30% − 20.000
  gan(r.conLai, 27_200_000);
  assert.equal(r.donHoaVon, 200);
  gan(r.giaVon, 90_000_000);
  // Các dòng hiện trên màn hình cộng trừ khớp nhau
  gan(r.conLai, r.doanhThu - r.giaVon - r.phiKenh - r.phiGiao - g.coDinh);
});

test('mỗi đơn đã lỗ thì không có điểm hòa vốn', () => {
  const r = uocTinhGiaoHang(100_000, { ...g, phiKenh: 45 });
  assert.ok(r.conLaiMoiDon < 0);
  assert.equal(r.donHoaVon, null);
  assert.ok(r.conLai < 0);
});

test('thiếu ô nhập, số âm, phần trăm trên 100 hoặc thiếu dân số thì không tính', () => {
  assert.equal(uocTinhGiaoHang(100_000, { ...g, giaTriDon: null }), null);
  assert.equal(uocTinhGiaoHang(100_000, { ...g, phiGiao: -1 }), null);
  assert.equal(uocTinhGiaoHang(100_000, { ...g, tyLeHoan: 101 }), null);
  assert.equal(uocTinhGiaoHang(null, g), null);
});

test('không có dân thì 0 đơn, còn chi phí cố định; bộ mặc định tính được', () => {
  const r = uocTinhGiaoHang(0, g);
  assert.equal(r.don, 0);
  gan(r.conLai, -g.coDinh);
  assert.ok(uocTinhGiaoHang(100_000, GIA_DINH_MAC_DINH));
});
