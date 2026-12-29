import { fmtNumber } from '../../utils/format';

// Số tiền đồng: 299.000 đ
export const tien = (n) => `${fmtNumber(n ?? 0)} đ`;

export const TRANG_THAI = {
  cho_thanh_toan: { color: 'gold', text: ['Chờ thanh toán', 'Awaiting payment'] },
  da_thanh_toan: { color: 'green', text: ['Đã thanh toán (thử)', 'Paid (simulated)'] },
  that_bai: { color: 'red', text: ['Thất bại', 'Failed'] },
  da_huy: { color: 'default', text: ['Đã hủy', 'Cancelled'] },
};

export const CHU_KY = { thang: ['1 tháng', '1 month'], nam: ['1 năm', '1 year'] };
