import { Card, Checkbox, Radio, Switch } from 'antd';
import { useMapData } from '../map/useMapData';
import { POI_TYPES } from '../map/poi';
import { useLang } from '../i18n/useLang';
import { term } from '../i18n/terms';

const row = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 0' };

// Bảng lớp: bật/tắt ranh giới, điểm bán; chọn chỉ tiêu tô màu; chọn loại điểm bán
export default function LayerPanel() {
  const {
    layers, setLayer, metric, setMetric, poiTypes, setPoiTypes, poiInfo,
  } = useMapData();
  const { lang, tr, tx } = useLang();

  return (
    <Card size="small" title={tr('Lớp bản đồ', 'Map layers')}>
      <div style={row}>
        <span>{tr('Ranh giới tỉnh', 'Province boundaries')}</span>
        <Switch size="small" checked={layers.provinces} onChange={(v) => setLayer('provinces', v)} />
      </div>
      <div style={row}>
        <span>{tr('Xã/phường', 'Communes/wards')}</span>
        <Switch size="small" checked={layers.wards} onChange={(v) => setLayer('wards', v)} />
      </div>
      <div style={row}>
        <span>{tr('Điểm bán (OpenStreetMap)', 'Retail points (OpenStreetMap)')}</span>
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
                  {term(lang, 'poi', t.code, t.label)}
                </span>
              ),
            }))}
          />
          <div style={{ fontSize: 12, color: poiInfo.hint ? '#d46b08' : '#8c8c8c', marginTop: 4 }}>
            {tx(poiInfo.hint) || tr(`${poiInfo.count} điểm trong khung nhìn`, `${poiInfo.count} points in view`)}
          </div>
        </div>
      )}

      <div style={{ marginTop: 8 }}>
        <div style={{ marginBottom: 4 }}>{tr('Tô màu theo', 'Colour by')}</div>
        <Radio.Group
          size="small"
          optionType="button"
          buttonStyle="solid"
          value={metric}
          onChange={(e) => setMetric(e.target.value)}
          options={[
            { label: tr('Không', 'None'), value: 'none' },
            { label: tr('Dân số', 'Population'), value: 'dan_so' },
            { label: tr('Mật độ', 'Density'), value: 'mat_do' },
          ]}
        />
      </div>
    </Card>
  );
}