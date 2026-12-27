import { fmtNumber } from '../utils/format';

// Tooltip dạng thẻ: tiêu đề + từng dòng (ô màu, tên, giá trị)
export function ChartTip({ active, payload, label, title, format, nameOf }) {
  if (!active || !payload?.length) return null;
  const head = title ? title(label, payload) : label;
  return (
    <div className="ml-chart-tip">
      {head != null && head !== '' && <div className="ml-chart-tip-title">{head}</div>}
      {payload.map((p) => (
        <div key={`${p.dataKey}-${p.name}`} className="ml-chart-tip-row">
          <i style={{ background: p.payload?.color ?? p.color ?? p.fill }} />
          <span>{nameOf ? nameOf(p.dataKey, p) : p.name}</span>
          <b>{format ? format(p.value, p) : fmtNumber(p.value)}</b>
        </div>
      ))}
    </div>
  );
}
