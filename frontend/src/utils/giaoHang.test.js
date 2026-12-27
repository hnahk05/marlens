import assert from 'node:assert/strict';
import test from 'node:test';
import {
  GIA_DINH_MAC_DINH, doiKieu, nhapSo, phiGiaoHang, phiGiaoNhanh, phiGiaoTB, phiKenhMacDinh, soCuaVung, soSanhTuyen,
  uocTinhGiaoHang,
} from './giaoHang.js';

const g = {
  ...GIA_DINH_MAC_DINH,
  kieu: 'ca_nuoc', tuyen: 'noi_tinh',
  tyLeMuaOnline: 50, nguoiGoc: 50_000, donGui: 1000, donTra: 100, tienBan: 180_000_000, tienNhap: 90_000_000,
  coDinh: 5_000_000, phiKenh: 20, phiGiao: 20_000, aiTraShip: 'shop',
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
  gan(r.donBan, 900);
  gan(r.doanhThu, 180_000_000);
  gan(r.giaVon, 90_000_000);
  gan(r.phiKenh, 38_700_000); // 900 × (40.000 + 3.000)
  gan(r.phiGiao, 20_500_000); // 1.000 × 20.000 + 100 đơn hỏng × 5.000 trả hàng
  gan(r.conLaiMoiDon, 30_800);
  gan(r.conLai, r.doanhThu - r.giaVon - r.phiKenh - r.phiGiao - g.coDinh);
  assert.equal(r.donHoaVon, 163); // 5.000.000 / 30.800
});

test('đơn nặng nhẹ khác nhau: lấy phí trung bình của 10 đơn', () => {
  // Miền xa: nhẹ 33.600, vừa 49.350, nặng (32.000 + 9 × 5.000) × 1,05 = 80.850
  assert.equal(phiGiaoTB('lien_mien_xa', { donVua: 0, donNang: 0 }), 33_600);
  assert.equal(phiGiaoTB('lien_mien_xa', { donVua: 3, donNang: 1 }), 43_050); // (6 × 33.600 + 3 × 49.350 + 80.850) / 10
  assert.equal(phiGiaoTB('noi_tinh', { donVua: 10, donNang: 0 }), 31_500);
});

test('phí giao nhanh Grab: 3 km đầu một giá, sau đó tính theo km', () => {
  assert.equal(phiGiaoNhanh(1), 16_691);
  assert.equal(phiGiaoNhanh(3), 16_691);
  assert.equal(phiGiaoNhanh(5), 27_491);
  assert.equal(phiGiaoNhanh(0), null);
});

test('bán cả nước: kết quả không đổi theo dân quanh điểm', () => {
  assert.deepEqual(uocTinhGiaoHang(1_000, 'my_pham', g), uocTinhGiaoHang(500_000, 'my_pham', g));
  assert.ok(uocTinhGiaoHang(0, 'my_pham', g));
});

test('giao quanh shop: không mất phí sàn, đơn hỏng mất hai chuyến', () => {
  const r = uocTinhGiaoHang(100_000, 'my_pham', { ...g, kieu: 'gan', phiKenh: null, aiTraShip: 'khach' });
  assert.equal(r.phiKenh, 0);
  gan(r.phiGiao, 4_000_000); // 100 đơn hỏng × 2 × 20.000
  assert.deepEqual(soSanhTuyen('my_pham', { ...g, kieu: 'gan' }), []);
});

test('đổi sang bán cả nước: giữ số shop đã nhập, không thu nhỏ theo dân quanh điểm', () => {
  const quanhShop = { ...g, kieu: 'gan' };
  assert.equal(soCuaVung(1_000, quanhShop).donGui, 10); // vùng thưa dân
  const xa = doiKieu(quanhShop, 'ca_nuoc');
  assert.equal(soCuaVung(1_000, xa).donGui, 1000);
  assert.equal(xa.phiGiao, null);
  assert.equal(soCuaVung(1_000, doiKieu(xa, 'gan')).donGui, 10); // quay lại như cũ
  // Nhập số khi đang bán cả nước rồi quay lại: giữ đúng số vừa nhập
  assert.equal(Math.round(soCuaVung(1_000, doiKieu(nhapSo(1_000, xa, 'donGui', 300), 'gan')).donGui), 300);
});

test('đổi điểm thì bốn số đi theo dân số mới, sửa một số thì ba số kia giữ nguyên', () => {
  const gg = { ...g, kieu: 'gan' };
  const nua = soCuaVung(50_000, gg);
  assert.deepEqual(nua, { donGui: 500, donTra: 50, tienBan: 90_000_000, tienNhap: 45_000_000 });
  const moi = nhapSo(50_000, gg, 'donGui', 800);
  assert.deepEqual(soCuaVung(50_000, moi), { ...nua, donGui: 800 });
  assert.equal(soCuaVung(100_000, moi).donGui, 1600);
  // Xóa trống một ô không làm mất các ô khác
  assert.deepEqual(soCuaVung(50_000, nhapSo(50_000, gg, 'donTra', null)), { ...nua, donTra: null });
});

test('hai ví dụ trong tài liệu', () => {
  const gan1 = uocTinhGiaoHang(100_000, 'my_pham', GIA_DINH_MAC_DINH);
  gan(gan1.conLaiMoiDon, 93_330.9);
  assert.equal(gan1.donHoaVon, 108);
  const xa = uocTinhGiaoHang(100_000, 'my_pham', { ...GIA_DINH_MAC_DINH, kieu: 'ca_nuoc' });
  gan(xa.conLaiMoiDon, 35_005);
  assert.equal(xa.donHoaVon, 286);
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

test('tiền quảng cáo trừ vào số còn lại và làm tăng số đơn hòa vốn, kể cả bán qua sàn', () => {
  const [a, b] = [0, 3_000_000].map((quangCao) => uocTinhGiaoHang(100_000, 'my_pham', { ...g, quangCao }));
  gan(a.conLai - b.conLai, 3_000_000);
  assert.equal(b.donHoaVon, 260); // 8.000.000 / 30.800
  assert.equal(uocTinhGiaoHang(100_000, 'my_pham', { ...g, quangCao: null }), null);
});

test('mỗi đơn đã lỗ thì không có điểm hòa vốn', () => {
  const r = uocTinhGiaoHang(100_000, 'my_pham', { ...g, tienNhap: 171_000_000 });
  assert.ok(r.conLaiMoiDon < 0);
  assert.equal(r.donHoaVon, null);
});

test('giao càng xa thì một đơn còn lại càng ít', () => {
  const ds = soSanhTuyen('my_pham', { ...GIA_DINH_MAC_DINH, kieu: 'ca_nuoc', donVua: 5, aiTraShip: 'shop' });
  assert.deepEqual(ds.map((t) => t.tuyen), ['noi_tinh', 'noi_mien', 'lien_mien_gan', 'lien_mien_xa']);
  for (let i = 1; i < ds.length; i += 1) assert.ok(ds[i].conLai < ds[i - 1].conLai);
});

test('ô trống hoặc ngoài khoảng thì không tính', () => {
  for (const sai of [{ tienBan: null }, { tienNhap: null }, { coDinh: -1 }, { donTra: 1000 }, { donTra: null }, { donGui: null }, { donGui: 0 }, { donVua: null }, { donVua: 6, donNang: 5 }]) {
    assert.equal(uocTinhGiaoHang(100_000, 'my_pham', { ...g, ...sai }), null);
    assert.deepEqual(soSanhTuyen('my_pham', { ...g, ...sai }), []);
  }
  assert.equal(uocTinhGiaoHang(null, 'my_pham', g), null);
});
