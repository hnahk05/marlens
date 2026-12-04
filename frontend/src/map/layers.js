import {
  SCALE, NO_DATA, PROVINCE_FILL, PROVINCE_LINE, WARD_FILL, WARD_LINE, HOVER_LINE,
} from './colors';

export const IDS = {
  provinces: { source: 'provinces', fill: 'provinces-fill', line: 'provinces-line', hover: 'provinces-hover', code: 'ma_tinh' },
  wards: { source: 'wards', fill: 'wards-fill', line: 'wards-line', hover: 'wards-hover', code: 'ma_xa' },
};

const EMPTY = { type: 'FeatureCollection', features: [] };

function ensure(map, ids, style) {
  if (!map.getSource(ids.source)) map.addSource(ids.source, { type: 'geojson', data: EMPTY });
  if (!map.getLayer(ids.fill)) {
    map.addLayer({
      id: ids.fill, type: 'fill', source: ids.source,
      paint: { 'fill-color': style.fill, 'fill-opacity': style.opacity },
    });
  }
  if (!map.getLayer(ids.line)) {
    map.addLayer({
      id: ids.line, type: 'line', source: ids.source,
      paint: { 'line-color': style.line, 'line-width': style.width },
    });
  }
  // Viền đậm cho vùng đang di chuột qua (lọc theo mã, mặc định không khớp vùng nào)
  if (!map.getLayer(ids.hover)) {
    map.addLayer({
      id: ids.hover, type: 'line', source: ids.source,
      filter: ['==', ['get', ids.code], ''],
      paint: { 'line-color': HOVER_LINE, 'line-width': 3 },
    });
  }
}

// Tạo (nếu chưa có) các lớp tỉnh và xã/phường. Gọi nhiều lần vẫn an toàn.
export function initLayers(map) {
  ensure(map, IDS.provinces, { fill: PROVINCE_FILL, opacity: 0.35, line: PROVINCE_LINE, width: 1 });
  ensure(map, IDS.wards, { fill: WARD_FILL, opacity: 0.3, line: WARD_LINE, width: 1 });
}

export function setProvinces(map, geojson) {
  initLayers(map);
  map.getSource(IDS.provinces.source).setData(geojson);
}

export function setWards(map, geojson) {
  initLayers(map);
  map.getSource(IDS.wards.source).setData(geojson);
}

export function clearWards(map) {
  const src = map.getSource(IDS.wards.source);
  if (src) src.setData(EMPTY);
  setHover(map, 'wards', null);
}

// which: 'provinces' | 'wards'; code = mã vùng, null để bỏ viền đậm
export function setHover(map, which, code) {
  const ids = IDS[which];
  if (map.getLayer(ids.hover)) map.setFilter(ids.hover, ['==', ['get', ids.code], code ?? '']);
}

export function setLayerVisible(map, which, visible) {
  const ids = IDS[which];
  for (const id of [ids.fill, ids.line, ids.hover]) {
    if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none');
  }
}

// Khung bao [minLng, minLat, maxLng, maxLat] của một geometry (Polygon/MultiPolygon...)
export function bboxOf(geometry) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const walk = (c) => {
    if (typeof c[0] === 'number') {
      if (c[0] < minX) minX = c[0];
      if (c[0] > maxX) maxX = c[0];
      if (c[1] < minY) minY = c[1];
      if (c[1] > maxY) maxY = c[1];
    } else {
      c.forEach(walk);
    }
  };
  if (geometry?.coordinates) walk(geometry.coordinates);
  return Number.isFinite(minX) ? [minX, minY, maxX, maxY] : null;
}

export function fitToBbox(map, bbox, options = {}) {
  map.fitBounds([[bbox[0], bbox[1]], [bbox[2], bbox[3]]], {
    padding: 40, maxZoom: 12, duration: 800, ...options,
  });
}

// Dùng ở GĐ4 (TV4 gọi qua useMap())
export const flyToArea = fitToBbox;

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