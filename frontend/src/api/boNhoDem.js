import { api } from './client';

// Bộ nhớ đệm cho các API ít đổi (danh mục ngành, MPI mặc định, thiếu cung): tải một lần mỗi
// khóa trong phiên, lỗi thì lần sau tải lại. Dùng cho thẻ khu vực (bấm nhiều xã liên tiếp).
const cache = new Map();

function nho(key, load) {
  if (!cache.has(key)) {
    cache.set(key, load().catch((e) => {
      cache.delete(key);
      throw e;
    }));
  }
  return cache.get(key);
}

export const layNganh = () => nho('nganh', () => api.nganh());

// MPI với trọng số mặc định của ngành: Map ma_xa -> { mpi, hang }, kèm tổng số xã có điểm
export const layMpiMacDinh = (nganh) => nho(`mpi:${nganh}`, () => api.mpi({ nganh }).then((d) => ({
  tong: d.xep_hang.filter((r) => r.hang != null).length,
  theoMa: new Map(d.xep_hang.map((r) => [r.ma, { mpi: r.mpi, hang: r.hang }])),
})));

// Thiếu cung của một nhóm nhu cầu: Map ma_xa -> dòng của /api/thi-truong/thieu-cung
export const layThieuCung = (nhom) => nho(`tc:${nhom}`, () => api.thiTruongThieuCung(nhom).then((d) => ({
  itDuLieu: d.it_du_lieu,
  theoMa: new Map(d.xa.map((x) => [x.ma_xa, x])),
})));
