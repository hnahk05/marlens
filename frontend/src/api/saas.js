import { BASE } from './client';

// Gói dịch vụ, tài khoản, thanh toán thử và nhu cầu online (backend/app/routers/tai_khoan.py,
// bao_cao.py, nhu_cau_online.py). Token phiên gửi qua header Authorization: Bearer.

async function call(path, { token, method = 'GET', body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${BASE}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  if (!res.ok) {
    let detail = '';
    try {
      const data = await res.json();
      if (typeof data.detail === 'string') detail = data.detail;
      else if (Array.isArray(data.detail)) detail = data.detail.map((d) => d.msg).join('; ');
    } catch { /* không có JSON */ }
    const err = new Error(detail || `API ${res.status}: ${path}`);
    err.status = res.status;
    err.detail = detail;
    throw err;
  }
  return res;
}

const json = (path, opts) => call(path, opts).then((r) => r.json());

// Tải file từ API (có token) rồi cho trình duyệt lưu, tên file lấy từ Content-Disposition
async function download(path, token, fallbackName) {
  const res = await call(path, { token });
  const blob = await res.blob();
  const m = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = m?.[1] ?? fallbackName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const saas = {
  bangGia: () => json('/goi'),
  tinhTien: (goi, chuKy, ma) => {
    const qs = new URLSearchParams({ goi, chu_ky: chuKy });
    if (ma) qs.set('ma_khuyen_mai', ma);
    return json(`/goi/tinh-tien?${qs}`);
  },
  dangKy: (body) => json('/tai-khoan/dang-ky', { method: 'POST', body }),
  dangNhap: (body) => json('/tai-khoan/dang-nhap', { method: 'POST', body }),
  dangXuat: (token) => json('/tai-khoan/dang-xuat', { method: 'POST', token }),
  toi: (token) => json('/tai-khoan/toi', { token }),
  veMienPhi: (token) => json('/tai-khoan/ve-mien-phi', { method: 'POST', token }),
  taoDon: (token, body) => json('/don-hang', { method: 'POST', token, body }),
  dsDon: (token) => json('/don-hang', { token }),
  thanhToan: (token, maDon, body) => json(`/don-hang/${encodeURIComponent(maDon)}/thanh-toan`, { method: 'POST', token, body }),
  huyDon: (token, maDon) => json(`/don-hang/${encodeURIComponent(maDon)}/huy`, { method: 'POST', token }),
  thongKe: () => json('/saas/thong-ke'),
  xuatMpi: (token, nganh) => download(`/bao-cao/mpi.csv?nganh=${encodeURIComponent(nganh)}`, token, `marlens-mpi-${nganh}.csv`),
  nhuCauOnline: () => json('/nhu-cau-online'),
  cuaHang: () => json('/nhu-cau-online/cua-hang?ma_tinh=48'),
  xuHuong: () => json('/nhu-cau-online/xu-huong'),
};
