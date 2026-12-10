import { useState } from 'react';
import { MapCtx } from './useMap';

// Giữ instance bản đồ dùng chung; hook useMap() nằm ở ./useMap.js
export function MapProvider({ children }) {
  const [map, setMap] = useState(null);
  return <MapCtx.Provider value={{ map, setMap }}>{children}</MapCtx.Provider>;
}
