export const INDICATORS = [
  ['dan_so', 'Dân số'],
  ['mat_do', 'Mật độ dân số'],
  ['so_diem_ban', 'Điểm bán lẻ'],
  ['khoang_cach_buu_cuc', 'Khoảng cách tới bưu cục'],
  ['so_doi_thu', 'Đối thủ cùng ngành'],
  ['suc_mua', 'Sức mua ước lượng'],
  ['so_diem_tham_quan', 'Điểm tham quan'],
];

export function sliderWeights(defaults) {
  return INDICATORS.map(([key]) => Number(((defaults[key] ?? 0) * 100).toFixed(8)));
}

export function normalizeWeights(values) {
  const sum = values.reduce((total, value) => total + value, 0);
  return sum > 0 ? values.map((value) => value / sum) : null;
}

export function contributions(parts, weights) {
  return INDICATORS.map(([key]) => {
    const weight = weights[key] ?? 0;
    if (weight === 0) return 0;
    return Number.isFinite(parts[key]) ? (100 * weight) * parts[key] : null;
  });
}

export const initialResult = { id: null, loading: false, data: null, error: '' };

export function resultReducer(state, action) {
  if (action.type === 'reset') return initialResult;
  if (action.type === 'start') return { ...initialResult, id: action.id, loading: true };
  if (action.id !== state.id) return state;
  if (action.type === 'success') return { ...initialResult, data: action.data };
  if (action.type === 'error') return { ...initialResult, error: action.error };
  return state;
}
