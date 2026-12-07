import { Select, Typography } from 'antd';
import { useMapData } from '../../map/MapDataContext';
import InfoPanel from '../../components/InfoPanel';
import LayerPanel from '../../components/LayerPanel';
import { normalizeText } from '../../utils/format';

// Màn hình Bản đồ: chỉ là giao diện; logic bản đồ nằm trong MapDataProvider
export default function BanDo() {
  const {
    map, error, provinceOptions, selectedProvince, selectProvince, clearSelection, wardMsg,
  } = useMapData();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Typography.Title level={4} style={{ margin: 0 }}>Bản đồ</Typography.Title>

      {!map && <Typography.Text type="secondary">Đang chờ bản đồ WeMap...</Typography.Text>}
      {error && (
        <div style={{ padding: 8, background: '#fff1f0', border: '1px solid #ffa39e', borderRadius: 6, fontSize: 13 }}>
          {error}
        </div>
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