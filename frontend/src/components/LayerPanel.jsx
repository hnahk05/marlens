import { Card, Checkbox, Radio, Switch } from 'antd';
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
    layers, setLayer, metric, setMetric, poiTypes, setPoiTypes, poiInfo, wardFc, cityStats,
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
        <div className="ml-layer-hint">{tr('Phóng to để hiện đường phố, rồi ngõ và kiệt.', 'Zoom in to reveal streets, then alleys.')}</div>
      </LayerRow>
      <LayerRow title={tr('Điểm POI', 'Points of interest')} count={so(cityStats.so_poi)} checked={layers.poi} onChange={(v) => setLayer('poi', v)}>
        <div className={poiInfo.hint ? 'ml-layer-hint is-warn' : 'ml-layer-hint'}>
          {tx(poiInfo.hint) || tr(`${fmtNumber(poiInfo.count)} điểm trong khung nhìn`, `${fmtNumber(poiInfo.count)} points in view`)}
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
