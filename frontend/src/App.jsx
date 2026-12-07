import { Routes, Route, Navigate } from 'react-router-dom';
import { MapProvider } from './map/MapContext';
import { MapDataProvider } from './map/MapDataContext';
import AppLayout from './layout/AppLayout';
import BanDo from './pages/BanDo/BanDo';
import TimKiem from './pages/TimKiem/TimKiem';
import PhanTich from './pages/PhanTich/PhanTich';
import SoSanh from './pages/SoSanh/SoSanh';
import NguonDuLieu from './pages/NguonDuLieu/NguonDuLieu';

export default function App() {
  return (
    <MapProvider>
      <MapDataProvider>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<Navigate to="/ban-do" replace />} />
            <Route path="/ban-do" element={<BanDo />} />
            <Route path="/tim-kiem" element={<TimKiem />} />
            <Route path="/phan-tich" element={<PhanTich />} />
            <Route path="/so-sanh" element={<SoSanh />} />
            <Route path="/nguon-du-lieu" element={<NguonDuLieu />} />
          </Route>
        </Routes>
      </MapDataProvider>
    </MapProvider>
  );
}