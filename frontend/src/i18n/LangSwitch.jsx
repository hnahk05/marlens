import { Segmented } from 'antd';
import { useLang } from './useLang';

// Nút nhỏ đổi ngôn ngữ VI / EN
export default function LangSwitch({ className, style }) {
  const { lang, setLang } = useLang();
  return (
    <Segmented
      size="small"
      className={className}
      style={style}
      value={lang}
      onChange={setLang}
      aria-label="Ngôn ngữ / Language"
      options={[
        { label: 'VI', value: 'vi', title: 'Tiếng Việt' },
        { label: 'EN', value: 'en', title: 'English' },
      ]}
    />
  );
}
