import { Alert, Select, Typography } from 'antd';
import { useMapData } from '../../map/useMapData';
import InfoPanel from '../../components/InfoPanel';
import LayerPanel from '../../components/LayerPanel';
import PageHeader from '../../components/PageHeader';
import { normalizeText } from '../../utils/format';

// Màn hình Bản đồ: chỉ là giao diện; logic bản đồ nằm trong MapDataProvider
export default function BanDo() {
  const {
    map, error, provinceOptions, selectedProvince, selectProvince, clearSelection, wardMsg,
  } = useMapData();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <PageHeader
        title="Bản đồ thị trường"
        sub="Xem dân số, mật độ dân và điểm bán lẻ theo tỉnh, xã/phường. Bấm vào một khu vực trên bản đồ để xem số liệu chi tiết."
      />

      {!map && <Typography.Text type="secondary">Đang chờ bản đồ WeMap...</Typography.Text>}
      {error && (
        <Alert type="error" showIcon title={error} />
      )}

      <Select
        showSearch
        allowClear
        placeholder="Chọn tỉnh/thành phố"
        style={{ width: '100%' }}
        options={provinceOptions}
        value={selectedProvince}
        onChange={selectProvince}
        onClear={clearSelection}
        filterOption={(input, option) => normalizeText(option.label).includes(normalizeText(input))}
      />
      {wardMsg && <Typography.Text type="secondary">{wardMsg}</Typography.Text>}

      <LayerPanel />
      <InfoPanel />
    </div>
  );
}