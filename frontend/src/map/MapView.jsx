import { useEffect, useRef } from 'react';
import wemapgl from 'wemap-gl-js';
import 'wemap-gl-js/dist/wemap-gl.css';
import { useMap } from './MapContext';
import { addActiveLayers } from './layers';

export default function MapView() {
  const ref = useRef(null);
  const { setMap } = useMap();

  useEffect(() => {
    const token = import.meta.env.VITE_WEMAP_TOKEN;
    if (!token) {
      console.warn('Chưa có VITE_WEMAP_TOKEN trong frontend/.env, bản đồ chưa hiện.');
      return;
    }
    const map = new wemapgl.Map({
      accessToken: token,
      container: ref.current,
      style: 'wemap://osm-bright/style.json',
      center: [106.0, 16.0], // [kinh độ, vĩ độ]
      zoom: 4.8,
    });
    map.addControl(new wemapgl.NavigationControl(), 'bottom-right');
    map.addControl(new wemapgl.WeStyleSelector(), 'bottom-right');
    map.on('error', (e) => console.error('WeMap lỗi:', e.error));
    map.on('load', () => { addActiveLayers(map); setMap(map); });
    return () => { map.remove(); setMap(null); };
  }, []);

  return (
    <div ref={ref} style={{ width: '100%', height: '100%', background: '#e8eef2' }} />
  );
}