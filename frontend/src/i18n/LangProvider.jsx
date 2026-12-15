import { useEffect, useMemo, useState } from 'react';
import { ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import enUS from 'antd/locale/en_US';
import { LangCtx } from './useLang';
import { theme } from '../theme';
import { setFormatLang } from '../utils/format';

const KEY = 'marlens:lang';

function initial() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'vi' || saved === 'en') return saved;
  } catch {
    /* trình duyệt chặn localStorage: dùng mặc định */
  }
  return 'vi';
}

// Giữ ngôn ngữ đang chọn (nhớ qua các lần mở) và đổi locale của antd theo.
export default function LangProvider({ children }) {
  const [lang, setLangState] = useState(initial);
  setFormatLang(lang); // đặt trước khi các màn hình con định dạng số

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = lang === 'en'
      ? 'MarLens – Vietnam market potential map'
      : 'MarLens – Bản đồ tiềm năng thị trường';
  }, [lang]);

  const value = useMemo(() => ({
    lang,
    setLang: (l) => {
      setLangState(l);
      try { localStorage.setItem(KEY, l); } catch { /* bỏ qua */ }
    },
    tr: (vi, en) => (lang === 'en' && en != null ? en : vi),
    tx: (p) => (Array.isArray(p) ? p[lang === 'en' && p[1] != null ? 1 : 0] : p),
  }), [lang]);

  return (
    <LangCtx.Provider value={value}>
      <ConfigProvider theme={theme} locale={lang === 'en' ? enUS : viVN}>
        {children}
      </ConfigProvider>
    </LangCtx.Provider>
  );
}
