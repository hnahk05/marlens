// Mã loại điểm (loai) phải khớp với bảng ngành trong tài liệu (mục 7) và dữ liệu TV1 nạp vào bảng poi.
// Nếu TV1/TV2 đặt mã khác (ví dụ trung tâm thương mại), sửa `code` ở đây; mã lạ vẫn hiện với màu xám.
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