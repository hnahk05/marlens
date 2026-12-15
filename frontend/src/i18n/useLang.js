import { createContext, useContext } from 'react';

// Ngôn ngữ giao diện (vi | en). Tách khỏi LangProvider.jsx để file component chỉ export
// component (quy tắc react-refresh/only-export-components), giống map/useMap.js.
// tr('tiếng Việt', 'English') trả câu theo ngôn ngữ đang chọn; tiếng Việt viết ngay
// trong code nên đọc code vẫn hiểu, không phải tra bảng khóa.
// tx(['câu Việt', 'English']) dùng cho câu đã lưu sẵn cả hai bản (thông báo trong state).
const fallback = {
  lang: 'vi', setLang: () => {}, tr: (vi) => vi, tx: (p) => (Array.isArray(p) ? p[0] : p),
};

export const LangCtx = createContext(fallback);
export const useLang = () => useContext(LangCtx);
