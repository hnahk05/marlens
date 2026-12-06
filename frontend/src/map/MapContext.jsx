import { createContext, useContext, useState } from 'react';

const MapCtx = createContext(null);

export function MapProvider({ children }) {
  const [map, setMap] = useState(null);
  return <MapCtx.Provider value={{ map, setMap }}>{children}</MapCtx.Provider>;
}

export const useMap = () => useContext(MapCtx);