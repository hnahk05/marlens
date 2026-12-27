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

  const { breaks, title, unit, metric } = legend;
  const colors = classColors(breaks.length + 1);
  const f = (n) => fmtNumber(n, 0);
  const label = (i) => {
    if (breaks.length === 0) return tr('Tất cả khu vực có dữ liệu', 'All areas with data');
    if (i === 0) return tr(`Dưới ${f(breaks[0])}`, `Below ${f(breaks[0])}`);
    if (i === breaks.length) return tr(`Từ ${f(breaks[i - 1])} trở lên`, `${f(breaks[i - 1])} and above`);
    return tr(`${f(breaks[i - 1])} đến dưới ${f(breaks[i])}`, `${f(breaks[i - 1])} to under ${f(breaks[i])}`);
  };

  return (
    <div className="ml-legend">
      <div className="ml-legend-title">
        {term(lang, 'chiTieu', metric, title)} ({term(lang, 'donVi', unit, unit)})
      </div>
      <div className="ml-legend-sub">{tr('Theo xã/phường', 'By commune/ward')}</div>
      <div className="ml-legend-bar" aria-hidden="true">
        {colors.map((c) => <span key={c} style={{ background: c }} />)}
      </div>
      <div className="ml-legend-rows">
        {colors.map((c, i) => (
          <div key={c} className="ml-legend-row"><i style={{ background: c }} />{label(i)}</div>
        ))}
        <div className="ml-legend-row"><i className="is-nodata" style={{ background: NO_DATA }} />{tr('Chưa có dữ liệu', 'No data')}</div>
      </div>
    </div>
  );
}
