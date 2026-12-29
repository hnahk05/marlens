import { useState } from 'react';
import { Alert, Button, Upload } from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { useLang } from '../../i18n/useLang';
import { fmtNumber, normalizeText } from '../../utils/format';
import { parseTrends } from '../../utils/csvNhuCau';
import { ChartTip } from '../../charts/ChartTip';
import {
  AXIS_DARK, BAR_H, MUTED, PRIMARY, SERIES, cursorFill, gridProps, legendProps, xAxisProps, yAxisProps,
} from '../../charts/chartTheme';

// Đọc file CSV người dùng tự tải từ Google Trends. MarLens không tự lấy dữ liệu Google Trends
// (không có API chính thức), file chỉ đọc trong trình duyệt, không gửi lên máy chủ.
const isDaNang = (s) => /da\s*nang/i.test(normalizeText(s));

export default function XuHuong() {
  const { tr } = useLang();
  const [file, setFile] = useState(null);
  const [trend, setTrend] = useState(null);
  const [error, setError] = useState('');

  const read = async (f) => {
    setError('');
    try {
      const t = parseTrends(await f.text());
      setTrend(t);
      setFile(f.name);
    } catch (e) {
      setTrend(null);
      setError(e.message);
    }
    return false;
  };

  const timeRows = trend?.kind === 'time'
    ? trend.rows.map((r) => Object.fromEntries([['x', r.x], ...trend.series.map((s, i) => [s, r.values[i]])]))
    : null;
  const regionRows = trend?.kind === 'region'
    ? trend.rows.filter((r) => r.values[0] != null).map((r) => ({ name: r.x, value: r.values[0] }))
      .sort((a, b) => b.value - a.value).slice(0, 15)
    : null;
  const dnRank = trend?.kind === 'region'
    ? trend.rows.filter((r) => r.values[0] != null).sort((a, b) => b.values[0] - a.values[0]).findIndex((r) => isDaNang(r.x)) + 1
    : 0;

  return (
    <div className="ml-stack">
      <div className="nco-card">
        <h3 className="nco-h3">{tr('Khách đang tìm gì trên mạng', 'What customers search for online')}</h3>
        <ol className="nco-steps">
          <li>{tr('Mở trang Google Trends, chọn quốc gia Việt Nam, khoảng thời gian (ví dụ 12 tháng qua).', 'Open Google Trends, choose Vietnam and a period (e.g. past 12 months).')}</li>
          <li>{tr('Nhập 1 đến 5 từ khóa của ngành, ví dụ "mỹ phẩm", "son môi", "kem chống nắng".', 'Enter 1 to 5 industry keywords, e.g. "mỹ phẩm", "son môi", "kem chống nắng".')}</li>
          <li>{tr('Ở khung "Mức độ quan tâm theo thời gian" hoặc "theo tiểu vùng", bấm nút tải xuống để lấy file CSV.', 'In "Interest over time" or "Interest by subregion", click download to get the CSV file.')}</li>
          <li>{tr('Chọn file đó ở nút bên dưới.', 'Choose that file below.')}</li>
        </ol>
        <Upload accept=".csv,text/csv" showUploadList={false} beforeUpload={read} maxCount={1}>
          <Button icon={<UploadOutlined />}>{tr('Chọn file CSV Google Trends', 'Choose a Google Trends CSV')}</Button>
        </Upload>
        {file && <span className="nco-file">{file}</span>}
        <p className="nco-note">{tr(
          'Số của Google Trends là mức quan tâm tương đối 0–100 (100 = cao nhất trong khoảng đã chọn), không phải số lượt tìm. File chỉ đọc trên máy bạn, không gửi lên máy chủ.',
          'Google Trends values are relative interest from 0 to 100 (100 = peak in the chosen range), not search counts. The file is read on your device only.',
        )}</p>
      </div>
      {error && <Alert type="error" showIcon title={error} />}

      {timeRows && (
        <div className="nco-card">
          <h3 className="nco-h3">{tr('Mức độ quan tâm theo thời gian', 'Interest over time')}</h3>
          <div style={{ height: 240 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={timeRows} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="x" {...xAxisProps} minTickGap={28} />
                <YAxis domain={[0, 100]} {...yAxisProps} />
                <Tooltip content={<ChartTip format={(v) => fmtNumber(v, 1)} />} />
                <Legend {...legendProps} />
                {trend.series.map((s, i) => (
                  <Line key={s} type="monotone" dataKey={s} stroke={SERIES[i % SERIES.length]} strokeWidth={2} dot={false} isAnimationActive={false} connectNulls />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="nco-note">{tr(
            'Dùng để chọn thời điểm chạy quảng cáo, nhập hàng: tháng nào đường đi lên là lúc khách quan tâm nhiều.',
            'Use it to time ads and stock: months where the line rises are when customers are most interested.',
          )}</p>
        </div>
      )}

      {regionRows && (
        <div className="nco-card">
          <h3 className="nco-h3">{tr(`Mức độ quan tâm theo tỉnh, thành: "${trend.series[0]}"`, `Interest by province: "${trend.series[0]}"`)}</h3>
          {dnRank > 0
            ? <p className="nco-take">{tr(`Đà Nẵng đứng thứ ${dnRank} trong ${trend.rows.filter((r) => r.values[0] != null).length} tỉnh, thành có số liệu.`, `Đà Nẵng ranks ${dnRank} of ${trend.rows.filter((r) => r.values[0] != null).length} provinces with data.`)}</p>
            : <p className="nco-note">{tr('File không có dòng Đà Nẵng.', 'The file has no Đà Nẵng row.')}</p>}
          <div style={{ height: regionRows.length * 26 + 16 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={regionRows} layout="vertical" margin={{ top: 4, right: 36, left: 0, bottom: 4 }} barCategoryGap={6}>
                <XAxis type="number" hide domain={[0, 100]} />
                <YAxis type="category" dataKey="name" width={130} tick={{ ...AXIS_DARK, fontSize: 12 }} axisLine={false} tickLine={false} interval={0} />
                <Tooltip cursor={cursorFill} content={<ChartTip format={(v) => fmtNumber(v)} nameOf={(k, p) => p.payload.name} title={() => null} />} />
                <Bar dataKey="value" {...BAR_H}>
                  {regionRows.map((r) => <Cell key={r.name} fill={isDaNang(r.name) ? PRIMARY : MUTED} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
