import { IDS } from '../../map/layers';

const LAYER = 'thi-truong';

// Tô xã/phường theo một thuộc tính dạng mã (cụm, mức thiếu cung).
// colors: { mã: màu }. focus: mã đang chọn thì làm mờ các vùng khác.
export function showCategoryLayer(map, geojson, field, colors, focus = null) {
  const color = ['match', ['to-string', ['get', field]], ...Object.entries(colors).flat(), '#eef0f3'];
  const opacity = focus == null
    ? 0.72
    : ['case', ['==', ['to-string', ['get', field]], String(focus)], 0.85, 0.12];
  if (map.getSource(LAYER)) map.getSource(LAYER).setData(geojson);
  else map.addSource(LAYER, { type: 'geojson', data: geojson });
  if (!map.getLayer(LAYER)) {
    map.addLayer({ id: LAYER, type: 'fill', source: LAYER, paint: { 'fill-color': color, 'fill-opacity': opacity } });
  } else {
    map.setPaintProperty(LAYER, 'fill-color', color);
    map.setPaintProperty(LAYER, 'fill-opacity', opacity);
  }
  // Dưới viền xã/phường và các lớp điểm để vẫn bấm được vào xã, POI, công ty.
  if (map.getLayer(IDS.wards.line)) map.moveLayer(LAYER, IDS.wards.line);
}

export function clearCategoryLayer(map) {
  if (map.getLayer(LAYER)) map.removeLayer(LAYER);
  if (map.getSource(LAYER)) map.removeSource(LAYER);
}

// Ghép giá trị theo mã xã vào hình học xã/phường đã nạp
export function joinWards(wardFc, values, field) {
  return {
    type: 'FeatureCollection',
    features: (wardFc?.features ?? [])
      .filter((f) => values.has(f.properties.ma_xa))
      .map((f) => ({
        type: 'Feature',
        geometry: f.geometry,
        properties: { ma_xa: f.properties.ma_xa, ten: f.properties.ten, [field]: values.get(f.properties.ma_xa) },
      })),
  };
}
