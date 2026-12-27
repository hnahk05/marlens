// Giao diện biểu đồ dùng chung (Recharts) cho mọi màn hình: trục, lưới, nhãn, thanh, tooltip, bảng màu.
// Theo quy ước: màu chuỗi cố định theo thực thể (không đổi khi lọc), chữ luôn dùng màu chữ,
// lưới mảnh và lặn, thanh mỏng bo 4px ở đầu dữ liệu, một trục y duy nhất.
import { COLORS, FONT } from '../theme';

// Bảng màu phân loại đã kiểm tra (độ tách màu cho người mù màu, độ sáng, độ bão hòa),
// dùng theo đúng thứ tự, không xoay vòng. Với biểu đồ chấm/bản đồ chỉ nên dùng 3 màu đầu.
export const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
export const OTHER = '#8a94a3';

// Thang một màu xanh (nhạt -> đậm) cho độ lớn; MUTED cho nhóm để tham khảo / ngữ cảnh
export const PRIMARY = '#1b64be';
export const PRIMARY_LIGHT = '#9dc8f7';
export const MUTED = '#c3ccd8';

export const INK = { text: COLORS.text, text2: COLORS.text2, text3: COLORS.text3 };
export const GRID = '#edf0f5';
export const AXIS_LINE = '#cfd6e0';

// Thuộc tính rải sẵn cho các thành phần Recharts
export const AXIS = { fontSize: 11, fill: INK.text2, fontFamily: FONT };
export const AXIS_DARK = { ...AXIS, fill: INK.text };
export const xAxisProps = { tick: AXIS, tickLine: false, axisLine: { stroke: AXIS_LINE } };
export const yAxisProps = { tick: AXIS, tickLine: false, axisLine: false };
export const gridProps = { stroke: GRID, strokeDasharray: '', vertical: false };
export const LABEL = { fontSize: 11, fill: INK.text2, fontFamily: FONT, fontWeight: 500 };
export const LABEL_STRONG = { ...LABEL, fill: INK.text, fontWeight: 600 };
export const cursorFill = { fill: 'rgba(27,100,190,.06)' };
export const legendProps = {
  iconType: 'square', iconSize: 9, itemSorter: null,
  wrapperStyle: { fontSize: 12, fontFamily: FONT, paddingTop: 4 },
};
// Thanh ngang: bo đầu phải; thanh đứng: bo đầu trên
export const BAR_H = { radius: [0, 4, 4, 0], maxBarSize: 16, isAnimationActive: false };
export const BAR_V = { radius: [4, 4, 0, 0], maxBarSize: 24, isAnimationActive: false };
// Vạch tham chiếu (trung vị, ngưỡng): nét đứt, màu chữ phụ
export const REF_LINE = { stroke: INK.text3, strokeDasharray: '6 4', strokeWidth: 1.5 };
