// Gợi ý cho nhà đầu tư ở màn Nhu cầu khách hàng online, sinh từ số liệu API đã trả:
// - GET /api/nhu-cau-online: tăng trưởng doanh số online theo ngành, tỉ lệ người mua online (có nguồn)
// - GET /api/nhu-cau-online/cua-hang: số cửa hàng đếm được trên bản đồ, dân số từng xã/phường.
// Không tự đặt thêm số: mọi con số trong câu là số gốc hoặc phép chia, đếm trực tiếp từ số gốc.
// Mọi hàm nhận lang ('vi' mặc định | 'en') để câu đổi theo nút VI/EN.
import { fmtNumber } from './format.js';

export const MUA_NHIEU = 50; // từ 50% người mua online trở lên: phần lớn khách đã mua nhóm này trên mạng
export const MUA_IT = 20; // dưới 20%: ít khách mua trên mạng
export const IT_DIEM = 50; // dưới 50 cửa hàng trên bản đồ: dữ liệu mở còn thiếu nhiều, không kết luận theo khu

const pct = (v) => `${fmtNumber(v, 2)}%`;

// Số cửa hàng một ngành: toàn tỉnh hoặc một xã/phường (maXa), kèm số dân mỗi cửa hàng.
export function thongKeCuaHang(cuaHang, maNganh, maXa = null) {
  if (!cuaHang) return null;
  const i = cuaHang.nganh.findIndex((n) => n.ma_nganh === maNganh);
  if (i < 0) return null;
  const xa = maXa ? cuaHang.theo_xa.filter((x) => x[0] === maXa) : cuaHang.theo_xa;
  const so = xa.reduce((s, x) => s + x[3][i], 0);
  const danSo = xa.reduce((s, x) => s + (x[2] ?? 0), 0);
  const coDan = xa.filter((x) => (x[2] ?? 0) > 0);
  const chuaCo = coDan.filter((x) => x[3][i] === 0).sort((a, b) => b[2] - a[2]);
  return {
    so,
    danSo,
    danMoiCuaHang: so > 0 && danSo > 0 ? danSo / so : null,
    soXaCoDan: coDan.length,
    xaChuaCo: chuaCo.map((x) => ({ ma_xa: x[0], ten: x[1], dan_so: x[2] })),
  };
}

function tangTruong(nganh, toanThiTruong, lang) {
  const en = lang === 'en';
  const chung = toanThiTruong?.find((c) => c.tang_truong != null && c.don_vi === 'tỷ đồng');
  const ss = nganh.chi_so.find((c) => c.so_sanh && c.tang_truong != null);
  if (ss && chung) {
    const nhanh = ss.tang_truong > chung.tang_truong;
    return [
      {
        loai: 'so_lieu',
        text: en
          ? `Online sales of this industry on the 4 platforms grew ${pct(ss.tang_truong)} in 2025, ${nhanh ? 'faster' : 'slower'} than the ${pct(chung.tang_truong)} growth of the 4 platforms overall.`
          : `Doanh số online của ngành trên 4 sàn năm 2025 tăng ${pct(ss.tang_truong)}, ${nhanh ? 'nhanh hơn' : 'chậm hơn'} mức tăng chung ${pct(chung.tang_truong)} của cả 4 sàn.`,
      },
      {
        loai: 'goi_y',
        text: nhanh
          ? (en ? 'The online channel of this industry is expanding faster than the market.' : 'Kênh online của ngành đang mở rộng nhanh hơn thị trường chung.')
          : (en ? 'The online channel still grows, but slower than the market.' : 'Kênh online của ngành vẫn tăng nhưng chậm hơn thị trường chung.'),
      },
    ];
  }
  const c = nganh.chi_so.find((x) => x.tang_truong != null);
  if (!c) return [];
  return [{ loai: 'so_lieu', text: en ? `${c.ten}: up ${pct(c.tang_truong)}.` : `${c.ten}: tăng ${pct(c.tang_truong)}.` }];
}

function muaOnline(nganh, lang) {
  const en = lang === 'en';
  const m = nganh.mua_online;
  if (!m) return nganh.mua_online_thieu ? [{ loai: 'luu_y', text: nganh.mua_online_thieu }] : [];
  let goiY;
  if (m.ty_le >= MUA_NHIEU) {
    goiY = en
      ? 'Most online shoppers already buy this group online: a new store should also sell on marketplaces or social media from day one.'
      : 'Phần lớn khách đã quen mua nhóm hàng này trên mạng: cửa hàng mới nên bán song song trên sàn hoặc mạng xã hội ngay từ đầu.';
  } else if (m.ty_le >= MUA_IT) {
    goiY = en
      ? 'Customers buy both online and in store: a store should add an online channel alongside.'
      : 'Khách vừa mua online vừa mua tại cửa hàng: cửa hàng nên có thêm kênh bán online đi kèm.';
  } else {
    goiY = en
      ? 'Few online shoppers buy this group online: the store location still matters most, so rank areas on the Analysis screen first.'
      : 'Ít khách mua nhóm này trên mạng: vị trí cửa hàng vẫn là yếu tố chính, nên xếp hạng khu vực ở màn Phân tích trước.';
  }
  return [
    {
      loai: 'so_lieu',
      text: en
        ? `${m.ty_le}% of online shoppers say they usually buy "${m.nhom}" online (E-commerce White Book ${m.nam}).`
        : `${m.ty_le}% người mua online cho biết thường mua nhóm "${m.nhom}" trên mạng (Sách trắng TMĐT ${m.nam}).`,
    },
    { loai: 'goi_y', text: goiY },
  ];
}

function cuaHangDaNang(nganh, cuaHang, lang) {
  const en = lang === 'en';
  const t = thongKeCuaHang(cuaHang, nganh.ma_nganh);
  if (!t) return [];
  const it = t.so < IT_DIEM;
  const out = [{
    loai: 'so_lieu',
    text: en
      ? `The MarLens map records ${fmtNumber(t.so)} stores of this industry in Đà Nẵng${!it && t.danMoiCuaHang ? `, i.e. ${fmtNumber(t.danMoiCuaHang)} residents per store` : ''}.`
      : `Bản đồ MarLens ghi nhận ${fmtNumber(t.so)} cửa hàng của ngành ở Đà Nẵng${!it && t.danMoiCuaHang ? `, bình quân ${fmtNumber(t.danMoiCuaHang)} dân một cửa hàng` : ''}.`,
  }];
  if (it) {
    out.push({
      loai: 'luu_y',
      text: en
        ? 'This is far below reality because open map data still misses many small shops, so it is not enough to tell which areas lack stores.'
        : 'Số này thấp hơn thực tế nhiều vì dữ liệu bản đồ mở còn thiếu cửa hàng nhỏ, nên chưa đủ để kết luận khu nào thiếu cửa hàng.',
    });
  } else if (t.xaChuaCo.length) {
    const top = t.xaChuaCo[0];
    out.push({
      loai: 'goi_y',
      text: en
        ? `${t.xaChuaCo.length} of ${t.soXaCoDan} populated wards have no store of this industry on the map; the most populous is ${top.ten} (${fmtNumber(top.dan_so)} residents). Survey these areas on the ground first.`
        : `${t.xaChuaCo.length}/${t.soXaCoDan} xã/phường có dân nhưng chưa có cửa hàng nào của ngành trên bản đồ; đông dân nhất là ${top.ten} (${fmtNumber(top.dan_so)} dân). Nên khảo sát thực tế các khu này trước.`,
    });
  }
  return out;
}

// Danh sách câu { loai: 'so_lieu' | 'goi_y' | 'luu_y', text } cho một ngành.
export function goiYNhaDauTu({ nganh, toanThiTruong, cuaHang }, lang = 'vi') {
  if (!nganh) return [];
  return [
    ...tangTruong(nganh, toanThiTruong, lang),
    ...muaOnline(nganh, lang),
    ...cuaHangDaNang(nganh, cuaHang, lang),
  ];
}
