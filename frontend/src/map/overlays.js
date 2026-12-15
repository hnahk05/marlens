// Lớp đường phố (vector tile từ backend) và lớp công ty (GeoJSON gom cụm).
import { MATCH_LINE } from './colors';
import { roadTileUrl } from '../api/client';

// Mã nhóm khớp cột duong.nhom. minzoom khớp nhom_theo_zoom() ở backend/app/routers/tiles.py.
export const ROAD_GROUPS = [
  { code: 'truc_chinh', label: 'Trục chính, quốc lộ', en: 'Main roads, highways', color: '#0d2440', minzoom: 5, width: [8, 1, 12, 2.2, 16, 6] },
  { code: 'duong_pho', label: 'Đường phố', en: 'Streets', color: '#5f3dc4', minzoom: 11, width: [11, 0.5, 14, 1.6, 17, 4.5] },
  { code: 'ngo_hem', label: 'Ngõ, kiệt, đường nhỏ', en: 'Alleys, minor ways', color: '#0b7285', minzoom: 13, width: [13, 0.6, 15, 1.3, 18, 3] },
];

// Mã nhóm khớp cột cong_ty.nhom (scripts/prepare_danang.py)
export const COMPANY_GROUPS = [
  { code: 'xay_dung_bds', label: 'Xây dựng, bất động sản', en: 'Construction, real estate', color: '#d9480f' },
  { code: 'san_xuat', label: 'Sản xuất, chế biến', en: 'Manufacturing', color: '#5c940d' },
  { code: 'thuong_mai', label: 'Thương mại, phân phối', en: 'Trading, distribution', color: '#1971c2' },
  { code: 'cong_nghe', label: 'Công nghệ, viễn thông', en: 'Technology, telecom', color: '#6741d9' },
  { code: 'du_lich_van_tai', label: 'Du lịch, vận tải', en: 'Travel, transport', color: '#0c8599' },
  { code: 'tai_chinh_phap_ly', label: 'Tài chính, pháp lý', en: 'Finance, legal', color: '#c2255c' },
  { code: 'khac', label: 'Khác', en: 'Other', color: '#495057' },
];

export const ROADS = {
  source: 'duong',
  layers: ROAD_GROUPS.map((g) => `duong-${g.code}`),
  match: 'duong-match',
};
export const COMPANIES = { source: 'cong-ty', cluster: 'cong-ty-cum', count: 'cong-ty-so', point: 'cong-ty-diem' };

const EMPTY = { type: 'FeatureCollection', features: [] };

function widthExpr(stops) {
  return ['interpolate', ['linear'], ['zoom'], ...stops];
}

// Phông chữ phải có trên máy chủ phông của kiểu bản đồ đang dùng: lấy theo lớp chữ có sẵn.
function styleFont(map) {
  const layer = map.getStyle().layers.find((l) => l.type === 'symbol' && Array.isArray(l.layout?.['text-font']));
  return layer?.layout['text-font'];
}

// before: đặt lớp đường dưới lớp này (điểm POI) để điểm luôn bấm được
export function initRoads(map, before) {
  if (!map.getSource(ROADS.source)) {
    map.addSource(ROADS.source, {
      type: 'vector', tiles: [roadTileUrl], minzoom: 5, maxzoom: 14, attribution: '© OpenStreetMap',
    });
  }
  ROAD_GROUPS.forEach((g, i) => {
    const id = ROADS.layers[i];
    if (map.getLayer(id)) return;
    map.addLayer({
      id, type: 'line', source: ROADS.source, 'source-layer': 'duong', minzoom: g.minzoom,
      filter: ['==', ['get', 'nhom'], g.code],
      layout: { 'line-cap': 'round', 'line-join': 'round', visibility: 'none' },
      paint: { 'line-color': g.color, 'line-opacity': 0.8, 'line-width': widthExpr(g.width) },
    }, before);
  });
  if (!map.getLayer(ROADS.match)) {
    map.addLayer({
      id: ROADS.match, type: 'line', source: ROADS.source, 'source-layer': 'duong',
      filter: ['==', ['get', 'ten'], ''],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': MATCH_LINE, 'line-width': 7, 'line-opacity': 0.75 },
    }, before);
  }
}

export function setRoadsVisible(map, visible, groups) {
  ROAD_GROUPS.forEach((g, i) => {
    if (!map.getLayer(ROADS.layers[i])) return;
    map.setLayoutProperty(ROADS.layers[i], 'visibility', visible && groups.includes(g.code) ? 'visible' : 'none');
  });
}

// Tô đậm các đoạn mang tên này; null để bỏ
export function setRoadMatch(map, ten) {
  if (map.getLayer(ROADS.match)) map.setFilter(ROADS.match, ['==', ['get', 'ten'], ten ?? '']);
}

export function initCompanies(map) {
  if (!map.getSource(COMPANIES.source)) {
    map.addSource(COMPANIES.source, {
      type: 'geojson', data: EMPTY, cluster: true, clusterMaxZoom: 14, clusterRadius: 45,
    });
  }
  if (!map.getLayer(COMPANIES.cluster)) {
    map.addLayer({
      id: COMPANIES.cluster, type: 'circle', source: COMPANIES.source, filter: ['has', 'point_count'],
      paint: {
        'circle-color': '#0d2440',
        'circle-opacity': 0.88,
        'circle-radius': ['step', ['get', 'point_count'], 13, 20, 17, 100, 22, 500, 28],
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 2,
      },
    });
  }
  const font = styleFont(map);
  if (font && !map.getLayer(COMPANIES.count)) {
    map.addLayer({
      id: COMPANIES.count, type: 'symbol', source: COMPANIES.source, filter: ['has', 'point_count'],
      layout: { 'text-field': ['to-string', ['get', 'point_count']], 'text-font': font, 'text-size': 12, 'text-allow-overlap': true },
      paint: { 'text-color': '#ffffff' },
    });
  }
  if (!map.getLayer(COMPANIES.point)) {
    const color = ['match', ['get', 'nhom']];
    COMPANY_GROUPS.forEach((g) => color.push(g.code, g.color));
    color.push('#495057');
    map.addLayer({
      id: COMPANIES.point, type: 'circle', source: COMPANIES.source, filter: ['!', ['has', 'point_count']],
      paint: {
        'circle-color': color,
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 5, 14, 7, 17, 9],
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 2,
      },
    });
  }
}

// Lọc theo nhóm phải lọc dữ liệu trước khi gom cụm, nếu không số trên cụm sẽ sai
export function setCompanies(map, fc, visible, groups) {
  const src = map.getSource(COMPANIES.source);
  if (!src) return;
  src.setData(visible && fc
    ? { ...fc, features: fc.features.filter((f) => groups.includes(f.properties.nhom)) }
    : EMPTY);
}
