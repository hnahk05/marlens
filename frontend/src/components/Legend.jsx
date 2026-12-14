import { classColors, NO_DATA } from '../map/colors';
import { useMapData } from '../map/useMapData';
import { fmtNumber } from '../utils/format';
import { useLang } from '../i18n/useLang';
import { term } from '../i18n/terms';

// Chú giải đặt trên bản đồ (góc trên trái), chỉ hiện khi đang tô màu theo chỉ tiêu
export default function Legend() {
  const { legend } = useMapData();
  const { lang, tr } = useLang();
  if (!legend) return null;

  const { breaks, title, unit, level, metric } = legend;
  const colors = classColors(breaks.length + 1);
  const f = (n) => fmtNumber(n, 0);
  const label = (i) => {
    if (breaks.length === 0) return tr('Tất cả khu vực có dữ liệu', 'All areas with data');
    if (i === 0) return tr(`Dưới ${f(breaks[0])}`, `Below ${f(breaks[0])}`);
    if (i === breaks.length) return tr(`Từ ${f(breaks[i - 1])} trở lên`, `${f(breaks[i - 1])} and above`);
    return tr(`${f(breaks[i - 1])} đến dưới ${f(breaks[i])}`, `${f(breaks[i - 1])} to under ${f(breaks[i])}`);
  };

  const row = { display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, lineHeight: '18px' };
  const box = (color) => ({ width: 16, height: 12, background: color, border: '1px solid rgba(0,0,0,.2)', flex: 'none' });

  return (
    <div className="ml-legend">
      <div style={{ fontWeight: 600, fontSize: 12, marginBottom: 4 }}>
        {term(lang, 'chiTieu', metric, title)} ({term(lang, 'donVi', unit, unit)})
        <div style={{ fontWeight: 400, color: '#8c8c8c' }}>{level === 'wards' ? tr('Cấp xã/phường', 'Commune/ward level') : tr('Cấp tỉnh', 'Province level')}</div>
      </div>
      {colors.map((c, i) => (
        <div key={c} style={row}><span style={box(c)} />{label(i)}</div>
      ))}
      <div style={row}><span style={box(NO_DATA)} />{tr('Chưa có dữ liệu', 'No data')}</div>
    </div>
  );
}