import { useEffect, useState } from 'react';
import { Button, Card, Checkbox, Radio, Switch } from 'antd';
import { ZoomInOutlined } from '@ant-design/icons';
import { useMap } from '../map/useMap';
import { useMapData } from '../map/useMapData';
import { COMPANY_GROUPS, ROAD_GROUPS } from '../map/overlays';
import { POI_TYPES } from '../map/poi';
import { fmtNumber } from '../utils/format';
import { useLang } from '../i18n/useLang';
import { term } from '../i18n/terms';

function LayerRow({ title, count, checked, onChange, children }) {
  return (
    <div className="ml-layer">
      <div className="ml-layer-head">
        <span>{title}</span>
        {count != null && <span className="ml-layer-count">{count}</span>}
        <Switch size="small" checked={checked} onChange={onChange} aria-label={title} />
      </div>
      {checked && children && <div className="ml-layer-body">{children}</div>}
    </div>
  );
}

// Mức zoom hiện tại của lớp đường: nói rõ đang thấy nhóm nào, kèm nút phóng tới mức xem ngõ
const ZOOM_PHO = ROAD_GROUPS.find((g) => g.code === 'duong_pho').minzoom;
const ZOOM_NGO = ROAD_GROUPS.find((g) => g.code === 'ngo_hem').minzoom;

function RoadZoomHint() {
  const { map } = useMap();
  const { tr } = useLang();
  const [zoom, setZoom] = useState(() => map?.getZoom() ?? 0);
  useEffect(() => {
    if (!map) return undefined;
    const update = () => setZoom(map.getZoom());
    map.on('zoomend', update);
    map.once('idle', update);
    return () => map.off('zoomend', update);
  }, [map]);
  const z = Math.floor(zoom);
  let text;
  if (z >= ZOOM_NGO) {
    text = tr(`Mức zoom ${z}: đang hiện đủ ba nhóm. Nét đứt là đường mòn, lối đi bộ.`, `Zoom ${z}: all three groups shown. Dashed lines are tracks and footpaths.`);
  } else if (z >= ZOOM_PHO) {
    text = tr(`Mức zoom ${z}: có trục chính và đường phố. Ngõ, kiệt hiện từ mức ${ZOOM_NGO}.`, `Zoom ${z}: main roads and streets. Alleys appear from zoom ${ZOOM_NGO}.`);
  } else {
    text = tr(`Mức zoom ${z}: chỉ có trục chính. Đường phố hiện từ mức ${ZOOM_PHO}, ngõ từ mức ${ZOOM_NGO}.`, `Zoom ${z}: main roads only. Streets appear from zoom ${ZOOM_PHO}, alleys from ${ZOOM_NGO}.`);
  }
  return (
    <div className="ml-layer-hint">
      {text}
      {map && z < ZOOM_NGO + 2 && (
        <Button
          size="small"
          type="link"
          icon={<ZoomInOutlined />}
          style={{ padding: 0, height: 'auto' }}
          onClick={() => map.easeTo({ zoom: ZOOM_NGO + 2, duration: 600 })}
        >
          {tr('Phóng to để xem ngõ, kiệt', 'Zoom in to see alleys')}
        </Button>
      )}
    </div>
  );
}

// Danh sách nhóm có màu, kèm ô "Tất cả" để bật/tắt nhanh
function GroupPicker({ items, value, onChange, line }) {
  const { tr } = useLang();
  const all = value.length === items.length;
  return (
    <>
      {items.length > 3 && (
        <Checkbox checked={all} indeterminate={!all && value.length > 0} onChange={() => onChange(all ? [] : items.map((t) => t.code))}>
          {tr('Tất cả', 'All')}
        </Checkbox>
      )}
      <Checkbox.Group
        className="ml-layer-groups"
        value={value}
        onChange={onChange}
        options={items.map((t) => ({
          value: t.code,
          label: <span><span className={line ? 'ml-swatch is-line' : 'ml-swatch'} style={{ background: t.color }} />{t.name}</span>,
        }))}
      />
    </>
  );
}

// Bảng 6 lớp dữ liệu của Đà Nẵng
export default function LayerPanel() {
  const {
    layers, setLayer, metric, setMetric, poiTypes, setPoiTypes, poiInfo, poiMode, setPoiMode, wardFc, cityStats,
    roadGroups, setRoadGroups, companyGroups, setCompanyGroups, companyMsg,
  } = useMapData();
  const { lang, tr, tx } = useLang();
  const en = lang === 'en';
  const named = (list) => list.map((g) => ({ ...g, name: en ? g.en : g.label }));
  const so = (n, unit = '') => (n == null ? null : fmtNumber(n) + unit);

  return (
    <Card size="small" title={tr('Lớp dữ liệu', 'Data layers')}>
      <LayerRow title={tr('Địa giới thành phố', 'City boundary')} checked={layers.provinces} onChange={(v) => setLayer('provinces', v)} />
      <LayerRow title={tr('Xã/phường', 'Communes/wards')} count={so(wardFc?.features.length)} checked={layers.wards} onChange={(v) => setLayer('wards', v)} />
      <LayerRow
        title={tr('Đường phố, ngõ ngách', 'Streets and alleys')}
        count={so(cityStats.km_duong, ' km')}
        checked={layers.roads}
        onChange={(v) => setLayer('roads', v)}
      >
        <GroupPicker items={named(ROAD_GROUPS)} value={roadGroups} onChange={setRoadGroups} line />
        <RoadZoomHint />
      </LayerRow>
      <LayerRow title={tr('Điểm POI', 'Points of interest')} count={so(cityStats.so_poi)} checked={layers.poi} onChange={(v) => setLayer('poi', v)}>
        <Radio.Group
          size="small"
          optionType="button"
          buttonStyle="solid"
          value={poiMode}
          onChange={(e) => setPoiMode(e.target.value)}
          options={[
            { label: tr('Điểm', 'Points'), value: 'diem' },
            { label: tr('Bản đồ nhiệt', 'Heatmap'), value: 'nhiet' },
          ]}
        />
        <div className={poiInfo.hint ? 'ml-layer-hint is-warn' : 'ml-layer-hint'}>
          {tx(poiInfo.hint) || (poiInfo.all
            ? tr(`${fmtNumber(poiInfo.count)} điểm trên toàn thành phố. Màu càng đậm là càng dày đặc, cam là dày nhất.`, `${fmtNumber(poiInfo.count)} points across the city. Darker means denser; orange is densest.`)
            : tr(`${fmtNumber(poiInfo.count)} điểm trong khung nhìn`, `${fmtNumber(poiInfo.count)} points in view`))}
        </div>
        <GroupPicker items={POI_TYPES.map((t) => ({ ...t, name: term(lang, 'poi', t.code, t.label) }))} value={poiTypes} onChange={setPoiTypes} />
      </LayerRow>
      <LayerRow title={tr('Dân số theo xã/phường', 'Population by commune/ward')} checked={metric !== 'none'} onChange={(v) => setMetric(v ? 'dan_so' : 'none')}>
        <Radio.Group
          size="small"
          optionType="button"
          buttonStyle="solid"
          value={metric}
          onChange={(e) => setMetric(e.target.value)}
          options={[
            { label: tr('Số dân', 'Population'), value: 'dan_so' },
            { label: tr('Mật độ', 'Density'), value: 'mat_do' },
          ]}
        />
      </LayerRow>
      <LayerRow title={tr('Công ty', 'Companies')} count={so(cityStats.so_cong_ty)} checked={layers.companies} onChange={(v) => setLayer('companies', v)}>
        {companyMsg && <div className="ml-layer-hint is-warn">{tx(companyMsg)}</div>}
        <GroupPicker items={named(COMPANY_GROUPS)} value={companyGroups} onChange={setCompanyGroups} />
        <div className="ml-layer-hint">{tr('Bấm vào cụm để phóng to, bấm vào điểm để xem nguồn.', 'Click a cluster to zoom in, or a point to see its source.')}</div>
      </LayerRow>
    </Card>
  );
}
