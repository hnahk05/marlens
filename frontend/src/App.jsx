import { Routes, Route, Navigate } from 'react-router-dom';
import { MapProvider } from './map/MapContext';
import { MapDataProvider } from './map/MapDataContext';
import AppLayout from './layout/AppLayout';
import BanDo from './pages/BanDo/BanDo';
import TimKiem from './pages/TimKiem/TimKiem';
import PhanTich from './pages/PhanTich/PhanTich';
import NguonDuLieu from './pages/NguonDuLieu/NguonDuLieu';
import ThiTruong from './pages/ThiTruong/ThiTruong';
import VungPhucVu from './pages/VungPhucVu/VungPhucVu';
import DoanhNghiep from './pages/DoanhNghiep/DoanhNghiep';
import NhuCauOnline from './pages/NhuCauOnline/NhuCauOnline';
import GoiDichVu from './pages/GoiDichVu/GoiDichVu';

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
            {/* So sánh đã gộp vào Phân tích & So sánh; giữ đường dẫn cũ cho link đã lưu */}
            <Route path="/so-sanh" element={<Navigate to="/phan-tich" replace />} />
            <Route path="/thi-truong" element={<ThiTruong />} />
            <Route path="/vung-phuc-vu" element={<VungPhucVu />} />
            <Route path="/doanh-nghiep" element={<DoanhNghiep />} />
            <Route path="/nhu-cau-online" element={<NhuCauOnline />} />
            <Route path="/goi-dich-vu" element={<GoiDichVu />} />
            {/* Đường dẫn ngắn cho trang bảng giá */}
            <Route path="/bang-gia" element={<Navigate to="/goi-dich-vu" replace />} />
            <Route path="/nguon-du-lieu" element={<NguonDuLieu />} />
          </Route>
        </Routes>
      </MapDataProvider>
    </MapProvider>
  );
}