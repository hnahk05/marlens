// Vẽ vùng phục vụ: đa giác vùng đi xe tới được, điểm xuất phát và đối thủ bên trong.
import { IDS } from '../../map/layers';

const SRC = 'vung-phuc-vu';
const SRC_POINTS = 'vung-phuc-vu-diem';
const FILL = 'vung-phuc-vu-fill';
const LINE = 'vung-phuc-vu-line';
const RIVALS = 'vung-phuc-vu-doi-thu';
const START = 'vung-phuc-vu-xuat-phat';
export const VUNG_LAYERS = [FILL, LINE, RIVALS, START];

export const VUNG_COLOR = '#1456c6';
export const RIVAL_COLOR = '#e8590c';

const EMPTY = { type: 'FeatureCollection', features: [] };

function setSource(map, id, data) {
  if (map.getSource(id)) map.getSource(id).setData(data);
  else map.addSource(id, { type: 'geojson', data });
}

// data: kết quả GET /api/vung-phuc-vu, hoặc null để chỉ vẽ điểm đã bấm (đang tính)
export function showVung(map, data, picked) {
  setSource(map, SRC, data
    ? { type: 'Feature', geometry: data.vung, properties: {} }
    : EMPTY);
  const start = data?.diem_xuat_phat ?? picked;
  setSource(map, SRC_POINTS, {
    type: 'FeatureCollection',
    features: [
      ...(data?.diem_doi_thu.features ?? []).map((f) => ({ ...f, properties: { ...f.properties, kind: 'doi_thu' } })),
      ...(start ? [{ type: 'Feature', geometry: { type: 'Point', coordinates: start }, properties: { kind: 'xuat_phat' } }] : []),
    ],
  });
  if (!map.getLayer(FILL)) {
    map.addLayer({ id: FILL, type: 'fill', source: SRC, paint: { 'fill-color': VUNG_COLOR, 'fill-opacity': 0.16 } });
  }
  if (!map.getLayer(LINE)) {
    map.addLayer({ id: LINE, type: 'line', source: SRC, paint: { 'line-color': VUNG_COLOR, 'line-width': 2.5 } });
  }
  if (!map.getLayer(RIVALS)) {
    map.addLayer({
      id: RIVALS, type: 'circle', source: SRC_POINTS, filter: ['==', ['get', 'kind'], 'doi_thu'],
      paint: {
        'circle-color': RIVAL_COLOR,
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 3, 14, 5.5, 17, 8],
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 1,
      },
    });
  }
  if (!map.getLayer(START)) {
    map.addLayer({
      id: START, type: 'circle', source: SRC_POINTS, filter: ['==', ['get', 'kind'], 'xuat_phat'],
      paint: { 'circle-color': '#0d2440', 'circle-radius': 8, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 3 },
    });
  }
  // Vùng tô dưới viền xã/phường; điểm nằm trên cùng
  if (map.getLayer(IDS.wards.line)) {
    map.moveLayer(FILL, IDS.wards.line);
    map.moveLayer(LINE, IDS.wards.line);
  }
  map.moveLayer(RIVALS);
  map.moveLayer(START);
}

export function clearVung(map) {
  VUNG_LAYERS.forEach((id) => { if (map.getLayer(id)) map.removeLayer(id); });
  [SRC, SRC_POINTS].forEach((id) => { if (map.getSource(id)) map.removeSource(id); });
}
