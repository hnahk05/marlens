import {
  EnvironmentOutlined, SearchOutlined, BarChartOutlined,
  DatabaseOutlined, ShopOutlined, AimOutlined, ApartmentOutlined,
  LineChartOutlined, CrownOutlined,
} from '@ant-design/icons';

// Danh sách màn hình dùng chung cho thanh điều hướng (AppLayout) và đầu trang (PageHeader).
// label: tên đầy đủ; short: tên ngắn dưới biểu tượng; tab: tên ngắn hơn cho thanh tab điện thoại (nếu cần); wide: khung trái rộng hơn (có bảng, biểu đồ).
export const NAV = [
  { key: '/ban-do', Icon: EnvironmentOutlined, label: ['Bản đồ', 'Map'], short: ['Bản đồ', 'Map'] },
  { key: '/tim-kiem', Icon: SearchOutlined, label: ['Tìm kiếm & Lọc', 'Search & Filter'], short: ['Tìm kiếm', 'Search'] },
  { key: '/phan-tich', Icon: BarChartOutlined, label: ['Phân tích & So sánh', 'Analysis & Compare'], short: ['Phân tích', 'Analysis'], wide: true },
  { key: '/thi-truong', Icon: ShopOutlined, label: ['Thị trường & Nhu cầu', 'Market & Needs'], short: ['Thị trường', 'Market'], wide: true },
  { key: '/vung-phuc-vu', Icon: AimOutlined, label: ['Vùng phục vụ', 'Service area'], short: ['Phục vụ', 'Service'], wide: true },
  { key: '/doanh-nghiep', Icon: ApartmentOutlined, label: ['Doanh nghiệp', 'Businesses'], short: ['Doanh nghiệp', 'Business'], tab: ['Công ty', 'Business'], wide: true },
  { key: '/nhu-cau-online', Icon: LineChartOutlined, label: ['Nhu cầu khách hàng online', 'Online customer demand'], short: ['Online', 'Online'], wide: true },
  { key: '/goi-dich-vu', Icon: CrownOutlined, label: ['Gói dịch vụ & Tài khoản', 'Plans & Account'], short: ['Gói', 'Plans'], wide: true },
  { key: '/nguon-du-lieu', Icon: DatabaseOutlined, label: ['Nguồn dữ liệu', 'Data sources'], short: ['Dữ liệu', 'Data'] },
];

export const navFor = (pathname) => NAV.find((i) => pathname.startsWith(i.key));
