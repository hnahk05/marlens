// Ước tính bán online và giao hàng trong vùng phục vụ. Hàm thuần, không gọi API.
// Số dân lấy từ vùng phục vụ; mọi số còn lại do người dùng nhập (giả định), không phải dữ liệu đo được.
// Kết quả KHÔNG đưa vào điểm MPI.

export const GIA_DINH_MAC_DINH = {
  kenh: 'san',
  tyLeMuaOnline: 60, // % dân mua sắm trực tuyến, cả nước 2025 (Thời báo Tài chính Việt Nam)
  tyLeKhach: 0.5, // % người mua online đặt hàng của shop trong tháng — ví dụ
  donMoiKhach: 1, // đơn/khách/tháng — ví dụ
  giaTriDon: 250_000, // đồng — ví dụ
  laiGop: 40, // % giá trị đơn còn lại sau giá vốn — ví dụ
  phiKenh: 25, // % giá trị đơn, xem PHI_KENH
  phiGiao: 20_000, // đồng/đơn shop chịu — ví dụ
  tyLeHoan: 5, // % đơn giao không thành công — ví dụ
  coDinh: 10_000_000, // đồng/tháng: mặt bằng, nhân viên — ví dụ
};

// Phí theo kênh (% giá trị đơn) điền sẵn khi đổi kênh. Sàn: khoảng 25% doanh thu (VnBusiness, 2026).
// Kênh riêng không mất phí sàn nhưng phải tự trả quảng cáo, nên người dùng cần nhập chi phí của mình.
export const PHI_KENH = { san: 25, rieng: 0 };

const PHAN_TRAM = ['tyLeMuaOnline', 'tyLeKhach', 'laiGop', 'phiKenh', 'tyLeHoan'];
const KHONG_AM = ['donMoiKhach', 'giaTriDon', 'phiGiao', 'coDinh'];
const so = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/**
 * Trả null khi thiếu số dân hoặc có ô chưa nhập / ngoài khoảng cho phép.
 * Đơn hoàn: không có doanh thu, không mất phí kênh, vẫn mất phí giao; hàng nhận lại bán tiếp được.
 */
export function uocTinhGiaoHang(danSo, g) {
  if (!so(danSo)) return null;
  if (!PHAN_TRAM.every((k) => so(g[k]) && g[k] <= 100) || !KHONG_AM.every((k) => so(g[k]))) return null;
  const don = danSo * (g.tyLeMuaOnline / 100) * (g.tyLeKhach / 100) * g.donMoiKhach;
  const thanhCong = 1 - g.tyLeHoan / 100;
  const doanhThu = don * thanhCong * g.giaTriDon;
  const giaVon = doanhThu * (1 - g.laiGop / 100);
  const phiKenh = doanhThu * (g.phiKenh / 100);
  const phiGiao = don * g.phiGiao;
  // Phần còn lại của một đơn gửi đi, sau giá vốn, phí kênh và phí giao
  const conLaiMoiDon = thanhCong * g.giaTriDon * ((g.laiGop - g.phiKenh) / 100) - g.phiGiao;
  return {
    don,
    doanhThu,
    giaVon,
    phiKenh,
    phiGiao,
    conLaiMoiDon,
    conLai: don * conLaiMoiDon - g.coDinh,
    // null: mỗi đơn đã lỗ thì bán bao nhiêu cũng không hòa vốn
    donHoaVon: conLaiMoiDon > 0 ? Math.ceil(g.coDinh / conLaiMoiDon) : null,
  };
}
