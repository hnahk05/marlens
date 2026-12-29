// Sinh câu nhận xét từ kết quả MPI để người dùng đọc ra "nên khảo sát ở đâu, vì sao".
// Chỉ dùng dữ liệu API đã trả (thanh_phan, hang, mpi); không tự đặt thêm số liệu.
// thanh_phan đã chuẩn hóa 0–1 và đã đảo chiều cho chỉ tiêu "càng ít càng tốt"
// (đối thủ, khoảng cách bưu cục), nên ở mọi chỉ tiêu: giá trị cao = thuận lợi.
// Mọi hàm nhận thêm lang ('vi' mặc định | 'en') để câu đổi theo nút VI/EN.

const KEYS = ['dan_so', 'mat_do', 'so_diem_ban', 'khoang_cach_buu_cuc', 'so_doi_thu', 'suc_mua', 'so_diem_tham_quan'];

// Cách nói khi chỉ tiêu thuận lợi / bất lợi, và khi hơn / kém nơi khác.
const LOI = {
  vi: {
    dan_so: { manh: 'dân số đông', yeu: 'dân số ít', hon: 'dân số đông hơn' },
    mat_do: { manh: 'mật độ dân cao', yeu: 'mật độ dân thấp', hon: 'mật độ dân cao hơn' },
    so_diem_ban: { manh: 'nhiều điểm bán lẻ', yeu: 'ít điểm bán lẻ', hon: 'nhiều điểm bán lẻ hơn' },
    khoang_cach_buu_cuc: { manh: 'gần bưu cục', yeu: 'xa bưu cục', hon: 'gần bưu cục hơn' },
    so_doi_thu: { manh: 'ít đối thủ cùng ngành', yeu: 'nhiều đối thủ cùng ngành', hon: 'ít đối thủ hơn' },
    suc_mua: { manh: 'sức mua ước lượng cao', yeu: 'sức mua ước lượng thấp', hon: 'sức mua ước lượng cao hơn' },
    so_diem_tham_quan: { manh: 'nhiều điểm tham quan', yeu: 'ít điểm tham quan', hon: 'nhiều điểm tham quan hơn' },
  },
  en: {
    dan_so: { manh: 'large population', yeu: 'small population', hon: 'a larger population' },
    mat_do: { manh: 'high density', yeu: 'low density', hon: 'higher density' },
    so_diem_ban: { manh: 'many retail points', yeu: 'few retail points', hon: 'more retail points' },
    khoang_cach_buu_cuc: { manh: 'close to a post office', yeu: 'far from post offices', hon: 'a closer post office' },
    so_doi_thu: { manh: 'few same-industry competitors', yeu: 'many same-industry competitors', hon: 'fewer competitors' },
    suc_mua: { manh: 'high estimated spending power', yeu: 'low estimated spending power', hon: 'higher estimated spending power' },
    so_diem_tham_quan: { manh: 'many attractions', yeu: 'few attractions', hon: 'more attractions' },
  },
};

// 0 đối thủ nghĩa là OpenStreetMap chưa ghi điểm nào, có thể do thiếu dữ liệu. Không coi là điểm mạnh.
const CHUA_GHI_NHAN = {
  vi: 'chưa ghi nhận đối thủ trên bản đồ (có thể thiếu dữ liệu)',
  en: 'no competitors recorded on the map (data may be missing)',
};
const chuaGhiNhanDoiThu = (soDoiThu) => soDoiThu === 0;

export const MANH = 0.6; // thành phần từ mức này trở lên coi là điểm mạnh
export const YEU = 0.4; // dưới mức này coi là điểm yếu
const CHENH = 0.1; // chênh từ 0,1 (10% thang) mới coi là "hơn"
const NGANG = 2; // MPI chênh dưới 2 điểm coi như ngang nhau

const SO = {
  vi: new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }),
  en: new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }),
};
const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const L = (lang) => (lang === 'en' ? 'en' : 'vi');

function noi(ds, lang) {
  if (ds.length <= 1) return ds.join('');
  return `${ds.slice(0, -1).join(', ')} ${L(lang) === 'en' ? 'and' : 'và'} ${ds[ds.length - 1]}`;
}

// Chỉ xét chỉ tiêu có trọng số > 0 (trọng số 0 không ảnh hưởng MPI).
function dangXet(trongSo) {
  return KEYS.filter((k) => !trongSo || (trongSo[k] ?? 0) > 0);
}

/**
 * Điểm mạnh và điểm yếu của một khu vực: [{key, text}] sắp từ rõ nhất.
 * soDoiThu: số đối thủ gốc (chưa chuẩn hóa); bằng 0 thì chuyển sang chuaRo thay vì manh.
 */
export function diemManhYeu(thanhPhan, trongSo, lang, soDoiThu) {
  const loi = LOI[L(lang)];
  const ds = dangXet(trongSo).filter((k) => finite(thanhPhan?.[k]));
  const khongRo = (k) => k === 'so_doi_thu' && chuaGhiNhanDoiThu(soDoiThu);
  const manh = ds.filter((k) => thanhPhan[k] >= MANH && !khongRo(k)).sort((a, b) => thanhPhan[b] - thanhPhan[a]);
  const yeu = ds.filter((k) => thanhPhan[k] < YEU).sort((a, b) => thanhPhan[a] - thanhPhan[b]);
  return {
    manh: manh.map((key) => ({ key, text: loi[key].manh })),
    yeu: yeu.map((key) => ({ key, text: loi[key].yeu })),
    chuaRo: ds.filter(khongRo).map((key) => ({ key, text: CHUA_GHI_NHAN[L(lang)] })),
  };
}

/**
 * Kết luận cho bảng xếp hạng MPI (màn hình Phân tích).
 * Trả null khi chưa có khu vực nào đủ dữ liệu.
 */
export function ketLuanXepHang({
  tenNganh, xepHang, trongSo, soLuong = 3, lang,
}) {
  const en = L(lang) === 'en';
  const loi = LOI[L(lang)];
  const so = SO[L(lang)];
  const coDiem = (xepHang ?? []).filter((r) => finite(r.mpi));
  if (!coDiem.length) return null;
  const top = coDiem.slice(0, soLuong);
  const chuaRo = dangXet(trongSo).includes('so_doi_thu')
    ? top.filter((r) => chuaGhiNhanDoiThu(r.gia_tri?.so_doi_thu)) : [];
  // Điểm chung: mọi khu vực top đều mạnh ở chỉ tiêu đó.
  const chung = dangXet(trongSo).filter((k) => !(k === 'so_doi_thu' && chuaRo.length) && top.every((r) => finite(r.thanh_phan?.[k]) && r.thanh_phan[k] >= MANH));
  const canLuuY = dangXet(trongSo).filter((k) => top.some((r) => finite(r.thanh_phan?.[k]) && r.thanh_phan[k] < YEU));
  const danhSach = noi(top.map((r) => `${r.ten} (MPI ${so.format(r.mpi)})`), lang);
  const chungTxt = noi(chung.map((k) => loi[k].manh), lang);
  const luuYTxt = noi(canLuuY.map((k) => loi[k].yeu), lang);
  return {
    top: top.map((r) => ({ ma: r.ma, ten: r.ten, mpi: r.mpi, hang: r.hang })),
    tieuDe: en
      ? `${top.length} areas to survey first${tenNganh ? ` for ${tenNganh}` : ''}`
      : `${top.length} khu vực nên ưu tiên khảo sát${tenNganh ? ` cho ngành ${tenNganh}` : ''}`,
    danhSach,
    diemChung: chung.length ? (en ? `In common: ${chungTxt}.` : `Điểm chung: ${chungTxt}.`) : '',
    luuY: canLuuY.length
      ? (en ? `Check further: ${luuYTxt} in some of these areas.` : `Cần khảo sát thêm: ${luuYTxt} ở một số khu vực trong nhóm này.`)
      : '',
    chuaRo: chuaRo.length ? `${noi(chuaRo.map((r) => r.ten), lang)}: ${CHUA_GHI_NHAN[L(lang)]}.` : '',
    thieu: (xepHang?.length ?? 0) - coDiem.length,
  };
}

/**
 * Khuyến nghị khi so sánh 2–3 khu vực (màn hình So sánh).
 * rows: [{ten, mpi, hang, tongSoXa, thanhPhan, so_doi_thu}] theo thứ tự người dùng chọn.
 * Trả null khi chưa có MPI (chưa chọn ngành) hoặc dưới 2 khu vực có điểm.
 */
export function ketLuanSoSanh(rows, tenNganh, lang) {
  const en = L(lang) === 'en';
  const loi = LOI[L(lang)];
  const so = SO[L(lang)];
  const co = (rows ?? []).filter((r) => finite(r.mpi));
  if (co.length < 2) return null;
  const xep = [...co].sort((a, b) => b.mpi - a.mpi);
  const [nhat, nhi] = xep;
  const hang = (r) => (r.hang && r.tongSoXa
    ? `${en ? 'rank' : 'hạng'} ${r.hang}/${r.tongSoXa}`
    : `MPI ${so.format(r.mpi)}`);
  const nganh = tenNganh ? (en ? ` for ${tenNganh}` : ` cho ngành ${tenNganh}`) : '';

  if (nhat.mpi - nhi.mpi < NGANG) {
    const chenh = so.format(nhat.mpi - nhi.mpi);
    return {
      tieuDe: en
        ? `${nhat.ten} and ${nhi.ten} are about equal${nganh}`
        : `${nhat.ten} và ${nhi.ten} gần tương đương${nganh}`,
      chiTiet: en
        ? `MPI differs by ${chenh} points (${nhat.ten} ${hang(nhat)}, ${nhi.ten} ${hang(nhi)}); survey both.`
        : `MPI chênh ${chenh} điểm (${nhat.ten} ${hang(nhat)}, ${nhi.ten} ${hang(nhi)}), nên khảo sát cả hai.`,
      luuY: '',
      chon: null,
    };
  }

  const tp = (r, k) => r.thanhPhan?.[k];
  const khongRo = chuaGhiNhanDoiThu(nhat.so_doi_thu);
  const hon = KEYS.filter((k) => !(k === 'so_doi_thu' && khongRo) && finite(tp(nhat, k)) && finite(tp(nhi, k)) && tp(nhat, k) - tp(nhi, k) >= CHENH);
  const { yeu, chuaRo } = diemManhYeu(nhat.thanhPhan, undefined, lang, nhat.so_doi_thu);
  const canXem = [...yeu, ...chuaRo];
  const conLai = noi(xep.slice(1).map((r) => `${r.ten} (${hang(r)})`), lang);
  const honTxt = noi(hon.map((k) => loi[k].hon), lang);
  const yeuTxt = noi(canXem.map((x) => x.text), lang);
  return {
    tieuDe: en ? `Survey ${nhat.ten} first${nganh}` : `Nên ưu tiên khảo sát ${nhat.ten}${nganh}`,
    chiTiet: en
      ? `${nhat.ten} (${hang(nhat)}) ranks above ${conLai}${hon.length ? `, mainly thanks to ${honTxt}.` : '.'}`
      : `${nhat.ten} (${hang(nhat)}) xếp trên ${conLai}${hon.length ? `, chủ yếu nhờ ${honTxt}.` : '.'}`,
    luuY: canXem.length
      ? (en ? `To check at ${nhat.ten}: ${yeuTxt}.` : `Điểm cần khảo sát thêm ở ${nhat.ten}: ${yeuTxt}.`)
      : '',
    chon: nhat.ten,
  };
}
