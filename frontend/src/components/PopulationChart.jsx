import {
  Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { fmtNumber } from '../utils/format';

// rows = [{ name, value }]; phần tử đầu là khu vực đang chọn, phần tử sau là mức trung bình
export default function PopulationChart({ rows }) {
  return (
    <div style={{ height: 170, marginTop: 8 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <XAxis dataKey="name" tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 11 }} width={56} tickFormatter={(v) => fmtNumber(v)} />
          <Tooltip formatter={(v) => [fmtNumber(v), 'Dân số']} />
          <Bar dataKey="value" isAnimationActive={false}>
            {rows.map((r, i) => <Cell key={r.name} fill={i === 0 ? '#e31a1c' : '#9aa0a6'} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}