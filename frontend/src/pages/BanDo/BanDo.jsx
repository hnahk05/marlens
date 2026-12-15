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
    map, error, provinceOptions, selectedProvince, selectProvince, clearSelection, wardMsg,
  } = useMapData();
  const { tr, tx } = useLang();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <PageHeader
        title={tr('Bản đồ thị trường', 'Market map')}
        sub={tr(
          'Xem dân số, mật độ dân và điểm bán lẻ theo tỉnh, xã/phường. Bấm vào một khu vực trên bản đồ để xem số liệu chi tiết.',
          'See population, density and retail points by province and commune/ward. Click an area on the map for details.',
        )}
      />

      {!map && <Typography.Text type="secondary">{tr('Đang chờ bản đồ WeMap...', 'Waiting for the WeMap map...')}</Typography.Text>}
      {error && (
        <Alert type="error" showIcon title={tx(error)} />
      )}

      <Select
        showSearch
        allowClear
        placeholder={tr('Chọn tỉnh/thành phố', 'Choose a province/city')}
        style={{ width: '100%' }}
        options={provinceOptions}
        value={selectedProvince}
        onChange={selectProvince}
        onClear={clearSelection}
        filterOption={(input, option) => normalizeText(option.label).includes(normalizeText(input))}
      />
      {wardMsg && <Typography.Text type="secondary">{tx(wardMsg)}</Typography.Text>}

      <LayerPanel />
      <InfoPanel />
    </div>
  );
}