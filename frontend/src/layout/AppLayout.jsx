import { Grid, Menu } from 'antd';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  EnvironmentOutlined, SearchOutlined, BarChartOutlined,
  SwapOutlined, DatabaseOutlined,
} from '@ant-design/icons';
import MapView from '../map/MapView';
import Legend from '../components/Legend';

const items = [
  { key: '/ban-do', icon: <EnvironmentOutlined />, label: 'Bản đồ' },
  { key: '/tim-kiem', icon: <SearchOutlined />, label: 'Tìm kiếm' },
  { key: '/phan-tich', icon: <BarChartOutlined />, label: 'Phân tích' },
  { key: '/so-sanh', icon: <SwapOutlined />, label: 'So sánh' },
  { key: '/nguon-du-lieu', icon: <DatabaseOutlined />, label: 'Nguồn' },
];

const NAV_W = 200;
const PANEL_W = 360;
const TAB_H = 56;

export default function AppLayout() {
  const { md } = Grid.useBreakpoint();
  const isDesktop = !!md;
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const selected = items.find((i) => pathname.startsWith(i.key))?.key;
  const selectedKeys = selected ? [selected] : [];

  return (
    <div style={{ position: 'relative', height: '100%', overflow: 'hidden' }}>
      {/* Bản đồ: chỉ tạo một lần, giữ nguyên khi đổi màn hình */}
      <div
        style={{
          position: 'absolute', top: 0, right: 0,
          bottom: isDesktop ? 0 : TAB_H,
          left: isDesktop ? NAV_W + PANEL_W : 0,
        }}
      >
        <MapView />
        <Legend />
      </div>

      {isDesktop ? (
        <>
          <div style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: NAV_W, background: '#fff', borderRight: '1px solid #eee' }}>
            <div style={{ padding: 16, fontWeight: 700, fontSize: 20 }}>MarLens</div>
            <Menu mode="inline" selectedKeys={selectedKeys} items={items} onClick={(e) => navigate(e.key)} style={{ border: 'none' }} />
          </div>
          <div style={{ position: 'absolute', top: 0, bottom: 0, left: NAV_W, width: PANEL_W, background: '#fff', overflow: 'auto', padding: 16 }}>
            <Outlet />
          </div>
        </>
      ) : (
        <>
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: TAB_H, height: '40%', background: '#fff', overflow: 'auto', padding: 12, borderRadius: '12px 12px 0 0', boxShadow: '0 -2px 8px rgba(0,0,0,.15)' }}>
            <Outlet />
          </div>
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: TAB_H, background: '#fff', borderTop: '1px solid #eee' }}>
            <Menu mode="horizontal" selectedKeys={selectedKeys} items={items.map((i) => ({ ...i, label: undefined }))} onClick={(e) => navigate(e.key)} style={{ justifyContent: 'space-around', border: 'none' }} />
          </div>
        </>
      )}
    </div>
  );
}