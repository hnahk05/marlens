// Bộ nhận diện giao diện MarLens: một chỗ đặt màu, font, bo góc cho toàn bộ antd.
// Màu chủ đạo xanh đậm (tin cậy, hợp với bản đồ); màu nhấn cam lấy từ thang màu bản đồ
// (map/colors.js) để thẻ kết luận và bản đồ cùng một tông.
export const BRAND = {
  primary: '#1456c6',
  navy: '#0d2440',
  accent: '#f08c00',
  bg: '#f4f6fa',
  border: '#e4e8ef',
  text: '#1b2733',
  muted: '#64748b',
};

export const FONT = "'Be Vietnam Pro', 'Segoe UI', system-ui, -apple-system, Roboto, 'Helvetica Neue', Arial, sans-serif";

export const theme = {
  token: {
    colorPrimary: BRAND.primary,
    colorInfo: BRAND.primary,
    colorText: BRAND.text,
    colorTextSecondary: BRAND.muted,
    colorBorderSecondary: BRAND.border,
    fontFamily: FONT,
    fontSize: 14,
    borderRadius: 8,
    borderRadiusLG: 12,
  },
  components: {
    Card: { headerFontSize: 14, headerFontSizeSM: 14 },
    Table: { headerBg: '#f1f4f9', headerColor: BRAND.text, rowHoverBg: '#f3f7ff' },
    Menu: {
      darkItemBg: BRAND.navy,
      darkSubMenuItemBg: BRAND.navy,
      darkItemSelectedBg: 'rgba(255,255,255,.14)',
      darkItemSelectedColor: '#fff',
      darkItemColor: 'rgba(255,255,255,.72)',
      darkItemHoverBg: 'rgba(255,255,255,.08)',
      itemHeight: 44,
      itemBorderRadius: 8,
    },
    Button: { fontWeight: 500, primaryShadow: '0 2px 6px rgba(20,86,198,.25)' },
    Slider: { trackBg: BRAND.primary, trackHoverBg: '#0f47a8', handleColor: BRAND.primary },
  },
};
