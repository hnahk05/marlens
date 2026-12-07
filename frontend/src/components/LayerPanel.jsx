import { Card, Checkbox, Radio, Switch } from 'antd';
import { useMapData } from '../map/MapDataContext';
import { POI_TYPES } from '../map/poi';

const row = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 0' };

// Bảng lớp: bật/tắt ranh giới, điểm bán; chọn chỉ tiêu tô màu; chọn loại điểm bán
export default function LayerPanel() {
  const {
    layers, setLayer, metric, setMetric, poiTypes, setPoiTypes, poiInfo,
  } = useMapData();

  return (
    <Card size="small" title="Lớp bản đồ">
      <div style={row}>
        <span>Ranh giới tỉnh</span>
        <Switch size="small" checked={layers.provinces} onChange={(v) => setLayer('provinces', v)} />
      </div>
      <div style={row}>
        <span>Xã/phường</span>
        <Switch size="small" checked={layers.wards} onChange={(v) => setLayer('wards', v)} />
      </div>
      <div style={row}>
        <span>Điểm bán (OpenStreetMap)</span>
        <Switch size="small" checked={layers.poi} onChange={(v) => setLayer('poi', v)} />
      </div>

      {layers.poi && (
        <div style={{ margin: '4px 0 8px' }}>
          <Checkbox.Group
            value={poiTypes}
            onChange={setPoiTypes}
            style={{ display: 'flex', flexDirection: 'column', gap: 2 }}
            options={POI_TYPES.map((t) => ({
              value: t.code,
              label: (
                <span>
                  <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', background: t.color, marginRight: 6 }} />
                  {t.label}
                </span>
              ),
            }))}
          />
          <div style={{ fontSize: 12, color: poiInfo.hint ? '#d46b08' : '#8c8c8c', marginTop: 4 }}>
            {poiInfo.hint || `${poiInfo.count} điểm trong khung nhìn`}
          </div>
        </div>
      )}

      <div style={{ marginTop: 8 }}>
        <div style={{ marginBottom: 4 }}>Tô màu theo</div>
        <Radio.Group
          size="small"
          optionType="button"
          buttonStyle="solid"
          value={metric}
          onChange={(e) => setMetric(e.target.value)}
          options={[
            { label: 'Không', value: 'none' },
            { label: 'Dân số', value: 'dan_so' },
            { label: 'Mật độ', value: 'mat_do' },
          ]}
        />
      </div>
    </Card>
  );
}