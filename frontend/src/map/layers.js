import { SCALE, NO_DATA } from './colors';

const PROVINCES_URL = '/mock/provinces.geojson';

// Được gọi sau khi bản đồ/kiểu bản đồ tải xong. Thêm mọi lớp của MarLens ở đây.
export async function addActiveLayers(map) {
  await showProvinces(map);
}

async function showProvinces(map) {
  if (!map.getSource('provinces')) {
    let data;
    try {
      const res = await fetch(PROVINCES_URL);
      if (!res.ok) throw new Error(res.status);
      data = await res.json();
    } catch {
      console.warn('Chưa có public/mock/provinces.geojson');
      return;
    }
    map.addSource('provinces', { type: 'geojson', data });
  }
  if (!map.getLayer('provinces-fill')) {
    map.addLayer({
      id: 'provinces-fill',
      type: 'fill',
      source: 'provinces',
      paint: { 'fill-color': '#4a90d9', 'fill-opacity': 0.15 },
    });
  }
  if (!map.getLayer('provinces-line')) {
    map.addLayer({
      id: 'provinces-line',
      type: 'line',
      source: 'provinces',
      paint: { 'line-color': '#1f5fa8', 'line-width': 1.2 },
    });
  }
}

export function showChoropleth(map, id, geojson, field, breaks) {
  if (map.getSource(id)) map.getSource(id).setData(geojson);
  else map.addSource(id, { type: 'geojson', data: geojson });
  if (!map.getLayer(id)) {
    map.addLayer({
      id,
      type: 'fill',
      source: id,
      paint: {
        'fill-color': [
          'case',
          ['==', ['get', field], null],
          NO_DATA,
          ['step', ['get', field], SCALE[0], breaks[0], SCALE[1], breaks[1], SCALE[2], breaks[2], SCALE[3], breaks[3], SCALE[4]],
        ],
        'fill-opacity': 0.7,
      },
    });
  }
}