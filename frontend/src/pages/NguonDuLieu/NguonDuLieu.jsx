import { useEffect, useMemo, useState } from 'react';
import {
  Alert, Button, Input, Table, Tag, Typography,
} from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { api } from '../../api/client';
import { NO_DATA_TEXT, normalizeText } from '../../utils/format';

// Màn hình Nguồn dữ liệu (TV5, GĐ3): bảng nguồn, kỳ số liệu và ghi chú của mọi lớp,
// đọc từ GET /api/sources (bảng nguon_du_lieu do scripts/load_data.py điền).
// Dùng để đối chiếu với nguồn, kỳ hiện trong bảng thông tin khu vực (tiêu chí 4, docs/checklist.md).

const muted = { fontSize: 12, color: '#8c8c8c' };
const orNoData = (v) => (v === null || v === undefined || v === '' ? null : v);

// Bảng nằm trong khung 360 px: gộp lớp, nguồn, ghi chú vào một cột để chữ không bị dồn hẹp,
// cột kỳ để riêng cho dễ đối chiếu.
const columns = [
  {
    title: 'Lớp dữ liệu · Nguồn',
    dataIndex: 'lop',
    key: 'lop',
    render: (lop, r) => (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <strong>{orNoData(lop) ?? NO_DATA_TEXT}</strong>
        <span style={{ fontSize: 13 }}>
          <span style={{ color: '#595959' }}>Nguồn: </span>
          {orNoData(r.nguon) ?? <span style={muted}>{NO_DATA_TEXT}</span>}
        </span>
        {orNoData(r.ghi_chu) && <span style={muted}>{r.ghi_chu}</span>}
      </div>
    ),
  },
  {
    title: 'Kỳ',
    dataIndex: 'ky',
    key: 'ky',
    width: 84,
    align: 'center',
    render: (v) => (orNoData(v) ? <Tag color="blue" style={{ marginInlineEnd: 0 }}>{v}</Tag> : <span style={muted}>{NO_DATA_TEXT}</span>),
  },
];

export default function NguonDuLieu() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [q, setQ] = useState('');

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
        setError(`Không tải được danh sách nguồn dữ liệu (${e.message}). Kiểm tra backend đang chạy ở cổng 8000.`);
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Typography.Title level={4} style={{ margin: 0 }}>Nguồn dữ liệu</Typography.Title>
        <Button size="small" icon={<ReloadOutlined />} onClick={reload} loading={loading}>Tải lại</Button>
      </div>

      <Typography.Text type="secondary" style={{ fontSize: 13 }}>
        Mỗi lớp trên bản đồ ghi rõ nguồn và kỳ số liệu. Nguồn, kỳ của từng chỉ tiêu trong bảng
        thông tin khu vực (màn hình Bản đồ) lấy từ cùng các nguồn dưới đây. Giá trị thiếu hiện
        “{NO_DATA_TEXT}”, không tự điền 0.
      </Typography.Text>

      {error && (
        <Alert
          type="error"
          showIcon
          title={error}
          action={<Button size="small" onClick={reload}>Thử lại</Button>}
        />
      )}

      <Input
        allowClear
        placeholder="Lọc theo lớp, nguồn, kỳ (có dấu hoặc không dấu)"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />

      <Table
        size="small"
        bordered
        columns={columns}
        dataSource={shown}
        loading={loading}
        pagination={false}
        locale={{ emptyText: error ? NO_DATA_TEXT : 'Chưa có nguồn dữ liệu nào' }}
      />

      {!loading && !error && (
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {shown.length === rows.length
            ? `${rows.length} lớp dữ liệu`
            : `${shown.length}/${rows.length} lớp dữ liệu khớp bộ lọc`}
          {' · '}MPI dùng để chọn khu vực ưu tiên khảo sát, không dự báo doanh thu.
        </Typography.Text>
      )}
    </div>
  );
}
