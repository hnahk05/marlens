import assert from 'node:assert/strict';
import test from 'node:test';
import { contributions, normalizeWeights, resultReducer, sliderWeights } from './mpiModel.js';

const cosmetic = { dan_so: 0.25, mat_do: 0.25, so_diem_ban: 0.15, khoang_cach_buu_cuc: 0.2, so_doi_thu: 0.15 };

test('nạp trọng số mặc định và chuẩn hóa tỷ lệ tùy chỉnh', () => {
  assert.deepEqual(sliderWeights(cosmetic), [25, 25, 15, 20, 15]);
  assert.deepEqual(normalizeWeights([2, 0, 0, 0, 3]), [0.4, 0, 0, 0, 0.6]);
  assert.equal(normalizeWeights([0, 0, 0, 0, 0]), null);
});

test('tính đóng góp bằng trọng số của phản hồi, phân biệt 0 và thiếu', () => {
  assert.deepEqual(contributions({ dan_so: 0.8, mat_do: 0, so_doi_thu: null }, cosmetic), [20, 0, null, null, null]);
  assert.deepEqual(contributions({ dan_so: 1 }, { dan_so: 1, mat_do: 0, so_diem_ban: 0, khoang_cach_buu_cuc: 0, so_doi_thu: 0 }), [100, 0, 0, 0, 0]);
});

test('bỏ qua kết quả và lỗi cũ nếu đổi ngành hoặc chạy yêu cầu mới', () => {
  let state = resultReducer({}, { type: 'start', id: 1 });
  state = resultReducer(state, { type: 'reset' });
  assert.equal(resultReducer(state, { type: 'success', id: 1, data: 'old' }), state);
  state = resultReducer(state, { type: 'start', id: 2 });
  assert.equal(resultReducer(state, { type: 'error', id: 1, error: 'old' }), state);
  state = resultReducer(state, { type: 'success', id: 2, data: 'new' });
  assert.equal(state.data, 'new');
  assert.equal(resultReducer(state, { type: 'start', id: 3 }).data, null);
});
