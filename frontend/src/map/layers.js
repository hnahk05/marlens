import {
  NO_DATA, PROVINCE_FILL, PROVINCE_LINE, WARD_FILL, WARD_LINE, HOVER_LINE, MATCH_LINE, classColors,
} from './colors';
import { poiColorExpr } from './poi';
import { bboxOf } from '../utils/geo';
import { initCompanies, initRoads } from './overlays';

export { bboxOf };

export const IDS = {
  provinces: { source: 'provinces', fill: 'provinces-fill', line: 'provinces-line', hover: 'provinces-hover', code: 'ma_tinh' },
  wards: { source: 'wards', fill: 'wards-fill', line: 'wards-line', hover: 'wards-hover', match: 'wards-match', code: 'ma_xa' },
  pois: { source: 'pois', circle: 'pois-circle' },
};

const EMPTY = { type: 'FeatureCollection', features: [] };
const FILL_DEFAULT = {
  provinces: { color: PROVINCE_FILL },
  wards: { color: WARD_FILL },
};

// Màu ranh giới theo bản đồ nền. Trên ảnh vệ tinh: tô rất nhạt để thấy đất, cây, nhà bên dưới,
// viền sáng để nổi trên nền tối. Màu tô theo chỉ số (choropleth) giữ nguyên ở cả hai nền.
const LOOK = {
  map: { provinces: { opacity: 0.05, line: PROVINCE_LINE }, wards: { opacity: 0.3, line: WARD_LINE }, hover: HOVER_LINE },
  satellite: { provinces: { opacity: 0, line: '#ffffff' }, wards: { opacity: 0.06, line: '#f1f5f9' }, hover: '#ffe066' },
};
let look = LOOK.map;

/** Đổi màu ranh giới cho hợp bản đồ nền (gọi từ basemap.js). Lớp chưa có thì nhận màu khi được tạo. */
export function setSatelliteLook(map, on) {
  look = on ? LOOK.satellite : LOOK.map;
  ['provinces', 'wards'].forEach((which) => {
    const ids = IDS[which];
    if (map.getLayer(ids.line)) map.setPaintProperty(ids.line, 'line-color', look[which].line);
    if (map.getLayer(ids.hover)) map.setPaintProperty(ids.hover, 'line-color', look.hover);
    // Chỉ đổi độ đậm khi lớp đang ở màu mặc định (không đè lên màu tô theo chỉ số)
    if (map.getLayer(ids.fill) && map.getPaintProperty(ids.fill, 'fill-color') === FILL_DEFAULT[which].color) {
      map.setPaintProperty(ids.fill, 'fill-opacity', look[which].opacity);
    }
  });
}

// Lọc "thuộc danh sách" bằng match (rỗng -> không khớp gì)
const inList = (field, list) => ['match', ['get', field], list.length ? list : ['__none__'], true, false];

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
      paint: { 'line-color': look.hover, 'line-width': 3 },
    });
  }
}

// Tạo (nếu chưa có) các lớp. Gọi nhiều lần vẫn an toàn.
// Thứ tự từ dưới lên: thành phố -> xã/phường -> đường -> POI -> công ty.
export function initLayers(map) {
  ensure(map, IDS.provinces, { fill: PROVINCE_FILL, opacity: look.provinces.opacity, line: look.provinces.line, width: 3 });
  ensure(map, IDS.wards, { fill: WARD_FILL, opacity: look.wards.opacity, line: look.wards.line, width: 1 });

  // Viền cam cho xã/phường được chọn từ tìm kiếm hoặc kết quả lọc
  if (!map.getLayer(IDS.wards.match)) {
    map.addLayer({
      id: IDS.wards.match, type: 'line', source: IDS.wards.source,
      filter: inList('ma_xa', []),
      paint: { 'line-color': MATCH_LINE, 'line-width': 3 },
    });
  }

  if (!map.getSource(IDS.pois.source)) map.addSource(IDS.pois.source, { type: 'geojson', data: EMPTY });
  if (!map.getLayer(IDS.pois.circle)) {
    map.addLayer({
      id: IDS.pois.circle, type: 'circle', source: IDS.pois.source,
      paint: {
        'circle-color': poiColorExpr(),
        // bán kính nội suy theo zoom
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 2.5, 14, 5, 17, 8],
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 1,
      },
    });
  }
  initRoads(map, IDS.pois.circle);
  initCompanies(map);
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
  setMatch(map, []);
}

export function setPois(map, geojson) {
  initLayers(map);
  map.getSource(IDS.pois.source).setData(geojson ?? EMPTY);
}

export function setPoiTypes(map, types) {
  if (map.getLayer(IDS.pois.circle)) map.setFilter(IDS.pois.circle, inList('loai', types));
}

export function setPoiVisible(map, visible) {
  if (map.getLayer(IDS.pois.circle)) {
    map.setLayoutProperty(IDS.pois.circle, 'visibility', visible ? 'visible' : 'none');
  }
}

// which: 'provinces' | 'wards'; code = mã vùng, null để bỏ viền đậm
export function setHover(map, which, code) {
  const ids = IDS[which];
  if (map.getLayer(ids.hover)) map.setFilter(ids.hover, ['==', ['get', ids.code], code ?? '']);
}

// Viền cam cho danh sách mã xã/phường
export function setMatch(map, codes) {
  if (map.getLayer(IDS.wards.match)) map.setFilter(IDS.wards.match, inList('ma_xa', codes));
}

// fillVisible tách riêng: lớp dân số tô màu xã/phường kể cả khi đang tắt viền xã/phường
export function setLayerVisible(map, which, visible, fillVisible = visible) {
  const ids = IDS[which];
  const set = (id, on) => {
    if (id && map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
  };
  set(ids.fill, fillVisible);
  for (const id of [ids.line, ids.hover, ids.match]) set(id, visible);
}

// Biểu thức tô màu theo thang chung: số -> màu theo bậc, null/thiếu -> xám.
export function choroplethColor(field, breaks) {
  const colors = classColors(breaks.length + 1);
  let byValue = colors[0];
  if (breaks.length) {
    byValue = ['step', ['number', ['get', field]], colors[0]];
    breaks.forEach((b, i) => byValue.push(b, colors[i + 1]));
  }
  return ['case', ['==', ['typeof', ['get', field]], 'number'], byValue, NO_DATA];
}

// Nhạt dần khi phóng to để thấy được đường và địa danh bên dưới
const CHOROPLETH_OPACITY = ['interpolate', ['linear'], ['zoom'], 10, 0.7, 14, 0.18];

// Tô màu trực tiếp lên lớp fill có sẵn (giữ nguyên bấm/di chuột)
export function applyChoropleth(map, which, field, breaks) {
  const id = IDS[which].fill;
  if (!map.getLayer(id)) return;
  map.setPaintProperty(id, 'fill-color', choroplethColor(field, breaks));
  map.setPaintProperty(id, 'fill-opacity', CHOROPLETH_OPACITY);
}

export function resetFill(map, which) {
  const id = IDS[which].fill;
  if (!map.getLayer(id)) return;
  map.setPaintProperty(id, 'fill-color', FILL_DEFAULT[which].color);
  map.setPaintProperty(id, 'fill-opacity', look[which].opacity);
}

export function fitToBbox(map, bbox, options = {}) {
  // Khung bản đồ chưa có kích thước (đang ẩn/đổi cỡ) thì fitBounds ném lỗi NaN làm trắng cả app (BUG-G4-04)
  const box = map.getContainer?.();
  if (!bbox?.every(Number.isFinite) || (box && (!box.clientWidth || !box.clientHeight))) return;
  const fit = () => map.fitBounds([[bbox[0], bbox[1]], [bbox[2], bbox[3]]], {
    padding: 40, maxZoom: 12, duration: 800, ...options,
  });
  try {
    fit();
  } catch {
    // Khung đã có kích thước nhưng bản đồ chưa cập nhật theo: đo lại rồi thử một lần nữa
    try {
      map.resize();
      fit();
    } catch (e) {
      console.warn('Bỏ qua fitBounds:', e.message);
    }
  }
}

// Dùng ở GĐ4 (TV4 gọi qua useMap())
export const flyToArea = fitToBbox;

// Lớp tô màu riêng theo id (GĐ4: showMpiLayer dựa trên hàm này)
export function showChoropleth(map, id, geojson, field, breaks) {
  if (map.getSource(id)) map.getSource(id).setData(geojson);
  else map.addSource(id, { type: 'geojson', data: geojson });
  if (!map.getLayer(id)) {
    map.addLayer({
      id, type: 'fill', source: id,
      paint: { 'fill-color': choroplethColor(field, breaks), 'fill-opacity': CHOROPLETH_OPACITY },
    });
  }
}