import { Grid, Menu } from 'antd';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  EnvironmentOutlined, SearchOutlined, BarChartOutlined,
  DatabaseOutlined, ShopOutlined, AimOutlined, ApartmentOutlined,
} from '@ant-design/icons';
import MapView from '../map/MapView';
import Legend from '../components/Legend';
import Logo from '../components/Logo';
import { BRAND } from '../theme';
import LangSwitch from '../i18n/LangSwitch';
import { useLang } from '../i18n/useLang';

const menu = (tr) => [
  { key: '/ban-do', icon: <EnvironmentOutlined />, label: tr('Bản đồ', 'Map') },
  { key: '/tim-kiem', icon: <SearchOutlined />, label: tr('Tìm kiếm & Lọc', 'Search & Filter') },
  { key: '/phan-tich', icon: <BarChartOutlined />, label: tr('Phân tích & So sánh', 'Analysis & Compare') },
  { key: '/thi-truong', icon: <ShopOutlined />, label: tr('Thị trường & Nhu cầu', 'Market & Needs') },
  { key: '/vung-phuc-vu', icon: <AimOutlined />, label: tr('Vùng phục vụ', 'Service area') },
  { key: '/doanh-nghiep', icon: <ApartmentOutlined />, label: tr('Doanh nghiệp', 'Businesses') },
  { key: '/nguon-du-lieu', icon: <DatabaseOutlined />, label: tr('Nguồn dữ liệu', 'Data sources') },
];

const NAV_W = 236;
const PANEL_W = 360;
// Phân tích & So sánh, Thị trường & Nhu cầu, Vùng phục vụ, Doanh nghiệp có bảng, biểu đồ nên cần khung rộng hơn.
const PANEL_W_WIDE = 440;
const TAB_H = 56;

export default function AppLayout() {
  const { md } = Grid.useBreakpoint();
  const isDesktop = !!md;
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { tr } = useLang();
  const items = menu(tr);
  const selected = items.find((i) => pathname.startsWith(i.key))?.key;
  const selectedKeys = selected ? [selected] : [];
  const panelW = ['/phan-tich', '/thi-truong', '/vung-phuc-vu', '/doanh-nghiep'].some((p) => pathname.startsWith(p)) ? PANEL_W_WIDE : PANEL_W;

  return (
    <div style={{ position: 'relative', height: '100%', overflow: 'hidden' }}>
      {/* Bản đồ: chỉ tạo một lần, giữ nguyên khi đổi màn hình */}
      <div
        style={{
          position: 'absolute', top: 0, right: 0,
          // Điện thoại: dừng ở mép khung dưới (40%) để nút bản đồ không đè lên công tắc lớp
          bottom: isDesktop ? 0 : `calc(40% + ${TAB_H - 14}px)`,
          left: isDesktop ? NAV_W + panelW : 0,
        }}
      >
        <MapView />
        <Legend />
        {!isDesktop && <LangSwitch className="ml-lang-float" />}
      </div>

      {isDesktop ? (
        <>
          <nav className="ml-nav" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: NAV_W }}>
            <div className="ml-brand">
              <Logo />
              <div>
                <div className="ml-brand-name">MarLens</div>
                <div className="ml-brand-sub">{tr('Bản đồ dữ liệu Đà Nẵng', 'Đà Nẵng data map')}</div>
              </div>
            </div>
            <div className="ml-lang">
              <span>{tr('Ngôn ngữ', 'Language')}</span>
              <LangSwitch />
            </div>
            <Menu mode="inline" selectedKeys={selectedKeys} items={items} onClick={(e) => navigate(e.key)} style={{ border: 'none', background: 'transparent' }} />
            <div className="ml-nav-foot">
              {tr('Nhóm 5 · Thương mại điện tử', 'Team 5 · E-commerce course')}
              <br />
              {tr('Bản đồ nền: WeMap', 'Base map: WeMap')}
            </div>
          </nav>
          <div className="ml-panel" style={{ position: 'absolute', top: 0, bottom: 0, left: NAV_W, width: panelW, overflow: 'auto', padding: '20px 16px' }}>
            <Outlet />
          </div>
        </>
      ) : (
        <>
          <div className="ml-panel" style={{ position: 'absolute', left: 0, right: 0, bottom: TAB_H, height: '40%', overflow: 'auto', padding: 12, borderRadius: '14px 14px 0 0', boxShadow: '0 -4px 14px rgba(13,36,64,.15)' }}>
            <Outlet />
          </div>
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: TAB_H, background: '#fff', borderTop: `1px solid ${BRAND.border}` }}>
            <Menu mode="horizontal" selectedKeys={selectedKeys} items={items.map((i) => ({ ...i, label: undefined }))} onClick={(e) => navigate(e.key)} style={{ justifyContent: 'space-around', border: 'none', background: 'transparent', lineHeight: `${TAB_H}px` }} />
          </div>
        </>
      )}
    </div>
  );
}
