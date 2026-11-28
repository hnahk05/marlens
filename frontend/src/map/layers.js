import { SCALE, NO_DATA } from './colors';

export async function addActiveLayers(map) {
  try {
    const res = await fetch('/mock/provinces.geojson');
    if (!res.ok) throw new Error('Chưa có public/mock/provinces.geojson');
    const geojson = await res.json();
    if (!map.getSource('provinces')) {
      map.addSource('provinces', { type: 'geojson', data: geojson });
    }
    if (!map.getLayer('provinces-fill')) {
      map.addLayer({
        id: 'provinces-fill', type: 'fill', source: 'provinces',
        paint: { 'fill-color': '#feb24c', 'fill-opacity': 0.35 },
      });
    }
    if (!map.getLayer('provinces-line')) {
      map.addLayer({
        id: 'provinces-line', type: 'line', source: 'provinces',
        paint: { 'line-color': '#800026', 'line-width': 1 },
      });
    }
  } catch (err) {
    console.warn(err.message);
  }
}

export function showChoropleth(map, id, geojson, field, breaks) {
  if (map.getSource(id)) map.getSource(id).setData(geojson);
  else map.addSource(id, { type: 'geojson', data: geojson });
  if (!map.getLayer(id)) {
    map.addLayer({
      id, type: 'fill', source: id,
      paint: {
        'fill-color': ['case', ['==', ['get', field], null], NO_DATA,
          ['step', ['get', field], SCALE[0], breaks[0], SCALE[1], breaks[1],
            SCALE[2], breaks[2], SCALE[3], breaks[3], SCALE[4]]],
        'fill-opacity': 0.7,
      },
    });
  }
}