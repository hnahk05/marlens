// Lớp bản đồ của màn Doanh nghiệp: đường bao các cụm tập trung, tô theo nhóm ngành chính.
import { IDS } from '../../map/layers';
import { COMPANY_GROUPS } from '../../map/overlays';

const SRC = 'dn-cum';
const FILL = 'dn-cum-fill';
const LINE = 'dn-cum-line';
const FOCUS = 'dn-cum-focus';
export const DN_HEAT = 'dn-heat';

const groupColor = () => {
  const e = ['match', ['get', 'nhom_chinh']];
  COMPANY_GROUPS.forEach((g) => e.push(g.code, g.color));
  e.push('#495057');
  return e;
};

export function showClusters(map, fc, focus) {
  if (map.getSource(SRC)) map.getSource(SRC).setData(fc);
  else map.addSource(SRC, { type: 'geojson', data: fc });
  if (!map.getLayer(FILL)) {
    map.addLayer({ id: FILL, type: 'fill', source: SRC, paint: { 'fill-color': groupColor(), 'fill-opacity': 0.28 } });
  }
  if (!map.getLayer(LINE)) {
    map.addLayer({ id: LINE, type: 'line', source: SRC, paint: { 'line-color': groupColor(), 'line-width': 1.5 } });
  }
  if (!map.getLayer(FOCUS)) {
    map.addLayer({ id: FOCUS, type: 'line', source: SRC, paint: { 'line-color': '#ff6d00', 'line-width': 4 } });
  }
  map.setFilter(FOCUS, ['==', ['get', 'hang'], focus ?? -1]);
  if (map.getLayer(IDS.wards.line)) map.moveLayer(FILL, IDS.wards.line);
}

export function clearClusters(map) {
  [FOCUS, LINE, FILL].forEach((id) => { if (map.getLayer(id)) map.removeLayer(id); });
  if (map.getSource(SRC)) map.removeSource(SRC);
}
