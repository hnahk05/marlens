import { api } from '../../api/client';

// Kiểu khu vực (cụm K-means, k = 5) của từng xã/phường: Map ma_xa -> kieu.
// Tải một lần cho cả phiên; lỗi thì lần sau tải lại.
let cache = null;

export function layKieuKhuVuc() {
  if (!cache) {
    cache = api.thiTruongPhanCum(5)
      .then((d) => new Map(d.xa.map((x) => [x.ma_xa, d.cum[x.cum]?.kieu])))
      .catch((e) => {
        cache = null;
        throw e;
      });
  }
  return cache;
}
