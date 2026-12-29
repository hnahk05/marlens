import { useEffect, useMemo, useState } from 'react';
import {
  Alert, Button, Input, Table, Tag, Typography,
} from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { api } from '../../api/client';
import { saas } from '../../api/saas';
import PageHeader from '../../components/PageHeader';
import { noData, normalizeText } from '../../utils/format';
import { useLang } from '../../i18n/useLang';
import { term } from '../../i18n/terms';

// Màn hình Nguồn dữ liệu (TV5, GĐ3): bảng nguồn, kỳ số liệu và ghi chú của mọi lớp,
// đọc từ GET /api/sources (bảng nguon_du_lieu do scripts/load_data.py điền).
// Dùng để đối chiếu với nguồn, kỳ hiện trong bảng thông tin khu vực (tiêu chí 4, docs/checklist.md).

const muted = { fontSize: 12, color: 'var(--ml-text-3)' };
const orNoData = (v) => (v === null || v === undefined || v === '' ? null : v);

// Bảng nằm trong khung 360 px: gộp lớp, nguồn, ghi chú vào một cột để chữ không bị dồn hẹp,
// cột kỳ để riêng cho dễ đối chiếu.
const makeColumns = (lang, tr) => [
  {
    title: tr('Lớp dữ liệu · Nguồn', 'Data layer · Source'),
    dataIndex: 'lop',
    key: 'lop',
    render: (lop, r) => (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <strong>{orNoData(lop) ? term(lang, 'lop', lop, lop) : noData()}</strong>
        <span style={{ fontSize: 13 }}>
          <span style={{ color: 'var(--ml-text-2)' }}>{tr('Nguồn', 'Source')}: </span>
          {orNoData(r.nguon) ?? <span style={muted}>{noData()}</span>}
        </span>
        {orNoData(r.ghi_chu) && <span style={muted}>{term(lang, 'ghiChu', r.lop, r.ghi_chu)}</span>}
      </div>
    ),
  },
  {
    title: tr('Kỳ', 'Period'),
    dataIndex: 'ky',
    key: 'ky',
    width: 84,
    align: 'center',
    render: (v) => (orNoData(v) ? <Tag color="blue" style={{ marginInlineEnd: 0 }}>{v}</Tag> : <span style={muted}>{noData()}</span>),
  },
];

// Nguồn của màn Nhu cầu khách hàng online (file thi_truong_online.json, không nằm trong bảng
// nguon_du_lieu) và lý do MarLens không có điểm đánh giá cửa hàng.
function NguonOnline() {
  const { tr } = useLang();
  const [d, setD] = useState(null);
  const [coTrends, setCoTrends] = useState(false);
  useEffect(() => {
    let active = true;
    saas.nhuCauOnline().then((x) => { if (active) setD(x); }, () => {});
    saas.xuHuong().then((x) => { if (active) setCoTrends(Boolean(x.co_du_lieu)); }, () => {});
    return () => { active = false; };
  }, []);
  if (!d) return null;
  return (
    <div style={{ padding: '12px 14px', background: 'var(--ml-surface)', border: '1px solid var(--ml-line)', borderRadius: 'var(--ml-r-lg)' }}>
      <Typography.Title level={5} style={{ marginTop: 0 }}>
        {tr('Số liệu thị trường online (màn Online)', 'Online market figures (Online screen)')}
      </Typography.Title>
      <ul style={{ margin: '0 0 10px', paddingLeft: 18, fontSize: 13, lineHeight: 1.5 }}>
        {Object.entries(d.nguon).map(([k, s]) => (
          <li key={k}><a href={s.url} target="_blank" rel="noreferrer">{s.ten}</a></li>
        ))}
        {coTrends && <li>{tr(
          'Google Trends: file "Mức độ quan tâm theo thời gian" nhóm tải thủ công, đặt trong backend/app/thi_truong/google_trends/',
          'Google Trends: "Interest over time" files downloaded by the team, kept in backend/app/thi_truong/google_trends/',
        )}</li>}
      </ul>
      <p style={{ ...muted, margin: '0 0 8px' }}>{d.ghi_chu}</p>
      <strong style={{ fontSize: 13 }}>{tr('Vì sao chưa có điểm đánh giá, lượt review từng cửa hàng', 'Why there are no shop ratings or review counts')}</strong>
      <p style={{ fontSize: 13, color: 'var(--ml-text-2)', margin: '4px 0 0', lineHeight: 1.5 }}>{d.danh_gia_cua_hang}</p>
    </div>
  );
}

export default function NguonDuLieu() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [q, setQ] = useState('');
  const { lang, tr } = useLang();

  useEffect(() => {
    let cancelled = false;
    api.sources()
      .then((data) => {
        if (cancelled) return;
        // API không có khóa riêng: đánh số theo thứ tự trả về để làm rowKey
        setRows((Array.isArray(data) ? data : []).map((r, i) => ({ ...r, key: i })));
        setError('');
      })
      .catch((e) => {
        if (cancelled) return;
        setRows([]);
        setError([
          `Không tải được danh sách nguồn dữ liệu (${e.message}). Kiểm tra backend đang chạy ở cổng 8000.`,
          `Could not load data sources (${e.message}). Check that the backend is running on port 8000.`,
        ]);
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [reloadKey]);

  const reload = () => {
    setLoading(true);
    setReloadKey((k) => k + 1);
  };

  // Lọc không phân biệt dấu trên mọi cột (vd: "dan so" khớp "Dân số")
  const shown = useMemo(() => {
    const nq = normalizeText(q.trim());
    if (!nq) return rows;
    return rows.filter((r) => [r.lop, r.nguon, r.ky, r.ghi_chu]
      .some((v) => normalizeText(v).includes(nq)));
  }, [rows, q]);

  return (
    <div className="ml-stack">
      <PageHeader
        title={tr('Nguồn dữ liệu', 'Data sources')}
        extra={<Button size="small" icon={<ReloadOutlined />} onClick={reload} loading={loading}>{tr('Tải lại', 'Reload')}</Button>}
        sub={tr(
          `Mỗi lớp trên bản đồ ghi rõ nguồn và kỳ số liệu. Nguồn, kỳ của từng chỉ tiêu trong bảng thông tin khu vực (màn hình Bản đồ) lấy từ cùng các nguồn dưới đây. Giá trị thiếu hiện “${noData()}”, không tự điền 0.`,
          `Every map layer states its source and period. Indicator sources in the area details panel (Map screen) come from the same sources below. Missing values show “${noData()}”, never 0. Official source names are kept in Vietnamese.`,
        )}
      />

      {error && (
        <Alert
          type="error"
          showIcon
          title={tr(...error)}
          action={<Button size="small" onClick={reload}>{tr('Thử lại', 'Retry')}</Button>}
        />
      )}

      <Input
        allowClear
        placeholder={tr('Lọc theo lớp, nguồn, kỳ (có dấu hoặc không dấu)', 'Filter by layer, source, period')}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />

      <Table
        size="small"
        bordered
        columns={makeColumns(lang, tr)}
        dataSource={shown}
        loading={loading}
        pagination={false}
        locale={{ emptyText: error ? noData() : tr('Chưa có nguồn dữ liệu nào', 'No data sources yet') }}
      />

      {!loading && !error && (
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {shown.length === rows.length
            ? tr(`${rows.length} lớp dữ liệu`, `${rows.length} data layers`)
            : tr(`${shown.length}/${rows.length} lớp dữ liệu khớp bộ lọc`, `${shown.length}/${rows.length} layers match the filter`)}
          {' · '}{tr('MPI dùng để chọn khu vực ưu tiên khảo sát, không dự báo doanh thu.', 'MPI helps pick areas to survey first; it does not forecast revenue.')}
        </Typography.Text>
      )}

      <NguonOnline />
    </div>
  );
}
