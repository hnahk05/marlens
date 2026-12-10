// Lớp tuyến đường tới bưu cục (riêng màn hình So sánh). Gọi lại sau mỗi lần đổi kiểu bản đồ.
const SRC = 'so-sanh-routes';
const LINE = `${SRC}-line`;
const PT = `${SRC}-pt`;

export function showRoutes(map, fc) {
  if (map.getSource(SRC)) map.getSource(SRC).setData(fc);
  else map.addSource(SRC, { type: 'geojson', data: fc });
  if (!map.getLayer(LINE)) {
    map.addLayer({
      id: LINE, type: 'line', source: SRC,
      filter: ['==', ['geometry-type'], 'LineString'],
      paint: { 'line-color': ['get', 'color'], 'line-width': 4 },
    });
  }
  if (!map.getLayer(PT)) {
    map.addLayer({
      id: PT, type: 'circle', source: SRC,
      filter: ['==', ['geometry-type'], 'Point'],
      paint: { 'circle-color': ['get', 'color'], 'circle-radius': 6, 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 },
    });
  }
}

export function clearRoutes(map) {
  try {
    [LINE, PT].forEach((id) => map.getLayer(id) && map.removeLayer(id));
    if (map.getSource(SRC)) map.removeSource(SRC);
  } catch {
    /* bản đồ đã bị hủy */
  }
}