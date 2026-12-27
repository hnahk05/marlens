// Lớp đường phố (vector tile từ backend) và lớp công ty (GeoJSON gom cụm).
import { MATCH_LINE } from './colors';
import { roadTileUrl } from '../api/client';

// Mã nhóm khớp cột duong.nhom. minzoom khớp nhom_theo_zoom() ở backend/app/routers/tiles.py.
// Ba màu khác hẳn nhau và khác màu nền (vàng, xanh lá) của các kiểu bản đồ WeMap; mỗi đường có
// viền trắng bên dưới nên vẫn đọc được trên lớp tô màu dân số.
export const ROAD_GROUPS = [
  { code: 'truc_chinh', label: 'Trục chính, quốc lộ', en: 'Main roads, highways', color: '#0d2440', minzoom: 5, width: [8, 1.2, 12, 2.6, 16, 7] },
  { code: 'duong_pho', label: 'Đường phố', en: 'Streets', color: '#5f3dc4', minzoom: 11, width: [11, 0.8, 14, 2.2, 17, 5.5] },
  { code: 'ngo_hem', label: 'Ngõ, kiệt, đường nhỏ', en: 'Alleys, minor ways', color: '#c2255c', minzoom: 13, width: [13, 1, 15, 2, 18, 4] },
];

// Loại đường OSM (highway=...) vẽ nét đứt: đường mòn, đường đất, lối đi bộ
const MON = ['track', 'path', 'footway', 'steps', 'cycleway', 'bridleway', 'pedestrian'];

// Tên dễ hiểu của loại đường OSM, dùng trong popup
export const ROAD_TYPE = {
  motorway: ['Đường cao tốc', 'Motorway'],
  trunk: ['Quốc lộ', 'Trunk road'],
  primary: ['Đường chính', 'Primary road'],
  secondary: ['Đường cấp 2', 'Secondary road'],
  tertiary: ['Đường cấp 3', 'Tertiary road'],
  unclassified: ['Đường chưa phân cấp', 'Unclassified road'],
  residential: ['Đường trong khu dân cư', 'Residential street'],
  living_street: ['Ngõ, kiệt trong khu dân cư', 'Living street'],
  service: ['Đường nội bộ, lối vào', 'Service road'],
  track: ['Đường mòn, đường đất', 'Track, dirt road'],
  path: ['Lối mòn', 'Path'],
  footway: ['Lối đi bộ', 'Footway'],
  pedestrian: ['Phố đi bộ', 'Pedestrian street'],
  steps: ['Bậc thang', 'Steps'],
  cycleway: ['Đường xe đạp', 'Cycleway'],
  bridleway: ['Lối mòn', 'Bridleway'],
};
export const roadTypeName = (loai, en) => {
  const base = String(loai ?? '').replace(/_link$/, '');
  const name = ROAD_TYPE[base];
  return name ? name[en ? 1 : 0] : loai ?? '';
};

// Lớp vẽ: ngõ tách hai lớp (nét liền và nét đứt), cùng thuộc nhóm ngo_hem.
// Thứ tự trong mảng là thứ tự vẽ: lớp sau nằm trên, nên trục chính ở trên cùng.
const ROAD_LAYERS = [
  { id: 'duong-ngo_hem-mon', group: 'ngo_hem', filter: ['match', ['get', 'loai'], MON, true, false], dash: [2, 1.5] },
  { id: 'duong-ngo_hem', group: 'ngo_hem', filter: ['match', ['get', 'loai'], MON, false, true] },
  { id: 'duong-duong_pho', group: 'duong_pho' },
  { id: 'duong-truc_chinh', group: 'truc_chinh' },
];
const GROUP = Object.fromEntries(ROAD_GROUPS.map((g) => [g.code, g]));

// Mã nhóm khớp cột cong_ty.nhom (scripts/prepare_danang.py)
// Số doanh nghiệp đang hoạt động ở TP Đà Nẵng, để nói lớp công ty phủ được bao nhiêu (scripts/load_data.py)
export const DN_DANG_HOAT_DONG = 61000;
export const NGUON_DN = ['Sở Tài chính Đà Nẵng, báo Tuổi Trẻ 17/4/2026', 'Đà Nẵng Department of Finance, Tuổi Trẻ, 17 Apr 2026'];
// Màu nhóm ngành: theo bảng màu biểu đồ chung (charts/chartTheme.js), "Khác" là xám
export const COMPANY_GROUPS = [
  { code: 'xay_dung_bds', label: 'Xây dựng, bất động sản', en: 'Construction, real estate', color: '#f47230' },
  { code: 'san_xuat', label: 'Sản xuất, chế biến', en: 'Manufacturing', color: '#008a17' },
  { code: 'thuong_mai', label: 'Thương mại, phân phối', en: 'Trading, distribution', color: '#257de0' },
  { code: 'cong_nghe', label: 'Công nghệ, viễn thông', en: 'Technology, telecom', color: '#6a4ce2' },
  { code: 'du_lich_van_tai', label: 'Du lịch, vận tải', en: 'Travel, transport', color: '#00b894' },
  { code: 'tai_chinh_phap_ly', label: 'Tài chính, pháp lý', en: 'Finance, legal', color: '#ee7fac' },
  { code: 'dich_vu_dn', label: 'Dịch vụ doanh nghiệp', en: 'Business services', color: '#f2a600' },
  { code: 'khac', label: 'Khác', en: 'Other', color: '#8a94a3' },
];

export const ROADS = {
  source: 'duong',
  layers: ROAD_LAYERS.map((l) => l.id),
  casings: ROAD_LAYERS.map((l) => `${l.id}-vien`),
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
  // Viền trắng của mọi lớp vẽ trước, rồi mới tới nét màu, để chỗ giao nhau không bị viền cắt ngang.
  ROAD_LAYERS.forEach((l) => {
    const g = GROUP[l.group];
    const id = `${l.id}-vien`;
    if (map.getLayer(id)) return;
    map.addLayer({
      id, type: 'line', source: ROADS.source, 'source-layer': 'duong', minzoom: g.minzoom,
      filter: ['all', ['==', ['get', 'nhom'], g.code], ...(l.filter ? [l.filter] : [])],
      layout: { 'line-cap': 'round', 'line-join': 'round', visibility: 'none' },
      paint: {
        'line-color': '#ffffff',
        'line-opacity': l.dash ? 0.6 : 0.85,
        'line-width': widthExpr(g.width.map((v, j) => (j % 2 ? v + 2 : v))),
      },
    }, before);
  });
  ROAD_LAYERS.forEach((l) => {
    const g = GROUP[l.group];
    if (map.getLayer(l.id)) return;
    map.addLayer({
      id: l.id, type: 'line', source: ROADS.source, 'source-layer': 'duong', minzoom: g.minzoom,
      filter: ['all', ['==', ['get', 'nhom'], g.code], ...(l.filter ? [l.filter] : [])],
      layout: { 'line-cap': l.dash ? 'butt' : 'round', 'line-join': 'round', visibility: 'none' },
      paint: {
        'line-color': g.color,
        'line-opacity': 0.95,
        'line-width': widthExpr(g.width),
        ...(l.dash ? { 'line-dasharray': l.dash } : {}),
      },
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
  ROAD_LAYERS.forEach((l) => {
    const v = visible && groups.includes(l.group) ? 'visible' : 'none';
    [l.id, `${l.id}-vien`].forEach((id) => {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', v);
    });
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
    color.push('#8a94a3');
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
