// Ước tính bán online và giao hàng trong vùng phục vụ. Hàm thuần, không gọi API.
// Số dân lấy từ vùng phục vụ; phí sàn, phí giao lấy từ bảng giá bên dưới; số của shop do người dùng nhập.
// Kết quả KHÔNG đưa vào điểm MPI. Nguồn và cách chọn số: analysis/thuong_mai_dien_tu.md

// Hoa hồng sàn (% giá trị đơn) cho shop thường, xem ngày 27/12/2026.
// shopee: phí cố định từ 23/05/2026 (GHN, Nhanh.vn tổng hợp). Sàn công bố một khoảng thì lấy mức giữa.
// tiktok: mức phổ biến của ngành, biểu phí từ 03/07/2026 (dinhdai.tech chép từ tệp của TikTok Shop).
export const HOA_HONG = {
  my_pham: { shopee: [17, 17, 17], tiktok: [15.5, 9.5, 16] }, // [mức dùng, thấp nhất, cao nhất]
  thoi_trang: { shopee: [15.5, 14.5, 16.5], tiktok: [15, 13, 15.5] },
  nha_cua: { shopee: [13, 10, 16], tiktok: [14.5, 8.5, 15] },
  bach_hoa: { shopee: [12.5, 10, 15], tiktok: [12.5, 8.5, 13.5] },
  dien_tu: { shopee: [13, 11, 15], tiktok: [13.5, 2, 14] }, // Shopee: phụ kiện; điện thoại nguyên chiếc 2%
  an_uong: { shopee: [12.5, 10, 15], tiktok: [12.5, 8.5, 13.5] }, // đồ ăn đóng gói, không phải app giao đồ ăn
};
const HOA_HONG_KHAC = [14, 14, 14]; // mức mặc định của TikTok Shop cho ngành không có trong bảng
export const PHI_GIAO_DICH = 6; // % — cả hai sàn, từ 05/2026
export const PHI_XU_LY_DON = 3_000; // đồng/đơn giao thành công — cả hai sàn

export const laSan = (kenh) => kenh === 'shopee' || kenh === 'tiktok';
export const hoaHong = (nganh, kenh) => HOA_HONG[nganh]?.[kenh] ?? HOA_HONG_KHAC;
/** % phí kênh điền sẵn: hoa hồng + phí giao dịch. Kênh riêng không có phí sàn. */
export const phiKenhMacDinh = (nganh, kenh) => (laSan(kenh) ? hoaHong(nganh, kenh)[0] + PHI_GIAO_DICH : 0);

// Bảng giá GHTK Express, gửi từ tỉnh ngoài Hà Nội và TP.HCM, từ 18/12/2026, đã gồm VAT.
// phuong/xa: giá tới `kgDau` kg đầu; `them`: mỗi 0,5 kg tiếp theo.
export const TUYEN_GIAO = {
  noi_tinh: { phuong: 30_000, xa: 30_000, kgDau: 3, them: 2_500, ngay: [1, 3] },
  noi_mien: { phuong: 30_000, xa: 35_000, kgDau: 0.5, them: 2_500, ngay: [2, 4] },
  lien_mien_gan: { phuong: 30_000, xa: 37_000, kgDau: 0.5, them: 5_000, ngay: [4, 6] },
  lien_mien_xa: { phuong: 32_000, xa: 40_000, kgDau: 0.5, them: 5_000, ngay: [4, 6] },
};
const PHU_PHI_XANG = 0.05;

/** Phí giao một đơn (đồng), đã gồm phụ phí xăng dầu 5%. Express nhận đơn dưới 20 kg. */
export function phiGiaoHang(tuyen, kg, noi = 'phuong') {
  const t = TUYEN_GIAO[tuyen];
  if (!t || !(kg > 0) || kg >= 20) return null;
  const buoc = Math.max(0, Math.ceil((kg - t.kgDau) / 0.5 - 1e-9));
  return Math.round((t[noi] + buoc * t.them) * (1 + PHU_PHI_XANG));
}
/** Phí trả hàng về shop: nội tỉnh 5.000 đồng/đơn, liên tỉnh 50% phí chiều đi. */
export const phiTraHang = (tuyen, phiGiao) => (tuyen === 'noi_tinh' ? 5_000 : phiGiao / 2);

export const GIA_DINH_MAC_DINH = {
  kenh: 'shopee',
  // Số của shop trong một tháng — đều là ví dụ, người dùng thay bằng số của mình.
  // Đi kèm nguoiGoc: số người mua online của vùng lúc nhập. Đổi điểm thì nhân theo số người của vùng mới.
  nguoiGoc: 20_000,
  donGui: 100, // đơn đã gửi, gồm cả đơn bị trả lại
  donTra: 5, // đơn bị trả lại, không giao được
  tienBan: 23_750_000, // đồng, tiền bán của các đơn bán được
  tienNhap: 14_250_000, // đồng, tiền nhập của số hàng đó
  coDinh: 10_000_000, // đồng/tháng: mặt bằng, nhân viên
  canNang: 0.5, // kg/đơn
  aiTraShip: 'khach',
  // Số có nguồn, sửa được. null: lấy theo bảng phí
  tyLeMuaOnline: 60, // % dân mua sắm trực tuyến, cả nước 2025 (Thời báo Tài chính Việt Nam)
  phiKenh: null, // % giá trị đơn
  phiGiao: null, // đồng/đơn, mức cố định hoặc trung bình của shop; null: giá GHTK nội tỉnh
};

/** Số người mua online trong vùng. */
export const nguoiMuaOnline = (danSo, g) => danSo * (g.tyLeMuaOnline / 100);

const THEO_VUNG = ['donGui', 'donTra', 'tienBan', 'tienNhap'];
/** Bốn số của shop quy về vùng đang chọn. */
export function soCuaVung(danSo, g) {
  const k = nguoiMuaOnline(danSo, g) / g.nguoiGoc;
  return Object.fromEntries(THEO_VUNG.map((o) => [o, g[o] === null ? null : g[o] * k]));
}
/** Người dùng sửa một trong bốn số: giữ ba số kia như đang hiện, lấy vùng này làm gốc. */
export const nhapSo = (danSo, g, o, v) => ({ ...g, ...soCuaVung(danSo, g), [o]: v, nguoiGoc: nguoiMuaOnline(danSo, g) });

const so = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** Phí shop chịu và phần còn lại của MỘT đơn gửi đi trên một tuyến (trung bình cả đơn giao hỏng). */
function motDon(nganh, g, tuyen, phiGiao) {
  const hong = g.donTra / g.donGui;
  const duoc = 1 - hong;
  const giaBan = g.tienBan / (g.donGui - g.donTra); // trung bình một đơn bán được
  const giaNhap = g.tienNhap / (g.donGui - g.donTra);
  const phiKenh = duoc * ((giaBan * (g.phiKenh ?? phiKenhMacDinh(nganh, g.kenh))) / 100 + (laSan(g.kenh) ? PHI_XU_LY_DON : 0));
  // Khách trả phí giao thì shop chỉ mất tiền ở đơn giao hỏng: chiều đi và chiều về
  const shipShop = (g.aiTraShip === 'shop' ? phiGiao : hong * phiGiao) + hong * phiTraHang(tuyen, phiGiao);
  return { phiGiao, phiKenh, shipShop, conLai: duoc * (giaBan - giaNhap) - phiKenh - shipShop };
}

function hopLe(g) {
  return ['donGui', 'donTra', 'tienBan', 'tienNhap', 'coDinh'].every((k) => so(g[k]))
    && g.donTra < g.donGui
    && so(g.tyLeMuaOnline) && g.tyLeMuaOnline <= 100
    && so(g.canNang) && g.canNang > 0 && g.canNang < 20
    && (g.phiKenh === null || (so(g.phiKenh) && g.phiKenh <= 100))
    && (g.phiGiao === null || so(g.phiGiao));
}

/**
 * Ước tính cho khách trong vùng (giao nội tỉnh). Trả null khi thiếu số dân hoặc có ô chưa hợp lệ.
 * Đơn giao hỏng: không có doanh thu và phí sàn, mất phí giao đi và về; hàng nhận lại bán tiếp được.
 */
export function uocTinhGiaoHang(danSo, nganh, g) {
  if (!so(danSo) || !hopLe(g)) return null;
  const d = motDon(nganh, g, 'noi_tinh', g.phiGiao ?? phiGiaoHang('noi_tinh', g.canNang));
  const { donGui: don, donTra, tienBan, tienNhap } = soCuaVung(danSo, g);
  return {
    don,
    donBan: don - donTra,
    doanhThu: tienBan,
    giaVon: tienNhap,
    phiKenh: don * d.phiKenh,
    phiGiao: don * d.shipShop,
    conLaiMoiDon: d.conLai,
    conLai: don * d.conLai - g.coDinh,
    // null: mỗi đơn đã lỗ thì bán bao nhiêu cũng không hòa vốn
    donHoaVon: d.conLai > 0 ? Math.ceil(g.coDinh / d.conLai) : null,
  };
}

/** Phí giao theo giá GHTK và phần còn lại của một đơn (chưa trừ chi phí cố định) theo từng tuyến. */
export function soSanhTuyen(nganh, g) {
  if (!hopLe(g)) return [];
  return Object.keys(TUYEN_GIAO).map((tuyen) => {
    const [p, x] = ['phuong', 'xa'].map((noi) => motDon(nganh, g, tuyen, phiGiaoHang(tuyen, g.canNang, noi)));
    return { tuyen, ngay: TUYEN_GIAO[tuyen].ngay, phiPhuong: p.phiGiao, phiXa: x.phiGiao, conLai: p.conLai };
  });
}
