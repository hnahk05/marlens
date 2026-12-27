// Bộ nhận diện giao diện MarLens: MỘT chỗ đặt màu, font, khoảng cách, bo góc, bóng đổ.
// - antd đọc `theme` (qua ConfigProvider trong i18n/LangProvider.jsx).
// - CSS đọc các biến --ml-* do applyCssVars() ghi lên :root (gọi trong main.jsx),
//   nên index.css và CSS từng màn hình không tự đặt mã màu.
// Khung giao diện trung tính (trắng, xám xanh) với một màu nhấn xanh; màu đậm để dành cho
// dữ liệu trên bản đồ (map/colors.js) và biểu đồ (charts/chartTheme.js).

export const COLORS = {
  // Thương hiệu
  primary: '#1b64be',
  primaryHover: '#1757ac',
  primaryActive: '#0f4a96',
  primarySoft: '#eaf2fd',
  primaryLine: '#b6d5f8',
  navy: '#0c1d36',
  navy2: '#13294a',
  accent: '#f08c00',
  // Nền và đường kẻ
  bg: '#f3f5f9',
  surface: '#ffffff',
  surface2: '#f7f9fc',
  line: '#e3e8ef',
  lineSoft: '#eef1f6',
  // Chữ
  text: '#0f1b2d',
  text2: '#475467',
  text3: '#7a8699',
  textOnDark: '#e9eef7',
  textOnDark2: '#93a3bd',
  // Trạng thái (chỉ dùng kèm biểu tượng + chữ, không dùng làm màu chuỗi dữ liệu)
  success: '#1f7a3a',
  successSoft: '#ecf8f0',
  warning: '#9a5b00',
  warningSoft: '#fff6e5',
  danger: '#c0302f',
  dangerSoft: '#fdeeee',
};

// Thang khoảng cách 4px và bo góc
export const SPACE = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32 };
export const RADIUS = { sm: 6, md: 8, lg: 12, xl: 16, pill: 999 };

// Thang chữ: 11 nhãn phụ · 12 chú thích · 13 nội dung khung · 14 nội dung · 16 tiêu đề thẻ · 20 tiêu đề màn · 26 số lớn
export const FONT = "'Be Vietnam Pro', 'Segoe UI', system-ui, -apple-system, Roboto, 'Helvetica Neue', Arial, sans-serif";
export const FS = { xxs: 11, xs: 12, sm: 13, md: 14, lg: 16, xl: 20, xxl: 26 };

export const SHADOW = {
  xs: '0 1px 2px rgba(15,27,45,.05)',
  sm: '0 1px 2px rgba(15,27,45,.04), 0 2px 6px rgba(15,27,45,.05)',
  md: '0 4px 16px rgba(15,27,45,.10)',
  lg: '0 12px 32px rgba(15,27,45,.16)',
};

// Kích thước khung ứng dụng (dùng cả trong AppLayout.jsx)
export const LAYOUT = {
  rail: 76, // thanh điều hướng dạng cột biểu tượng
  panel: 380,
  panelWide: 460,
  tabBar: 60, // thanh tab dưới cùng trên điện thoại
};

// Giữ tên cũ BRAND cho mã đang dùng (Logo...)
export const BRAND = {
  primary: COLORS.primary,
  navy: COLORS.navy,
  accent: COLORS.accent,
  bg: COLORS.bg,
  border: COLORS.line,
  text: COLORS.text,
  muted: COLORS.text2,
};

// Ghi token ra biến CSS --ml-* trên :root
export function applyCssVars(root = document.documentElement) {
  const kebab = (s) => s.replace(/[A-Z0-9]/g, (m) => `-${m.toLowerCase()}`);
  Object.entries(COLORS).forEach(([k, v]) => root.style.setProperty(`--ml-${kebab(k)}`, v));
  Object.entries(SPACE).forEach(([k, v]) => root.style.setProperty(`--ml-sp-${k}`, `${v}px`));
  Object.entries(RADIUS).forEach(([k, v]) => root.style.setProperty(`--ml-r-${k}`, `${v}px`));
  Object.entries(FS).forEach(([k, v]) => root.style.setProperty(`--fs-${k}`, `${v}px`));
  Object.entries(SHADOW).forEach(([k, v]) => root.style.setProperty(`--ml-shadow-${k}`, v));
  root.style.setProperty('--ml-font', FONT);
  root.style.setProperty('--ml-rail', `${LAYOUT.rail}px`);
}

export const theme = {
  token: {
    colorPrimary: COLORS.primary,
    colorInfo: COLORS.primary,
    colorLink: COLORS.primary,
    colorSuccess: '#2f9e44',
    colorWarning: '#f08c00',
    colorError: '#d63a3a',
    colorText: COLORS.text,
    colorTextSecondary: COLORS.text2,
    colorTextTertiary: COLORS.text3,
    colorTextQuaternary: '#a3adbb',
    colorBorder: '#d5dce6',
    colorBorderSecondary: COLORS.line,
    colorBgLayout: COLORS.bg,
    colorFillSecondary: '#eef2f7',
    colorFillTertiary: '#f3f5f9',
    colorFillQuaternary: '#f7f9fc',
    fontFamily: FONT,
    fontSize: 14,
    fontSizeSM: 12,
    borderRadius: RADIUS.md,
    borderRadiusSM: RADIUS.sm,
    borderRadiusLG: RADIUS.lg,
    controlHeight: 34,
    controlHeightSM: 26,
    boxShadow: SHADOW.md,
    boxShadowSecondary: SHADOW.lg,
    motionDurationMid: '0.18s',
  },
  components: {
    Card: {
      headerFontSize: 14,
      headerFontSizeSM: 13,
      headerHeightSM: 42,
      paddingSM: 14,
      colorBorderSecondary: COLORS.line,
    },
    Table: {
      headerBg: COLORS.surface2,
      headerColor: COLORS.text2,
      headerSplitColor: 'transparent',
      rowHoverBg: '#f4f8fe',
      borderColor: COLORS.lineSoft,
      cellPaddingBlockSM: 7,
      cellFontSizeSM: 13,
    },
    Menu: {
      itemBg: 'transparent',
      itemColor: COLORS.text2,
      itemHoverBg: '#eef2f7',
      itemSelectedBg: COLORS.primarySoft,
      itemSelectedColor: COLORS.primary,
      itemHeight: 44,
      itemBorderRadius: RADIUS.md,
      activeBarBorderWidth: 0,
    },
    Segmented: {
      trackBg: '#eef2f7',
      itemSelectedColor: COLORS.text,
      itemColor: COLORS.text2,
      itemHoverColor: COLORS.text,
      borderRadius: RADIUS.md,
      borderRadiusSM: RADIUS.sm,
    },
    Button: {
      fontWeight: 500,
      primaryShadow: '0 1px 2px rgba(27,100,190,.25)',
      defaultShadow: 'none',
    },
    Select: { optionSelectedBg: COLORS.primarySoft, optionSelectedFontWeight: 600 },
    Slider: {
      railBg: '#e6ebf2',
      railHoverBg: '#dbe2ec',
      trackBg: COLORS.primary,
      trackHoverBg: COLORS.primaryHover,
      handleColor: COLORS.primary,
      handleActiveColor: COLORS.primaryHover,
      dotActiveBorderColor: COLORS.primary,
    },
    Tag: { defaultBg: COLORS.surface2, defaultColor: COLORS.text2 },
    Alert: { withDescriptionPadding: '12px 14px' },
    Tooltip: { colorBgSpotlight: COLORS.navy },
    Modal: { titleFontSize: 17 },
    Checkbox: { borderRadiusSM: 4 },
  },
};
