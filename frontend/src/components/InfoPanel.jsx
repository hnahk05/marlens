import { Card, Descriptions, Empty, Spin, Tag } from 'antd';
import { useMapData } from '../map/useMapData';
import PopulationChart from './PopulationChart';
import { fmtNumber, noData } from '../utils/format';
import { useLang } from '../i18n/useLang';
import { term } from '../i18n/terms';

function Value({ ct, tr }) {
  if (ct.gia_tri === null || ct.gia_tri === undefined) {
    return <span style={{ color: '#8c8c8c' }}>{noData()}</span>;
  }
  const source = [ct.ky && `${tr('Kỳ', 'Period')} ${ct.ky}`, ct.nguon].filter(Boolean).join(' · ');
  return (
    <div>
      <span>{fmtNumber(ct.gia_tri, 1)}</span>
      {ct.loai_du_lieu === 'mo_phong' && <Tag color="orange" style={{ marginLeft: 8 }}>{tr('Mô phỏng', 'Simulated')}</Tag>}
      {source && <div style={{ fontSize: 12, color: '#8c8c8c' }}>{source}</div>}
    </div>
  );
}

// So dân số xã/phường đang chọn với trung bình toàn thành phố. Thiếu dữ liệu thì không vẽ biểu đồ.
function compareData(selected, wardFc, tr) {
  if (selected.cap !== 'xa' || !wardFc) return null;
  const cur = wardFc.features.find((f) => f.properties.ma_xa === selected.ma)?.properties.dan_so;
  const vals = wardFc.features.map((f) => f.properties.dan_so).filter((v) => typeof v === 'number');
  if (typeof cur !== 'number' || vals.length === 0) return null;
  const avg = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  return [
    { name: tr('Khu vực này', 'This area'), value: cur },
    { name: tr('TB các xã/phường', 'Ward average'), value: avg },
  ];
}

export default function InfoPanel() {
  const {
    selected, stats, statsLoading, wardFc,
  } = useMapData();
  const { lang, tr } = useLang();

  if (!selected) {
    return (
      <Card size="small" title={tr('Thông tin khu vực', 'Area details')}>
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={tr('Bấm vào một xã/phường trên bản đồ', 'Click a commune/ward on the map')} />
      </Card>
    );
  }

  const title = selected.ten ?? stats?.ten ?? selected.ma;
  const items = [
    { key: 'ma', label: tr('Mã', 'Code'), children: selected.ma },
    { key: 'cap', label: tr('Cấp', 'Level'), children: selected.cap === 'xa' ? tr('Xã/phường', 'Commune/ward') : tr('Thành phố', 'City') },
    ...(stats?.chi_tieu ?? []).map((ct) => {
      const ten = term(lang, 'chiTieu', ct.ma_chi_tieu, ct.ten);
      const donVi = ct.don_vi && term(lang, 'donVi', ct.don_vi, ct.don_vi);
      return {
        key: ct.ma_chi_tieu,
        label: donVi ? `${ten} (${donVi})` : ten,
        children: <Value ct={ct} tr={tr} />,
      };
    }),
  ];
  const chart = compareData(selected, wardFc, tr);

  return (
    <Card size="small" title={title}>
      <Spin spinning={statsLoading}>
        <Descriptions bordered size="small" column={1} items={items} />
        {!statsLoading && !stats && (
          <div style={{ marginTop: 8, color: '#8c8c8c' }}>{tr('Chưa có dữ liệu thống kê cho khu vực này.', 'No statistics for this area yet.')}</div>
        )}
        {chart && <PopulationChart rows={chart} />}
      </Spin>
    </Card>
  );
}