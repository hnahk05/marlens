import { classColors, NO_DATA } from '../map/colors';
import { useMapData } from '../map/MapDataContext';
import { fmtNumber } from '../utils/format';

// Chú giải đặt trên bản đồ (góc trên trái), chỉ hiện khi đang tô màu theo chỉ tiêu
export default function Legend() {
  const { legend } = useMapData();
  if (!legend) return null;

  const { breaks, title, unit, level } = legend;
  const colors = classColors(breaks.length + 1);
  const f = (n) => fmtNumber(n, 0);
  const label = (i) => {
    if (breaks.length === 0) return 'Tất cả khu vực có dữ liệu';
    if (i === 0) return `Dưới ${f(breaks[0])}`;
    if (i === breaks.length) return `Từ ${f(breaks[i - 1])} trở lên`;
    return `${f(breaks[i - 1])} đến dưới ${f(breaks[i])}`;
  };

  const row = { display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, lineHeight: '18px' };
  const box = (color) => ({ width: 16, height: 12, background: color, border: '1px solid rgba(0,0,0,.2)', flex: 'none' });

  return (
    <div
      style={{
        position: 'absolute', top: 12, left: 12, zIndex: 5, maxWidth: 230, padding: '8px 10px',
        background: 'rgba(255,255,255,.95)', borderRadius: 6, boxShadow: '0 1px 4px rgba(0,0,0,.3)',
      }}
    >
      <div style={{ fontWeight: 600, fontSize: 12, marginBottom: 4 }}>
        {title} ({unit})
        <div style={{ fontWeight: 400, color: '#8c8c8c' }}>{level === 'wards' ? 'Cấp xã/phường' : 'Cấp tỉnh'}</div>
      </div>
      {colors.map((c, i) => (
        <div key={c} style={row}><span style={box(c)} />{label(i)}</div>
      ))}
      <div style={row}><span style={box(NO_DATA)} />Chưa có dữ liệu</div>
    </div>
  );
}