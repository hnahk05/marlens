// Bản đồ nền: kiểu đường phố của WeMap hoặc ảnh vệ tinh.
// WeMap (wemap-gl-js) chưa có kiểu vệ tinh trong danh sách giao diện (osm-bright, carto, tomtom, ...),
// nên lấy ảnh từ dịch vụ World Imagery của Esri, thêm thành một lớp raster nằm DƯỚI các lớp dữ liệu
// của MarLens. Bản đồ vẫn do WeMap vẽ; chỉ phần nền đổi sang ảnh.
// Khi bật vệ tinh: ẩn các lớp vùng, đường, nền của kiểu WeMap; giữ lớp chữ (tên đường, địa danh)
// nếu bật "Nhãn" để vẫn đọc được tên khi nhìn ảnh.

import { setSatelliteLook } from './layers';

export const SAT = { source: 'nen-ve-tinh', layer: 'nen-ve-tinh' };

// Ghi công nguồn ảnh theo yêu cầu của Esri (hiện ở góc thông tin bản quyền của bản đồ)
export const SAT_ATTRIBUTION = 'Imagery © Esri, Maxar, Earthstar Geographics, and the GIS User Community';

const SAT_TILES = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

/**
 * Chụp lại danh sách lớp của kiểu WeMap ngay khi kiểu vừa nạp (sự kiện style.load),
 * trước khi MarLens thêm lớp của mình. Lưu cả trạng thái hiện/ẩn gốc để trả lại khi tắt vệ tinh.
 */
export function captureBase(map) {
  const layers = map.getStyle()?.layers ?? [];
  return layers
    .filter((l) => l.id !== SAT.layer)
    .map((l) => ({ id: l.id, type: l.type, vis: l.layout?.visibility ?? 'visible' }));
}

function setVis(map, id, vis) {
  if (map.getLayer(id) && map.getLayoutProperty(id, 'visibility') !== vis) {
    map.setLayoutProperty(id, 'visibility', vis);
  }
}

/**
 * Áp kiểu nền cho bản đồ.
 * base: kết quả captureBase của kiểu đang dùng; mode: 'map' | 'satellite'; labels: giữ chữ trên ảnh.
 */
export function applyBasemap(map, base, mode, labels) {
  if (!map || !base) return;
  const sat = mode === 'satellite';

  if (sat && !map.getSource(SAT.source)) {
    map.addSource(SAT.source, {
      type: 'raster',
      tiles: [SAT_TILES],
      tileSize: 256,
      // Ở Việt Nam ảnh rõ tới khoảng mức 18; phóng lớn hơn thì phóng to ảnh mức 18 thay vì báo "chưa có ảnh"
      maxzoom: 18,
      attribution: SAT_ATTRIBUTION,
    });
  }
  if (sat && !map.getLayer(SAT.layer)) {
    // Đặt ngay trên lớp nền (background) của kiểu WeMap -> mọi lớp khác, kể cả lớp MarLens, nằm trên ảnh
    const first = base.find((l) => l.type !== 'background' && map.getLayer(l.id));
    map.addLayer({ id: SAT.layer, type: 'raster', source: SAT.source, paint: { 'raster-fade-duration': 150 } }, first?.id);
  }
  if (map.getLayer(SAT.layer)) setVis(map, SAT.layer, sat ? 'visible' : 'none');

  setSatelliteLook(map, sat);

  base.forEach((l) => {
    if (!sat) setVis(map, l.id, l.vis);
    else if (l.type === 'symbol') setVis(map, l.id, labels ? l.vis : 'none');
    else setVis(map, l.id, 'none');
  });
}
