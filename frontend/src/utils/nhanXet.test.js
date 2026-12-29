import assert from 'node:assert/strict';
import test from 'node:test';
import { diemManhYeu, ketLuanSoSanh, ketLuanXepHang } from './nhanXet.js';

const trongSo = { dan_so: 0.25, mat_do: 0.25, so_diem_ban: 0.15, khoang_cach_buu_cuc: 0.2, so_doi_thu: 0.15 };

test('điểm mạnh/yếu bỏ qua chỉ tiêu trọng số 0 và chỉ tiêu thiếu', () => {
  const r = diemManhYeu(
    { dan_so: 0.9, mat_do: 0.7, so_diem_ban: 0.1, khoang_cach_buu_cuc: null, so_doi_thu: 0.95 },
    { ...trongSo, so_doi_thu: 0 },
  );
  assert.deepEqual(r.manh.map((x) => x.key), ['dan_so', 'mat_do']);
  assert.deepEqual(r.yeu.map((x) => x.key), ['so_diem_ban']);
});

test('kết luận xếp hạng: top 3 có điểm, điểm chung, bỏ qua khu vực thiếu dữ liệu', () => {
  const xepHang = [
    { ma: 'a', ten: 'A', mpi: 80.33, hang: 1, thanh_phan: { dan_so: 0.9, mat_do: 0.8, so_diem_ban: 0.3, khoang_cach_buu_cuc: 0.9, so_doi_thu: 0.5 } },
    { ma: 'b', ten: 'B', mpi: 75, hang: 2, thanh_phan: { dan_so: 0.7, mat_do: 0.9, so_diem_ban: 0.6, khoang_cach_buu_cuc: 0.8, so_doi_thu: 0.5 } },
    { ma: 'c', ten: 'C', mpi: 70, hang: 3, thanh_phan: { dan_so: 0.6, mat_do: 0.7, so_diem_ban: 0.7, khoang_cach_buu_cuc: 0.95, so_doi_thu: 0.5 } },
    { ma: 'd', ten: 'D', mpi: 60, hang: 4, thanh_phan: {} },
    { ma: 'e', ten: 'E', mpi: null, hang: null, thanh_phan: {} },
  ];
  const k = ketLuanXepHang({ tenNganh: 'Mỹ phẩm', xepHang, trongSo });
  assert.deepEqual(k.top.map((x) => x.ma), ['a', 'b', 'c']);
  assert.equal(k.danhSach, 'A (MPI 80,3), B (MPI 75) và C (MPI 70)');
  assert.equal(k.diemChung, 'Điểm chung: dân số đông, mật độ dân cao và gần bưu cục.');
  assert.match(k.luuY, /ít điểm bán lẻ/);
  assert.equal(k.thieu, 1);
  assert.equal(ketLuanXepHang({ xepHang: [{ mpi: null }], trongSo }), null);
});

test('so sánh: chọn khu vực MPI cao nhất, nêu lý do và điểm yếu', () => {
  const rows = [
    { ten: 'Ba Đình', mpi: 54.95, hang: 26, tongSoXa: 126, thanhPhan: { dan_so: 0.33, mat_do: 0.39, so_diem_ban: 0.27, khoang_cach_buu_cuc: 0.97, so_doi_thu: 0.89 } },
    { ten: 'Ngọc Hà', mpi: 65.89, hang: 11, tongSoXa: 126, thanhPhan: { dan_so: 0.49, mat_do: 0.63, so_diem_ban: 0.29, khoang_cach_buu_cuc: 0.97, so_doi_thu: 0.95 } },
  ];
  const k = ketLuanSoSanh(rows, 'Làm đẹp – mỹ phẩm');
  assert.equal(k.chon, 'Ngọc Hà');
  assert.equal(k.chiTiet, 'Ngọc Hà (hạng 11/126) xếp trên Ba Đình (hạng 26/126), chủ yếu nhờ dân số đông hơn và mật độ dân cao hơn.');
  assert.equal(k.luuY, 'Điểm cần khảo sát thêm ở Ngọc Hà: ít điểm bán lẻ.');
});

test('tiếng Anh: cùng số liệu, câu và định dạng số theo tiếng Anh', () => {
  const rows = [
    { ten: 'Ba Đình', mpi: 54.95, hang: 26, tongSoXa: 126, thanhPhan: { dan_so: 0.33, mat_do: 0.39, so_diem_ban: 0.27, khoang_cach_buu_cuc: 0.97, so_doi_thu: 0.89 } },
    { ten: 'Ngọc Hà', mpi: 65.89, hang: 11, tongSoXa: 126, thanhPhan: { dan_so: 0.49, mat_do: 0.63, so_diem_ban: 0.29, khoang_cach_buu_cuc: 0.97, so_doi_thu: 0.95 } },
  ];
  const k = ketLuanSoSanh(rows, 'Beauty – cosmetics', 'en');
  assert.equal(k.tieuDe, 'Survey Ngọc Hà first for Beauty – cosmetics');
  assert.equal(k.chiTiet, 'Ngọc Hà (rank 11/126) ranks above Ba Đình (rank 26/126), mainly thanks to a larger population and higher density.');
  const x = ketLuanXepHang({ xepHang: [{ ma: 'a', ten: 'A', mpi: 80.33, thanh_phan: {} }, { ma: 'b', ten: 'B', mpi: 75, thanh_phan: {} }], lang: 'en' });
  assert.equal(x.danhSach, 'A (MPI 80.3) and B (MPI 75)');
});

test('0 đối thủ ghi nhận: không coi là điểm mạnh, báo có thể thiếu dữ liệu', () => {
  const tp = { dan_so: 0.9, mat_do: 0.8, so_diem_ban: 0.7, khoang_cach_buu_cuc: 0.9, so_doi_thu: 1 };
  const r = diemManhYeu(tp, trongSo, 'vi', 0);
  assert.ok(!r.manh.some((x) => x.key === 'so_doi_thu'));
  assert.match(r.chuaRo[0].text, /chưa ghi nhận đối thủ/);
  // Có ghi nhận đối thủ (dù ít) thì vẫn là điểm mạnh như cũ
  assert.ok(diemManhYeu(tp, trongSo, 'vi', 2).manh.some((x) => x.key === 'so_doi_thu'));
  assert.deepEqual(diemManhYeu(tp, { ...trongSo, so_doi_thu: 0 }, 'vi', 0).chuaRo, []);

  const xep = (a, b) => ketLuanXepHang({
    trongSo,
    xepHang: [
      { ma: 'a', ten: 'A', mpi: 80, thanh_phan: tp, gia_tri: { so_doi_thu: a } },
      { ma: 'b', ten: 'B', mpi: 70, thanh_phan: tp, gia_tri: { so_doi_thu: b } },
    ],
  });
  assert.doesNotMatch(xep(0, 2).diemChung, /đối thủ/);
  assert.match(xep(0, 2).chuaRo, /^A: chưa ghi nhận đối thủ/);
  assert.match(xep(1, 2).diemChung, /ít đối thủ/);
  assert.equal(xep(1, 2).chuaRo, '');

  const s = ketLuanSoSanh([
    { ten: 'A', mpi: 80, thanhPhan: tp, so_doi_thu: 0 },
    { ten: 'B', mpi: 60, thanhPhan: { ...tp, dan_so: 0.3, so_doi_thu: 0.2 }, so_doi_thu: 8 },
  ]);
  assert.doesNotMatch(s.chiTiet, /ít đối thủ hơn/);
  assert.match(s.luuY, /chưa ghi nhận đối thủ/);
});

test('so sánh: chênh dưới 2 điểm thì coi là ngang; chưa có MPI thì không kết luận', () => {
  const k = ketLuanSoSanh([{ ten: 'A', mpi: 60, thanhPhan: {} }, { ten: 'B', mpi: 59.2, thanhPhan: {} }]);
  assert.equal(k.chon, null);
  assert.match(k.tieuDe, /gần tương đương/);
  assert.equal(ketLuanSoSanh([{ ten: 'A', mpi: null }, { ten: 'B', mpi: null }]), null);
  assert.equal(ketLuanSoSanh([{ ten: 'A', mpi: 50 }]), null);
});
