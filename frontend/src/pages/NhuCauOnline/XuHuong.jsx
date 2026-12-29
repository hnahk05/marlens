import { useMemo } from 'react';
import { Select, Table } from 'antd';
import {
  CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { useLang } from '../../i18n/useLang';
import { term } from '../../i18n/terms';
import { fmtNumber } from '../../utils/format';
import { ChartTip } from '../../charts/ChartTip';
import {
  SERIES, gridProps, legendProps, xAxisProps, yAxisProps,
} from '../../charts/chartTheme';

// Chỉ số Google Trends (0–100) nhóm đã tải sẵn từ trang Google Trends (GET /api/nhu-cau-online/xu-huong).
// Giữ nguyên số Google công bố; bảng so sánh là trung bình 12 tháng gần nhất với 12 tháng trước đó.

const ngayVN = (iso) => (iso ? iso.split('-').reverse().join('/') : '');

function BieuDo({ bo }) {
  const rows = useMemo(() => bo.diem.map((p) => Object.fromEntries([
    ['x', p.ngay], ...bo.tu_khoa.map((k, i) => [k, p.gia_tri[i]]),
  ])), [bo]);
  return (
    <div style={{ height: 240 }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid {...gridProps} />
          <XAxis dataKey="x" {...xAxisProps} minTickGap={36} tickFormatter={(v) => v.slice(0, 7).split('-').reverse().join('/')} />
          <YAxis domain={[0, 100]} {...yAxisProps} />
          <Tooltip content={<ChartTip format={(v) => fmtNumber(v)} title={(l) => ngayVN(l)} />} />
          <Legend {...legendProps} />
          {bo.tu_khoa.map((k, i) => (
            <Line key={k} type="monotone" dataKey={k} stroke={SERIES[i % SERIES.length]} strokeWidth={2} dot={false} isAnimationActive={false} connectNulls />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function BangTomTat({ bo }) {
  const { tr } = useLang();
  if (!bo.tom_tat?.length) return null;
  return (
    <Table
      size="small"
      pagination={false}
      rowKey="tu_khoa"
      dataSource={bo.tom_tat}
      style={{ marginTop: 10 }}
      columns={[
        { title: tr('Từ khóa', 'Keyword'), dataIndex: 'tu_khoa' },
        { title: tr('TB 12 tháng trước', 'Prior 12-mo avg'), dataIndex: 'tb_12_thang_truoc', align: 'right', render: (v) => fmtNumber(v, 1) },
        { title: tr('TB 12 tháng gần nhất', 'Last 12-mo avg'), dataIndex: 'tb_12_thang_gan', align: 'right', render: (v) => fmtNumber(v, 1) },
        {
          title: tr('Thay đổi', 'Change'),
          dataIndex: 'thay_doi_pct',
          align: 'right',
          render: (v) => (v == null ? '–' : (
            <span style={{ color: v >= 0 ? 'var(--ml-success)' : 'var(--ml-danger)', fontWeight: 600 }}>
              {v > 0 ? '+' : ''}{fmtNumber(v, 1)}%
            </span>
          )),
        },
      ]}
    />
  );
}

function NguonTrends({ xuHuong, bo }) {
  const { tr } = useLang();
  return (
    <p className="nco-note">
      {tr('Nguồn: ', 'Source: ')}
      <a href="https://trends.google.com/trends/" target="_blank" rel="noreferrer">Google Trends</a>
      {tr(
        `, mức độ quan tâm theo thời gian${bo.khu_vuc ? `, khu vực ${bo.khu_vuc}` : ''}, từ ${ngayVN(bo.tu_ngay)} đến ${ngayVN(bo.den_ngay)}`,
        `, interest over time${bo.khu_vuc ? `, region ${bo.khu_vuc}` : ''}, ${ngayVN(bo.tu_ngay)} to ${ngayVN(bo.den_ngay)}`,
      )}
      {xuHuong.ngay_tai && tr(`, lấy ngày ${ngayVN(xuHuong.ngay_tai)}`, `, retrieved ${ngayVN(xuHuong.ngay_tai)}`)}
      {tr(
        '. Chỉ số 0–100 do Google tính: 100 là lúc từ khóa được tìm nhiều nhất trong khoảng này, không phải số lượt tìm. Ô "<1" hiện là 0.',
        '. Google\'s 0–100 index: 100 is peak search interest in this period, not a search count. "<1" is shown as 0.',
      )}
    </p>
  );
}

export default function XuHuong({ xuHuong, nganh, setNganh }) {
  const { tr, lang } = useLang();
  const ds = xuHuong.nganh;
  const bo = ds.find((x) => x.ma_nganh === nganh) ?? ds[0];
  const ss = xuHuong.so_sanh_nganh;

  return (
    <div className="ml-stack">
      {ss && (
        <div className="nco-card">
          <h3 className="nco-h3">{tr('So sánh mức quan tâm giữa các ngành', 'Search interest across industries')}</h3>
          <p className="nco-p">{tr(
            'Các từ khóa trong cùng một lần tải nên dùng chung thang 0–100: đường cao hơn là được tìm nhiều hơn.',
            'Keywords from one download share the 0–100 scale: a higher line means more searches.',
          )}</p>
          <BieuDo bo={ss} />
          <BangTomTat bo={ss} />
          <NguonTrends xuHuong={xuHuong} bo={ss} />
        </div>
      )}

      {bo && (
        <div className="nco-card">
          <Select
            value={bo.ma_nganh}
            onChange={setNganh}
            style={{ width: '100%', marginBottom: 10 }}
            aria-label={tr('Chọn ngành', 'Industry')}
            options={ds.map((x) => ({ value: x.ma_nganh, label: term(lang, 'nganh', x.ma_nganh, x.ten) }))}
          />
          <h3 className="nco-h3">{tr('Khách tìm gì trên Google theo thời gian', 'What people search on Google over time')}</h3>
          <BieuDo bo={bo} />
          <BangTomTat bo={bo} />
          <NguonTrends xuHuong={xuHuong} bo={bo} />
        </div>
      )}
    </div>
  );
}
