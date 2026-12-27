// Lớp bản đồ nhiệt (heatmap) dùng chung cho điểm POI và công ty: thấy ngay khu dày đặc
// mà chấm tròn chồng lên nhau không cho thấy.

const EMPTY = { type: 'FeatureCollection', features: [] };

// Thang màu theo mật độ: trong suốt -> xanh nhạt -> xanh đậm (cùng thang SCALE của map/colors.js),
// chỗ dày nhất màu cam nhấn của giao diện để nhìn ra điểm nóng.
const COLOR = [
  'interpolate', ['linear'], ['heatmap-density'],
  0, 'rgba(214,232,253,0)',
  0.15, '#d6e8fd',
  0.35, '#9dc8f7',
  0.55, '#519ced',
  0.75, '#1b64be',
  0.9, '#0e3d7e',
  1, '#f08c00',
];

/**
 * Tạo/cập nhật lớp nhiệt `id` từ GeoJSON điểm. filter: biểu thức lọc (vd. theo loai), before: đặt dưới lớp này.
 */
export function showHeat(map, id, fc, { filter = null, before } = {}) {
  if (map.getSource(id)) map.getSource(id).setData(fc ?? EMPTY);
  else map.addSource(id, { type: 'geojson', data: fc ?? EMPTY });
  if (!map.getLayer(id)) {
    map.addLayer({
      id, type: 'heatmap', source: id, maxzoom: 18,
      paint: {
        'heatmap-weight': 1,
        // Phóng to thì điểm thưa ra nên tăng cường độ và bán kính để vẫn thấy rõ
        'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 8, 0.5, 12, 1, 15, 2.5],
        'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 8, 6, 11, 14, 14, 26, 17, 40],
        'heatmap-color': COLOR,
        'heatmap-opacity': ['interpolate', ['linear'], ['zoom'], 8, 0.85, 16, 0.65],
      },
    }, before && map.getLayer(before) ? before : undefined);
  }
  map.setFilter(id, filter);
}

export function setHeatVisible(map, id, visible) {
  if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none');
}

export function clearHeat(map, id) {
  if (map.getLayer(id)) map.removeLayer(id);
  if (map.getSource(id)) map.removeSource(id);
}

// Chú giải thang nhiệt (cho Legend/bảng lớp)
export const HEAT_STOPS = ['#d6e8fd', '#9dc8f7', '#519ced', '#1b64be', '#0e3d7e', '#f08c00'];
