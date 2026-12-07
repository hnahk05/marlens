import { Card, Descriptions, Empty, Spin, Tag } from 'antd';
import { useMapData } from '../map/MapDataContext';
import PopulationChart from './PopulationChart';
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

// So dân số khu vực đang chọn với trung bình: xã so với trung bình các xã của tỉnh đang nạp,
// tỉnh so với trung bình các tỉnh. Thiếu dữ liệu thì không vẽ biểu đồ.
export function compareData(selected, provinceFc, wardFc) {
  const isWard = selected.cap === 'xa';
  const pool = isWard ? wardFc : provinceFc;
  if (!pool) return null;
  const key = isWard ? 'ma_xa' : 'ma_tinh';
  const cur = pool.features.find((f) => f.properties[key] === selected.ma)?.properties.dan_so;
  const vals = pool.features.map((f) => f.properties.dan_so).filter((v) => typeof v === 'number');
  if (typeof cur !== 'number' || vals.length === 0) return null;
  const avg = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  return [
    { name: 'Khu vực này', value: cur },
    { name: isWard ? 'TB các xã/phường' : 'TB các tỉnh', value: avg },
  ];
}

export default function InfoPanel() {
  const {
    selected, stats, statsLoading, provinceFc, wardFc,
  } = useMapData();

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
  const chart = compareData(selected, provinceFc, wardFc);

  return (
    <Card size="small" title={title}>
      <Spin spinning={statsLoading}>
        <Descriptions bordered size="small" column={1} items={items} />
        {!statsLoading && !stats && (
          <div style={{ marginTop: 8, color: '#8c8c8c' }}>{NO_DATA_TEXT} thống kê cho khu vực này.</div>
        )}
        {chart && <PopulationChart rows={chart} />}
      </Spin>
    </Card>
  );
}