// Sinh câu nhận xét từ kết quả MPI để người dùng đọc ra "nên khảo sát ở đâu, vì sao".
// Chỉ dùng dữ liệu API đã trả (thanh_phan, hang, mpi); không tự đặt thêm số liệu.
// thanh_phan đã chuẩn hóa 0–1 và đã đảo chiều cho chỉ tiêu "càng ít càng tốt"
// (đối thủ, khoảng cách bưu cục), nên ở mọi chỉ tiêu: giá trị cao = thuận lợi.

const KEYS = ['dan_so', 'mat_do', 'so_diem_ban', 'khoang_cach_buu_cuc', 'so_doi_thu'];

// Cách nói khi chỉ tiêu thuận lợi / bất lợi, và khi hơn / kém nơi khác.
const LOI = {
  dan_so: { manh: 'dân số đông', yeu: 'dân số ít', hon: 'dân số đông hơn' },
  mat_do: { manh: 'mật độ dân cao', yeu: 'mật độ dân thấp', hon: 'mật độ dân cao hơn' },
  so_diem_ban: { manh: 'nhiều điểm bán lẻ', yeu: 'ít điểm bán lẻ', hon: 'nhiều điểm bán lẻ hơn' },
  khoang_cach_buu_cuc: { manh: 'gần bưu cục', yeu: 'xa bưu cục', hon: 'gần bưu cục hơn' },
  so_doi_thu: { manh: 'ít đối thủ cùng ngành', yeu: 'nhiều đối thủ cùng ngành', hon: 'ít đối thủ hơn' },
};

export const MANH = 0.6; // thành phần từ mức này trở lên coi là điểm mạnh
export const YEU = 0.4; // dưới mức này coi là điểm yếu
const CHENH = 0.1; // chênh từ 0,1 (10% thang) mới coi là "hơn"
const NGANG = 2; // MPI chênh dưới 2 điểm coi như ngang nhau

const so = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
const finite = (v) => typeof v === 'number' && Number.isFinite(v);

function noi(ds) {
  if (ds.length <= 1) return ds.join('');
  return `${ds.slice(0, -1).join(', ')} và ${ds[ds.length - 1]}`;
}

// Chỉ xét chỉ tiêu có trọng số > 0 (trọng số 0 không ảnh hưởng MPI).
function dangXet(trongSo) {
  return KEYS.filter((k) => !trongSo || (trongSo[k] ?? 0) > 0);
}

/** Điểm mạnh và điểm yếu của một khu vực: [{key, text}] sắp từ rõ nhất. */
export function diemManhYeu(thanhPhan, trongSo) {
  const ds = dangXet(trongSo).filter((k) => finite(thanhPhan?.[k]));
  const manh = ds.filter((k) => thanhPhan[k] >= MANH).sort((a, b) => thanhPhan[b] - thanhPhan[a]);
  const yeu = ds.filter((k) => thanhPhan[k] < YEU).sort((a, b) => thanhPhan[a] - thanhPhan[b]);
  return {
    manh: manh.map((key) => ({ key, text: LOI[key].manh })),
    yeu: yeu.map((key) => ({ key, text: LOI[key].yeu })),
  };
}

/**
 * Kết luận cho bảng xếp hạng MPI (màn hình Phân tích).
 * Trả null khi chưa có khu vực nào đủ dữ liệu.
 */
export function ketLuanXepHang({ tenNganh, xepHang, trongSo, soLuong = 3 }) {
  const coDiem = (xepHang ?? []).filter((r) => finite(r.mpi));
  if (!coDiem.length) return null;
  const top = coDiem.slice(0, soLuong);
  // Điểm mạnh chung: mọi khu vực top đều mạnh ở chỉ tiêu đó.
  const chung = dangXet(trongSo).filter((k) => top.every((r) => finite(r.thanh_phan?.[k]) && r.thanh_phan[k] >= MANH));
  const canLuuY = dangXet(trongSo).filter((k) => top.some((r) => finite(r.thanh_phan?.[k]) && r.thanh_phan[k] < YEU));
  return {
    top: top.map((r) => ({ ma: r.ma, ten: r.ten, mpi: r.mpi, hang: r.hang })),
    tieuDe: `${top.length} khu vực nên ưu tiên khảo sát${tenNganh ? ` cho ngành ${tenNganh}` : ''}`,
    danhSach: noi(top.map((r) => `${r.ten} (MPI ${so.format(r.mpi)})`)),
    diemChung: chung.length ? `Điểm chung: ${noi(chung.map((k) => LOI[k].manh))}.` : '',
    luuY: canLuuY.length ? `Cần khảo sát thêm: ${noi(canLuuY.map((k) => LOI[k].yeu))} ở một số khu vực trong nhóm này.` : '',
    thieu: (xepHang?.length ?? 0) - coDiem.length,
  };
}

/**
 * Khuyến nghị khi so sánh 2–3 khu vực (màn hình So sánh).
 * rows: [{ten, mpi, hang, tongSoXa, thanhPhan}] theo thứ tự người dùng chọn.
 * Trả null khi chưa có MPI (chưa chọn ngành) hoặc dưới 2 khu vực có điểm.
 */
export function ketLuanSoSanh(rows, tenNganh) {
  const co = (rows ?? []).filter((r) => finite(r.mpi));
  if (co.length < 2) return null;
  const xep = [...co].sort((a, b) => b.mpi - a.mpi);
  const [nhat, nhi] = xep;
  const hang = (r) => (r.hang && r.tongSoXa ? `hạng ${r.hang}/${r.tongSoXa}` : `MPI ${so.format(r.mpi)}`);
  const nganh = tenNganh ? ` cho ngành ${tenNganh}` : '';

  if (nhat.mpi - nhi.mpi < NGANG) {
    return {
      tieuDe: `${nhat.ten} và ${nhi.ten} gần tương đương${nganh}`,
      chiTiet: `MPI chênh ${so.format(nhat.mpi - nhi.mpi)} điểm (${nhat.ten} ${hang(nhat)}, ${nhi.ten} ${hang(nhi)}), nên khảo sát cả hai.`,
      luuY: '',
      chon: null,
    };
  }

  const tp = (r, k) => r.thanhPhan?.[k];
  const hon = KEYS.filter((k) => finite(tp(nhat, k)) && finite(tp(nhi, k)) && tp(nhat, k) - tp(nhi, k) >= CHENH);
  const { yeu } = diemManhYeu(nhat.thanhPhan);
  const conLai = xep.slice(1).map((r) => `${r.ten} (${hang(r)})`);
  return {
    tieuDe: `Nên ưu tiên khảo sát ${nhat.ten}${nganh}`,
    chiTiet: `${nhat.ten} (${hang(nhat)}) xếp trên ${noi(conLai)}`
      + (hon.length ? `, chủ yếu nhờ ${noi(hon.map((k) => LOI[k].hon))}.` : '.'),
    luuY: yeu.length ? `Điểm cần khảo sát thêm ở ${nhat.ten}: ${noi(yeu.map((x) => x.text))}.` : '',
    chon: nhat.ten,
  };
}
