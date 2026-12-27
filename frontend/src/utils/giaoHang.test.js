import assert from 'node:assert/strict';
import test from 'node:test';
import {
  GIA_DINH_MAC_DINH, nguoiMuaOnline, phanTram, phiGiaoHang, phiKenhMacDinh, soDon, soDonHong, soSanhTuyen, tyLeLai, uocTinhGiaoHang,
} from './giaoHang.js';

const g = {
  ...GIA_DINH_MAC_DINH,
  tyLeMuaOnline: 50, tyLeDon: 2, giaTriDon: 200_000, giaVon: 100_000,
  tyLeHong: 10, coDinh: 5_000_000, phiKenh: 20, phiGiao: 20_000, aiTraShip: 'shop',
};
const gan = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} khác ${b}`);

test('phí giao GHTK: tuyến xa và nặng hơn thì đắt hơn, đã gồm 5% phụ phí xăng', () => {
  assert.equal(phiGiaoHang('noi_tinh', 0.5), 31_500);
  assert.equal(phiGiaoHang('noi_tinh', 3), 31_500); // nội tỉnh tính sẵn 3 kg đầu
  assert.equal(phiGiaoHang('noi_tinh', 3.2), 34_125); // (30.000 + 2.500) × 1,05
  assert.equal(phiGiaoHang('noi_mien', 1, 'xa'), 39_375); // (35.000 + 2.500) × 1,05
  assert.equal(phiGiaoHang('lien_mien_xa', 2), 49_350); // (32.000 + 3 × 5.000) × 1,05
  assert.equal(phiGiaoHang('noi_tinh', 20), null);
  assert.equal(phiGiaoHang('noi_tinh', 0), null);
});

test('phí kênh theo ngành và sàn, đã cộng 6% phí giao dịch', () => {
  assert.equal(phiKenhMacDinh('my_pham', 'shopee'), 23);
  assert.equal(phiKenhMacDinh('my_pham', 'tiktok'), 21.5);
  assert.equal(phiKenhMacDinh('nganh_la', 'tiktok'), 20);
  assert.equal(phiKenhMacDinh('my_pham', 'rieng'), 0);
});

test('tính tay: 100.000 dân, shop trả phí giao', () => {
  const r = uocTinhGiaoHang(100_000, 'my_pham', g);
  gan(r.don, 1000); // 100.000 × 50% × 2%
  gan(r.doanhThu, 180_000_000); // 900 đơn × 200.000
  gan(r.giaVon, 90_000_000);
  gan(r.phiKenh, 38_700_000); // 900 × (40.000 + 3.000)
  gan(r.phiGiao, 20_500_000); // 1.000 × 20.000 + 100 đơn hỏng × 5.000 trả hàng
  gan(r.conLaiMoiDon, 30_800);
  gan(r.conLai, r.doanhThu - r.giaVon - r.phiKenh - r.phiGiao - g.coDinh);
  assert.equal(r.donHoaVon, 163); // 5.000.000 / 30.800
});

test('từ số đơn dễ nhập tính ra %, đổi điểm thì số đơn theo dân số mới', () => {
  gan(tyLeLai(g), 50);
  const tyLeDon = phanTram(600, nguoiMuaOnline(100_000, g)); // 50.000 người mua online
  gan(tyLeDon, 1.2);
  const moi = { ...g, tyLeDon, tyLeHong: phanTram(30, 600) };
  assert.equal(soDon(100_000, moi), 600);
  assert.equal(soDonHong(100_000, moi), 30);
  assert.equal(soDon(50_000, moi), 300);
  assert.equal(soDonHong(50_000, moi), 15);
  assert.equal(phanTram(null, 600), null);
  assert.equal(phanTram(5, 0), null);
});

test('phí giao shop tự nhập không làm đổi bảng so sánh theo giá GHTK', () => {
  assert.deepEqual(soSanhTuyen('my_pham', g), soSanhTuyen('my_pham', { ...g, phiGiao: null }));
});

test('khách trả phí giao: shop chỉ mất tiền ở đơn giao hỏng', () => {
  gan(uocTinhGiaoHang(100_000, 'my_pham', { ...g, aiTraShip: 'khach' }).phiGiao, 2_500_000); // 100 × 25.000
});

test('kênh riêng không mất phí sàn và 3.000 đồng/đơn', () => {
  assert.equal(uocTinhGiaoHang(100_000, 'my_pham', { ...g, kenh: 'rieng', phiKenh: null }).phiKenh, 0);
});

test('mỗi đơn đã lỗ thì không có điểm hòa vốn', () => {
  const r = uocTinhGiaoHang(100_000, 'my_pham', { ...g, giaVon: 190_000 });
  assert.ok(r.conLaiMoiDon < 0);
  assert.equal(r.donHoaVon, null);
});

test('giao càng xa thì một đơn còn lại càng ít', () => {
  const ds = soSanhTuyen('my_pham', { ...GIA_DINH_MAC_DINH, canNang: 1, aiTraShip: 'shop' });
  assert.deepEqual(ds.map((t) => t.tuyen), ['noi_tinh', 'noi_mien', 'lien_mien_gan', 'lien_mien_xa']);
  for (let i = 1; i < ds.length; i += 1) assert.ok(ds[i].conLai < ds[i - 1].conLai);
});

test('ô trống hoặc ngoài khoảng thì không tính', () => {
  for (const sai of [{ giaTriDon: null }, { coDinh: -1 }, { tyLeHong: 101 }, { tyLeHong: null }, { tyLeDon: null }, { canNang: 0 }, { canNang: 20 }]) {
    assert.equal(uocTinhGiaoHang(100_000, 'my_pham', { ...g, ...sai }), null);
    assert.deepEqual(soSanhTuyen('my_pham', { ...g, ...sai }), []);
  }
  assert.equal(uocTinhGiaoHang(null, 'my_pham', g), null);
});
