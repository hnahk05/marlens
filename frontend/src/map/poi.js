// Mã loại điểm (loai) phải khớp với bảng ngành trong tài liệu (mục 7) và dữ liệu TV1 nạp vào bảng poi.
// Mã lạ vẫn hiện với màu xám.
export const POI_TYPES = [
  { code: 'cho', label: 'Chợ', color: '#2e7d32' },
  { code: 'sieu_thi', label: 'Siêu thị', color: '#1565c0' },
  { code: 'tttm', label: 'Trung tâm thương mại', color: '#6a1b9a' },
  { code: 'tien_loi', label: 'Cửa hàng tiện lợi', color: '#00838f' },
  { code: 'buu_cuc', label: 'Bưu cục', color: '#d32f2f' },
  { code: 'my_pham', label: 'Mỹ phẩm', color: '#ec407a' },
  { code: 'nha_cua', label: 'Nhà cửa', color: '#8d6e63' },
  { code: 'thoi_trang', label: 'Thời trang', color: '#ef6c00' },
  { code: 'dien_tu', label: 'Điện tử', color: '#455a64' },
  { code: 'an_uong', label: 'Ăn uống', color: '#fbc02d' },
  { code: 'cua_hang_khac', label: 'Cửa hàng, dịch vụ khác', color: '#a1887f' },
  { code: 'luu_tru', label: 'Khách sạn, lưu trú', color: '#3949ab' },
  { code: 'du_lich', label: 'Điểm tham quan, di tích', color: '#00acc1' },
  { code: 'giai_tri', label: 'Giải trí, thể thao, công viên', color: '#7cb342' },
  { code: 'giao_duc', label: 'Trường học, thư viện', color: '#f4511e' },
  { code: 'y_te', label: 'Y tế, nhà thuốc', color: '#e53935' },
  { code: 'ngan_hang', label: 'Ngân hàng, ATM', color: '#00695c' },
  { code: 'ton_giao', label: 'Chùa, nhà thờ, đình', color: '#8e24aa' },
  { code: 'co_quan', label: 'Cơ quan, trụ sở công', color: '#37474f' },
  { code: 'giao_thong', label: 'Trạm xe, bãi đỗ, cây xăng', color: '#546e7a' },
];

export const POI_LABEL = Object.fromEntries(POI_TYPES.map((t) => [t.code, t.label]));
export const POI_DEFAULT_COLOR = '#757575';
// Dưới mức zoom này không tải điểm bán (tránh tải quá nhiều điểm)
export const POI_MIN_ZOOM = 11;

// Biểu thức màu theo loai
export function poiColorExpr() {
  const e = ['match', ['get', 'loai']];
  POI_TYPES.forEach((t) => e.push(t.code, t.color));
  e.push(POI_DEFAULT_COLOR);
  return e;
}