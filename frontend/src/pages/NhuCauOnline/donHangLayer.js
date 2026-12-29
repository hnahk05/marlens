import { IDS } from '../../map/layers';

const LAYER = 'don-hang-online';
// Thang một màu xanh nhạt -> đậm cho số đơn trên 1.000 dân
export const SCALE = ['#dbe9fb', '#9dc8f7', '#5aa1ee', '#257de0', '#0f4a96'];

// Tô xã/phường theo giá trị 'v' với các ngưỡng breaks (tối đa 4 ngưỡng cho 5 lớp)
export function showOrderLayer(map, geojson, breaks) {
  const steps = breaks.flatMap((b, i) => [b, SCALE[i + 1]]);
  const color = steps.length ? ['step', ['get', 'v'], SCALE[0], ...steps] : SCALE[2];
  if (map.getSource(LAYER)) map.getSource(LAYER).setData(geojson);
  else map.addSource(LAYER, { type: 'geojson', data: geojson });
  if (!map.getLayer(LAYER)) {
    map.addLayer({ id: LAYER, type: 'fill', source: LAYER, paint: { 'fill-color': color, 'fill-opacity': 0.75 } });
  } else {
    map.setPaintProperty(LAYER, 'fill-color', color);
  }
  if (map.getLayer(IDS.wards.line)) map.moveLayer(LAYER, IDS.wards.line);
}

export function clearOrderLayer(map) {
  if (map.getLayer(LAYER)) map.removeLayer(LAYER);
  if (map.getSource(LAYER)) map.removeSource(LAYER);
}
