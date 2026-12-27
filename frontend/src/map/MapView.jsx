import { useEffect, useRef, useState } from 'react';
import wemapgl from 'wemap-gl-js';
import 'wemap-gl-js/dist/wemap-gl.css';
import { useMap } from './useMap';
import { useLang } from '../i18n/useLang';

const TOKEN = import.meta.env.VITE_WEMAP_TOKEN;
const NO_TOKEN = [
  'CHƯA ĐỌC ĐƯỢC TOKEN. Điền VITE_WEMAP_TOKEN trong frontend/.env rồi chạy lại npm run dev.',
  'WeMap token not found. Set VITE_WEMAP_TOKEN in frontend/.env and restart npm run dev.',
];

// Chỉ file này được tạo bản đồ. Lớp dữ liệu do từng màn hình thêm qua useMap().
export default function MapView() {
  const ref = useRef(null);
  const { setMap } = useMap();
  const { tx } = useLang();
  // Thiếu token thì báo ngay từ đầu, không cần setState trong effect
  const [status, setStatus] = useState(TOKEN ? ['Đang khởi tạo bản đồ...', 'Loading map...'] : NO_TOKEN);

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
    return () => { ro.disconnect(); map.remove(); setMap(null); };
  }, [setMap]); // setMap là setter của useState, không đổi -> bản đồ chỉ tạo một lần

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', background: '#e8eef2' }}>
      <div ref={ref} style={{ width: '100%', height: '100%' }} />
      {status && (
        <div style={{ position: 'absolute', top: 12, left: 12, right: 12, padding: 8, background: '#fff8e1', border: '1px solid #f0c36d', borderRadius: 6, fontSize: 13 }}>
          {tx(status)}
        </div>
      )}
    </div>
  );
}
