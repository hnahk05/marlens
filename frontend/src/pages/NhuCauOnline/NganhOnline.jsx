import { Alert, Select } from 'antd';
import {
  Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { useLang } from '../../i18n/useLang';
import { term } from '../../i18n/terms';
import { fmtNumber } from '../../utils/format';
import { ChartTip } from '../../charts/ChartTip';
import {
  AXIS_DARK, BAR_H, cursorFill, LABEL, MUTED, PRIMARY,
} from '../../charts/chartTheme';

// Số liệu thị trường online cả nước theo ngành (GET /api/nhu-cau-online), mỗi con số kèm nguồn.
function giaTri(c) {
  if (c.gia_tri_chu) return c.gia_tri_chu;
  return `${fmtNumber(c.gia_tri, 2)} ${c.don_vi}`;
}

function NguonLink({ id, nguon }) {
  const s = nguon[id];
  if (!s) return null;
  return <a href={s.url} target="_blank" rel="noreferrer">{s.ten}</a>;
}

export default function NganhOnline({ data, nganh, setNganh }) {
  const { tr, lang } = useLang();
  const n = data.nganh.find((x) => x.ma_nganh === nganh) ?? data.nganh[0];
  const tenNganh = (x) => term(lang, 'nganh', x.ma_nganh, x.ten);

  // Biểu đồ: các ngành có doanh số 4 sàn năm 2025 cùng nguồn (so_sanh = true)
  const rows = data.nganh.flatMap((x) => x.chi_so.filter((c) => c.so_sanh)
    .map((c) => ({ name: tenNganh(x), value: c.gia_tri, ma: x.ma_nganh })))
    .sort((a, b) => b.value - a.value);

  return (
    <div className="ml-stack">
      <div className="nco-kpis">
        {data.toan_thi_truong.map((c) => (
          <div key={c.ten} className="nco-kpi">
            <div className="nco-kpi-value">{fmtNumber(c.gia_tri, 1)}</div>
            <div className="nco-kpi-unit">{c.don_vi}</div>
            <div className="nco-kpi-label">
              {c.ten}{c.tang_truong != null && <b> · +{fmtNumber(c.tang_truong, 2)}%</b>}
            </div>
          </div>
        ))}
      </div>

      <div className="nco-card">
        <h3 className="nco-h3">{tr('Doanh số trên 4 sàn năm 2025 (tỷ đồng)', 'Sales on 4 platforms in 2025 (VND billion)')}</h3>
        <div style={{ height: rows.length * 34 + 16 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 64, left: 0, bottom: 4 }} barCategoryGap={8}>
              <XAxis type="number" hide />
              <YAxis type="category" dataKey="name" width={150} tick={{ ...AXIS_DARK, fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip cursor={cursorFill} content={<ChartTip format={(v) => `${fmtNumber(v)} ${tr('tỷ đồng', 'VND bn')}`} nameOf={(k, p) => p.payload.name} title={() => null} />} />
              <Bar dataKey="value" {...BAR_H}>
                {rows.map((r) => <Cell key={r.ma} fill={r.ma === n.ma_nganh ? PRIMARY : MUTED} />)}
                <LabelList dataKey="value" position="right" formatter={(v) => fmtNumber(v)} style={LABEL} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="nco-note">
          {tr('Thời trang: chỉ tính Thời trang nữ. Nguồn: ', 'Fashion: women\'s fashion only. Source: ')}
          <NguonLink id="metric_2025" nguon={data.nguon} />
        </p>
      </div>

      <div className="nco-card">
        <Select
          value={n.ma_nganh}
          onChange={setNganh}
          style={{ width: '100%', marginBottom: 10 }}
          aria-label={tr('Chọn ngành', 'Industry')}
          options={data.nganh.map((x) => ({ value: x.ma_nganh, label: tenNganh(x) }))}
        />
        <ul className="nco-figures">
          {n.chi_so.map((c) => (
            <li key={c.ten}>
              <div className="nco-fig-name">{c.ten}</div>
              <div className="nco-fig-value">
                {giaTri(c)}
                {c.tang_truong != null && <span className="nco-up">+{fmtNumber(c.tang_truong, 2)}%</span>}
              </div>
              <div className="nco-fig-src"><NguonLink id={c.nguon} nguon={data.nguon} /></div>
            </li>
          ))}
        </ul>
        {n.thieu && <Alert type="warning" showIcon title={n.thieu} style={{ marginTop: 8 }} />}
        <p className="nco-take"><b>{tr('Nhận định của nhóm: ', 'Team\'s reading: ')}</b>{n.nhan_xet}</p>
      </div>

      <Alert
        type="info"
        showIcon
        title={tr('Vì sao chưa có điểm đánh giá, lượt review từng cửa hàng', 'Why there are no shop ratings or review counts')}
        description={tr(
          'OpenStreetMap và Overture Maps (nguồn POI, công ty của MarLens) không có điểm đánh giá. Google Maps, Foody, các sàn có điểm đánh giá nhưng điều khoản không cho thu thập tự động, nên MarLens không lấy và không tự tạo số. Cách thay thế: shop dùng số liệu của chính mình ở thẻ "Đơn hàng", hoặc đọc file Google Trends ở thẻ "Xu hướng".',
          'OpenStreetMap and Overture Maps (MarLens\' POI and company sources) have no ratings. Google Maps, Foody and the marketplaces do, but their terms forbid automated collection, so MarLens neither collects nor invents them. Instead, shops can use their own figures in "Orders", or read a Google Trends file in "Trends".',
        )}
      />
      <p className="nco-note">{data.ghi_chu}</p>
    </div>
  );
}
