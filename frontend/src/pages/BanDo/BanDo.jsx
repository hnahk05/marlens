import { Alert, Select, Typography } from 'antd';
import { useMapData } from '../../map/useMapData';
import InfoPanel from '../../components/InfoPanel';
import LayerPanel from '../../components/LayerPanel';
import PageHeader from '../../components/PageHeader';
import { normalizeText } from '../../utils/format';
import { useLang } from '../../i18n/useLang';

// Màn hình Bản đồ: chỉ là giao diện; logic bản đồ nằm trong MapDataProvider
export default function BanDo() {
  const {
    map, error, wardOptions, selected, focusWard, clearSelection,
  } = useMapData();
  const { tr, tx } = useLang();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <PageHeader
        title={tr('Bản đồ Đà Nẵng', 'Đà Nẵng map')}
        sub={tr(
          'Địa giới, đường phố, địa điểm, dân số và công ty của thành phố. Bấm vào một xã/phường, con đường hoặc điểm trên bản đồ để xem chi tiết.',
          'Boundaries, streets, places, population and companies across the city. Click a commune/ward, road or point on the map for details.',
        )}
      />

      {!map && <Typography.Text type="secondary">{tr('Đang chờ bản đồ WeMap...', 'Waiting for the WeMap map...')}</Typography.Text>}
      {error && (
        <Alert type="error" showIcon title={tx(error)} />
      )}

      <Select
        showSearch
        allowClear
        placeholder={tr('Chọn xã/phường', 'Choose a commune/ward')}
        style={{ width: '100%' }}
        options={wardOptions}
        value={selected?.cap === 'xa' ? selected.ma : undefined}
        onChange={(ma) => (ma ? focusWard(ma) : clearSelection())}
        filterOption={(input, option) => normalizeText(option.label).includes(normalizeText(input))}
      />

      {selected?.cap === 'xa' && <InfoPanel />}
      <LayerPanel />
      {selected?.cap !== 'xa' && <InfoPanel />}
    </div>
  );
}