import { useEffect, useRef, useState } from 'react';
import wemapgl from 'wemap-gl-js';
import 'wemap-gl-js/dist/wemap-gl.css';
import { useMap } from './MapContext';

// Chỉ file này được tạo bản đồ. Lớp dữ liệu do từng màn hình thêm qua useMap().
export default function MapView() {
  const ref = useRef(null);
  const { setMap } = useMap();
  const [status, setStatus] = useState('Đang khởi tạo bản đồ...');

  useEffect(() => {
    const token = import.meta.env.VITE_WEMAP_TOKEN;
    if (!token) {
      setStatus('CHƯA ĐỌC ĐƯỢC TOKEN. Kiểm tra frontend/.env rồi chạy lại npm run dev.');
      return;
    }
    let map;
    try {
      map = new wemapgl.Map({
        accessToken: token,
        container: ref.current,
        style: 'wemap://osm-bright/style.json',
        center: [106.0, 16.0], // [kinh độ, vĩ độ]
        zoom: 4.8,
      });
    } catch (err) {
      setStatus('Lỗi khởi tạo: ' + err.message);
      return;
    }
    map.addControl(new wemapgl.NavigationControl(), 'bottom-right');
    map.addControl(new wemapgl.WeStyleSelector(), 'bottom-right');
    map.on('error', (e) => {
      console.error('WeMap lỗi:', e.error);
      setStatus('WeMap lỗi: ' + (e.error?.message || 'xem Console'));
    });
    map.on('load', () => {
      setStatus('');
      setMap(map);
    });
    return () => { map.remove(); setMap(null); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setMap]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', background: '#e8eef2' }}>
      <div ref={ref} style={{ width: '100%', height: '100%' }} />
      {status && (
        <div style={{ position: 'absolute', top: 12, left: 12, right: 12, padding: 8, background: '#fff8e1', border: '1px solid #f0c36d', borderRadius: 6, fontSize: 13 }}>
          {status}
        </div>
      )}
    </div>
  );
}