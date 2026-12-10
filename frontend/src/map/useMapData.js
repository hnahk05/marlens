import { createContext, useContext } from 'react';

// Trạng thái bản đồ dùng chung mọi màn hình (provider ở MapDataContext.jsx).
export const MapDataCtx = createContext(null);
export const useMapData = () => useContext(MapDataCtx);

export const METRICS = {
  dan_so: { label: 'Dân số', unit: 'người' },
  mat_do: { label: 'Mật độ dân số', unit: 'người/km²' },
};
// Hiện chỉ Hà Nội có dữ liệu cấp xã (tỉnh thí điểm)
export const PILOT_PROVINCE = '01';
