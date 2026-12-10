import { createContext, useContext } from 'react';

// Instance bản đồ WeMap dùng chung. Tách khỏi MapContext.jsx để file component chỉ export
// component (giữ Fast Refresh của Vite hoạt động, quy tắc react-refresh/only-export-components).
export const MapCtx = createContext(null);
export const useMap = () => useContext(MapCtx);
