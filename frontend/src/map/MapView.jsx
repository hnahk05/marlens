import { useEffect, useRef, useState } from 'react';
import { Checkbox, Segmented } from 'antd';
import { WarningOutlined } from '@ant-design/icons';
import wemapgl from 'wemap-gl-js';
import 'wemap-gl-js/dist/wemap-gl.css';
import { useMap } from './useMap';
import { useLang } from '../i18n/useLang';
import { applyBasemap, captureBase } from './basemap';

const TOKEN = import.meta.env.VITE_WEMAP_TOKEN;
const NO_TOKEN = [
  'CHƯA ĐỌC ĐƯỢC TOKEN. Điền VITE_WEMAP_TOKEN trong frontend/.env rồi chạy lại npm run dev.',
  'WeMap token not found. Set VITE_WEMAP_TOKEN in frontend/.env and restart npm run dev.',
];

// Lựa chọn bản đồ nền được nhớ giữa các lần mở trang
const NEN_KEY = 'marlens-ban-do-nen';
function readNen() {
  try {
    const v = JSON.parse(localStorage.getItem(NEN_KEY) || '{}');
    return { mode: v.mode === 'satellite' ? 'satellite' : 'map', labels: v.labels !== false };
  } catch {
    return { mode: 'map', labels: true };
  }
}

// Chỉ file này được tạo bản đồ. Lớp dữ liệu do từng màn hình thêm qua useMap().
export default function MapView() {
  const ref = useRef(null);
  const { setMap } = useMap();
  const { tr, tx } = useLang();
  // Thiếu token thì báo ngay từ đầu, không cần setState trong effect
  const [status, setStatus] = useState(TOKEN ? ['Đang khởi tạo bản đồ...', 'Loading map...'] : NO_TOKEN);
  // Bản đồ nền: 'map' (đường phố WeMap) | 'satellite' (ảnh vệ tinh); labels: giữ tên đường, địa danh trên ảnh
  const [nen, setNen] = useState(readNen);
  const nenRef = useRef(nen);
  const mapRef = useRef(null);
  const baseRef = useRef(null);

  useEffect(() => {
    if (!TOKEN) return undefined;
    let map;
    try {
      map = new wemapgl.Map({
        accessToken: TOKEN,
        container: ref.current,
        style: 'wemap://osm-bright/style.json',
        center: [107.95, 15.75], // Đà Nẵng, [kinh độ, vĩ độ]
        zoom: 8.2,
      });
    } catch (err) {
      // Báo lỗi ở lượt render sau (không gọi setState đồng bộ trong effect)
      queueMicrotask(() => setStatus([`Lỗi khởi tạo: ${err.message}`, `Map init error: ${err.message}`]));
      return undefined;
    }
    mapRef.current = map;
    // Mỗi lần kiểu WeMap nạp xong (lúc đầu, hoặc khi đổi giao diện bằng WeStyleSelector):
    // chụp danh sách lớp gốc rồi áp lại nền đang chọn. Đăng ký ở đây, trước MapDataContext,
    // nên chạy trước khi các lớp dữ liệu MarLens được dựng lại -> chỉ chụp lớp của WeMap.
    const onStyleLoad = () => {
      baseRef.current = captureBase(map);
      applyBasemap(map, baseRef.current, nenRef.current.mode, nenRef.current.labels);
    };
    map.on('style.load', onStyleLoad);
    map.addControl(new wemapgl.NavigationControl(), 'bottom-right');
    map.addControl(new wemapgl.WeStyleSelector(), 'bottom-right');
    map.on('error', (e) => {
      console.error('WeMap lỗi:', e.error);
      setStatus([`WeMap lỗi: ${e.error?.message || 'xem Console'}`, `WeMap error: ${e.error?.message || 'see Console'}`]);
    });
    map.on('load', () => {
      setStatus('');
      setMap(map);
    });
    // Khung bản đồ đổi kích thước (chuyển bố cục máy tính <-> điện thoại, kéo cửa sổ)
    // mà sự kiện resize của window không bắt kịp -> vẽ lại theo kích thước mới.
    const ro = new ResizeObserver(() => {
      const el = ref.current;
      if (el && el.clientWidth > 0 && el.clientHeight > 0) map.resize();
    });
    ro.observe(ref.current);
    return () => {
      ro.disconnect();
      map.off('style.load', onStyleLoad);
      map.remove();
      mapRef.current = null;
      baseRef.current = null;
      setMap(null);
    };
  }, [setMap]); // setMap là setter của useState, không đổi -> bản đồ chỉ tạo một lần

  // Người dùng đổi nền -> áp ngay, nhớ lựa chọn
  useEffect(() => {
    nenRef.current = nen;
    try { localStorage.setItem(NEN_KEY, JSON.stringify(nen)); } catch { /* trình duyệt chặn lưu: bỏ qua */ }
    const map = mapRef.current;
    if (!map || !baseRef.current) return;
    try {
      applyBasemap(map, baseRef.current, nen.mode, nen.labels);
    } catch (err) {
      // Đang đổi kiểu WeMap giữa chừng: style.load sắp tới sẽ áp lại nền đang chọn
      console.warn('Chưa đổi được bản đồ nền:', err.message);
    }
  }, [nen]);

  const sat = nen.mode === 'satellite';

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      {!TOKEN && <div className="ml-map-empty" aria-hidden="true" />}
      <div ref={ref} style={{ width: '100%', height: '100%' }} />
      {TOKEN && (
        <div className="ml-basemap">
          <Segmented
            size="small"
            value={nen.mode}
            onChange={(mode) => setNen((v) => ({ ...v, mode }))}
            options={[
              { value: 'map', label: tr('Bản đồ', 'Map') },
              { value: 'satellite', label: tr('Vệ tinh', 'Satellite') },
            ]}
            aria-label={tr('Bản đồ nền', 'Basemap')}
          />
          {sat && (
            <Checkbox
              className="ml-basemap-labels"
              checked={nen.labels}
              onChange={(e) => setNen((v) => ({ ...v, labels: e.target.checked }))}
            >
              {tr('Tên đường, địa danh', 'Street and place names')}
            </Checkbox>
          )}
        </div>
      )}
      {status && (
        <div className="ml-map-status" role="status">
          <WarningOutlined />
          <span>{tx(status)}</span>
        </div>
      )}
    </div>
  );
}
