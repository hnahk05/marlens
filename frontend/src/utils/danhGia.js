// Đánh giá một xã/phường cho một ngành: ghép hạng MPI với mức thiếu cung của nhóm nhu cầu
// tương ứng thành một kết luận ngắn. Hàm thuần, không gọi API (test: danhGia.test.js).

// Ngành MPI -> nhóm nhu cầu của chỉ số thiếu cung (backend NHOM_NHU_CAU)
export const NGANH_NHOM = {
  my_pham: 'my_pham',
  nha_cua: 'nha_cua',
  thoi_trang: 'thoi_trang',
  bach_hoa: 'mua_sam',
  dien_tu: 'dien_tu',
  an_uong: 'an_uong',
  // Lưu trú phục vụ du khách, không so được với dân số xã nên không có chỉ số thiếu cung
  du_lich_luu_tru: null,
};

const TOP = 10; // hạng 1–10: tiềm năng cao
const GIUA = 30; // hạng 11–30: trung bình

/**
 * @param {{hang: number|null, tong: number, muc: string|null, lang?: string}} p
 *   muc: thieu | can_bang | du | it_du_lieu | null (chưa tải)
 * @returns {{muc: 'nen' | 'can_nhac' | 'thap' | 'khong_ro', text: string}}
 */
export function ketLuanKhuVuc({ hang, tong, muc, lang = 'vi' }) {
  const en = lang === 'en';
  if (hang == null) {
    return { muc: 'khong_ro', text: en ? 'Not enough data to score this area for the industry.' : 'Chưa đủ dữ liệu để chấm điểm khu vực này cho ngành.' };
  }
  const cao = hang <= TOP;
  const tb = hang <= GIUA;
  if (cao && muc === 'thieu') {
    return { muc: 'nen', text: en ? 'Worth surveying first: high potential and still short of stores.' : 'Rất đáng khảo sát: tiềm năng cao và còn thiếu cửa hàng.' };
  }
  if (cao && muc === 'du') {
    return { muc: 'can_nhac', text: en ? 'High potential but already crowded: enter only with a clear edge (price, product, location).' : 'Tiềm năng cao nhưng đã đông đối thủ: chỉ nên vào nếu có điểm khác biệt rõ (giá, sản phẩm, vị trí).' };
  }
  if (cao) {
    return { muc: 'nen', text: en ? `Worth surveying: in the top ${TOP} of ${tong} areas.` : `Đáng khảo sát: nằm trong top ${TOP}/${tong} khu vực.` };
  }
  if (tb && muc === 'thieu') {
    return { muc: 'can_nhac', text: en ? 'Worth considering: medium potential, but stores are still lacking.' : 'Có thể cân nhắc: tiềm năng trung bình nhưng còn thiếu cửa hàng.' };
  }
  if (tb) {
    return { muc: 'can_nhac', text: en ? 'Medium potential: compare with higher-ranked areas first.' : 'Tiềm năng trung bình: nên so với các khu vực xếp hạng cao hơn trước.' };
  }
  return { muc: 'thap', text: en ? `Low priority for this industry (rank ${hang}/${tong}).` : `Ưu tiên thấp cho ngành này (hạng ${hang}/${tong}).` };
}

// Những việc cần khảo sát thực địa trước khi quyết định (hệ thống không có các dữ liệu này)
export const CAN_KHAO_SAT = [
  ['Giá thuê mặt bằng và chi phí vận hành trên các trục đường chính của khu vực.', 'Rent and running costs along the area\'s main streets.'],
  ['Lượng người qua lại: đếm thực tế ở 2–3 khung giờ (sáng, trưa, tối, cuối tuần).', 'Foot traffic: count on site at 2–3 time slots (morning, noon, evening, weekend).'],
  ['Đối thủ thực tế, gồm cả cửa hàng chưa có trên bản đồ và người bán online giao trong khu vực.', 'Real competitors, including unmapped shops and online sellers delivering to the area.'],
  ['Sức mua: thu nhập, thói quen chi tiêu và mức giá khách quanh điểm dự kiến chấp nhận.', 'Spending power: income, habits and the price level nearby customers accept.'],
  ['Khách vãng lai, du lịch theo mùa (nhất là ven biển, Hội An, Sơn Trà).', 'Visitors and seasonal tourists (especially the coast, Hội An, Sơn Trà).'],
  ['Thủ tục và quy hoạch: giấy phép kinh doanh, quy hoạch khu vực, chỗ đỗ xe.', 'Permits and zoning: business licence, area plans, parking.'],
];
