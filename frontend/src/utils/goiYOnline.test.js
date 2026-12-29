import assert from 'node:assert/strict';
import test from 'node:test';
import { goiYNhaDauTu, thongKeCuaHang } from './goiYOnline.js';

const cuaHang = {
  nganh: [{ ma_nganh: 'my_pham', so_cua_hang: 3 }, { ma_nganh: 'an_uong', so_cua_hang: 120 }],
  theo_xa: [
    ['1', 'Phường A', 1000, [2, 100]],
    ['2', 'Phường B', 3000, [1, 20]],
    ['3', 'Xã C', 500, [0, 0]],
    ['4', 'Đặc khu D', 0, [0, 0]],
  ],
};
const toanThiTruong = [{ ten: 'Doanh số 4 sàn', gia_tri: 1, don_vi: 'tỷ đồng', tang_truong: 34.75 }];

test('thống kê cửa hàng toàn tỉnh và một xã', () => {
  const t = thongKeCuaHang(cuaHang, 'an_uong');
  assert.equal(t.so, 120);
  assert.equal(t.danSo, 4500);
  assert.equal(t.danMoiCuaHang, 4500 / 120);
  assert.equal(t.soXaCoDan, 3);
  assert.deepEqual(t.xaChuaCo.map((x) => x.ma_xa), ['3']); // đặc khu không dân không tính
  const b = thongKeCuaHang(cuaHang, 'an_uong', '2');
  assert.equal(b.so, 20);
  assert.equal(b.danMoiCuaHang, 150);
  assert.equal(thongKeCuaHang(cuaHang, 'khong_co'), null);
});

test('gợi ý dùng số gốc: tăng trưởng so với thị trường chung, tỉ lệ mua online', () => {
  const nganh = {
    ma_nganh: 'an_uong',
    chi_so: [{ ten: 'Doanh số', gia_tri: 1, tang_truong: 39.47, so_sanh: true }],
    mua_online: { nhom: 'Quần áo, giày dép và mỹ phẩm', ty_le: 63, nam: 2023 },
  };
  const r = goiYNhaDauTu({ nganh, toanThiTruong, cuaHang });
  const text = r.map((x) => x.text).join(' ');
  assert.match(text, /nhanh hơn mức tăng chung 34,75%/);
  assert.match(text, /63% người mua online/);
  assert.match(text, /bán song song/);
  assert.match(text, /1\/3 xã\/phường có dân nhưng chưa có cửa hàng/);
  assert.match(text, /Xã C/);
});

test('ít cửa hàng trên bản đồ thì chỉ nêu lưu ý, không kết luận theo khu', () => {
  const nganh = { ma_nganh: 'my_pham', chi_so: [], mua_online: { nhom: 'X', ty_le: 14, nam: 2023 } };
  const r = goiYNhaDauTu({ nganh, toanThiTruong, cuaHang });
  assert.ok(r.some((x) => x.loai === 'luu_y' && /thiếu cửa hàng nhỏ/.test(x.text)));
  assert.ok(!r.some((x) => /chưa có cửa hàng nào/.test(x.text)));
  assert.ok(r.some((x) => /vị trí cửa hàng vẫn là yếu tố chính/.test(x.text)));
});

test('không có tỉ lệ mua online thì hiện lý do', () => {
  const nganh = { ma_nganh: 'an_uong', chi_so: [], mua_online: null, mua_online_thieu: 'Không có mục riêng.' };
  const r = goiYNhaDauTu({ nganh, toanThiTruong, cuaHang: null }, 'en');
  assert.deepEqual(r, [{ loai: 'luu_y', text: 'Không có mục riêng.' }]);
});
