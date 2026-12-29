import { Popover, Select } from 'antd';
import { InfoCircleOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import {
  Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { useLang } from '../../i18n/useLang';
import { term } from '../../i18n/terms';
import { fmtNumber } from '../../utils/format';
import { goiYNhaDauTu } from '../../utils/goiYOnline';
import { ChartTip } from '../../charts/ChartTip';
import {
  AXIS_DARK, BAR_H, cursorFill, LABEL, MUTED, PRIMARY,
} from '../../charts/chartTheme';

// Số liệu thị trường online cả nước theo ngành (GET /api/nhu-cau-online), mỗi con số kèm nguồn,
// và gợi ý cho nhà đầu tư rút trực tiếp từ các số đó cùng số cửa hàng ở Đà Nẵng.
function giaTri(c) {
  if (c.gia_tri_chu) return c.gia_tri_chu;
  return `${fmtNumber(c.gia_tri, 2)} ${c.don_vi}`;
}

export function NguonLink({ id, nguon }) {
  const s = nguon[id];
  if (!s) return null;
  return <a href={s.url} target="_blank" rel="noreferrer">{s.ten}</a>;
}

export function NganhSelect({ data, nganh, setNganh }) {
  const { tr, lang } = useLang();
  return (
    <Select
      value={nganh}
      onChange={setNganh}
      style={{ width: '100%', marginBottom: 10 }}
      aria-label={tr('Chọn ngành', 'Industry')}
      options={data.nganh.map((x) => ({ value: x.ma_nganh, label: term(lang, 'nganh', x.ma_nganh, x.ten) }))}
    />
  );
}

export function DanhGiaInfo({ text }) {
  const { tr } = useLang();
  return (
    <Popover
      trigger={['hover', 'click']}
      placement="topLeft"
      content={(
        <div style={{ maxWidth: 280, fontSize: 12.5, lineHeight: 1.5 }}>
          <p style={{ margin: '0 0 6px' }}>{text}</p>
          <Link to="/nguon-du-lieu">{tr('Xem ở màn Nguồn dữ liệu', 'See the Data sources screen')}</Link>
        </div>
      )}
    >
      <button type="button" className="nco-info" aria-label={tr('Vì sao không có điểm đánh giá cửa hàng', 'Why there are no shop ratings')}>
        <InfoCircleOutlined />
        <span>{tr('Điểm đánh giá cửa hàng', 'Shop ratings')}</span>
      </button>
    </Popover>
  );
}

export default function NganhOnline({
  data, cuaHang, nganh, setNganh,
}) {
  const { tr, lang } = useLang();
  const n = data.nganh.find((x) => x.ma_nganh === nganh) ?? data.nganh[0];
  const tenNganh = (x) => term(lang, 'nganh', x.ma_nganh, x.ten);
  const goiY = goiYNhaDauTu({ nganh: n, toanThiTruong: data.toan_thi_truong, cuaHang }, lang);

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
        <NganhSelect data={data} nganh={n.ma_nganh} setNganh={setNganh} />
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
        {n.thieu && <p className="nco-note">{n.thieu}</p>}
      </div>

      {goiY.length > 0 && (
        <div className="nco-card nco-advice">
          <h3 className="nco-h3">{tr(`Gợi ý cho nhà đầu tư: ${tenNganh(n)}`, `For investors: ${tenNganh(n)}`)}</h3>
          <ul className="nco-advice-list">
            {goiY.map((g) => <li key={g.text} className={`nco-advice-${g.loai}`}>{g.text}</li>)}
          </ul>
          <p className="nco-note">{tr(
            'Rút trực tiếp từ các số ở trên và số cửa hàng đếm được trên bản đồ MarLens (OpenStreetMap, Overture Maps); không dùng số ước tính.',
            'Drawn directly from the figures above and store counts on the MarLens map (OpenStreetMap, Overture Maps); no estimates are used.',
          )}</p>
        </div>
      )}

      <p className="nco-note">
        {data.ghi_chu}{' '}
        <DanhGiaInfo text={data.danh_gia_cua_hang} />
      </p>
    </div>
  );
}
