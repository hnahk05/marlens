import test from 'node:test';
import assert from 'node:assert/strict';
import { CAN_KHAO_SAT, NGANH_NHOM, ketLuanKhuVuc } from './danhGia.js';

test('ghép hạng MPI và mức thiếu cung', () => {
  assert.equal(ketLuanKhuVuc({ hang: 3, tong: 93, muc: 'thieu' }).muc, 'nen');
  assert.equal(ketLuanKhuVuc({ hang: 3, tong: 93, muc: 'du' }).muc, 'can_nhac');
  assert.equal(ketLuanKhuVuc({ hang: 10, tong: 93, muc: 'it_du_lieu' }).muc, 'nen');
  assert.equal(ketLuanKhuVuc({ hang: 11, tong: 93, muc: 'thieu' }).muc, 'can_nhac');
  assert.equal(ketLuanKhuVuc({ hang: 30, tong: 93, muc: null }).muc, 'can_nhac');
  assert.equal(ketLuanKhuVuc({ hang: 31, tong: 93, muc: 'thieu' }).muc, 'thap');
  assert.equal(ketLuanKhuVuc({ hang: null, tong: 93, muc: 'thieu' }).muc, 'khong_ro');
});

test('câu kết luận có số và đổi theo ngôn ngữ', () => {
  assert.match(ketLuanKhuVuc({ hang: 40, tong: 93, muc: 'can_bang' }).text, /hạng 40\/93/);
  assert.match(ketLuanKhuVuc({ hang: 40, tong: 93, muc: 'can_bang', lang: 'en' }).text, /rank 40\/93/);
});

test('mọi ngành MPI có nhóm nhu cầu, danh sách khảo sát đủ hai thứ tiếng', () => {
  assert.deepEqual(Object.keys(NGANH_NHOM).sort(), ['an_uong', 'bach_hoa', 'dien_tu', 'du_lich_luu_tru', 'my_pham', 'nha_cua', 'thoi_trang']);
  assert.ok(CAN_KHAO_SAT.length >= 5);
  for (const [vi, en] of CAN_KHAO_SAT) assert.ok(vi && en);
});
