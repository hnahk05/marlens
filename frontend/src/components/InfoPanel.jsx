import { Card, Descriptions, Empty, Spin, Tag } from 'antd';
import { fmtNumber, NO_DATA_TEXT } from '../utils/format';

function Value({ ct }) {
  if (ct.gia_tri === null || ct.gia_tri === undefined) {
    return <span style={{ color: '#8c8c8c' }}>{NO_DATA_TEXT}</span>;
  }
  const source = [ct.ky && `Kỳ ${ct.ky}`, ct.nguon].filter(Boolean).join(' · ');
  return (
    <div>
      <span>{fmtNumber(ct.gia_tri, 1)}</span>
      {ct.loai_du_lieu === 'mo_phong' && <Tag color="orange" style={{ marginLeft: 8 }}>Mô phỏng</Tag>}
      {source && <div style={{ fontSize: 12, color: '#8c8c8c' }}>{source}</div>}
    </div>
  );
}

// selected = { ma, cap: 'tinh' | 'xa', ten } ; stats = dữ liệu từ /api/statistics/{ma}
export default function InfoPanel({ selected, stats, loading }) {
  if (!selected) {
    return (
      <Card size="small" title="Thông tin khu vực">
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Bấm vào một tỉnh hoặc xã/phường trên bản đồ" />
      </Card>
    );
  }

  const title = selected.ten ?? stats?.ten ?? selected.ma;
  const items = [
    { key: 'ma', label: 'Mã', children: selected.ma },
    { key: 'cap', label: 'Cấp', children: selected.cap === 'xa' ? 'Xã/phường' : 'Tỉnh/thành phố' },
    ...(stats?.chi_tieu ?? []).map((ct) => ({
      key: ct.ma_chi_tieu,
      label: ct.don_vi ? `${ct.ten} (${ct.don_vi})` : ct.ten,
      children: <Value ct={ct} />,
    })),
  ];

  return (
    <Card size="small" title={title}>
      <Spin spinning={loading}>
        <Descriptions bordered size="small" column={1} items={items} />
        {!loading && !stats && (
          <div style={{ marginTop: 8, color: '#8c8c8c' }}>{NO_DATA_TEXT} thống kê cho khu vực này.</div>
        )}
      </Spin>
    </Card>
  );
}