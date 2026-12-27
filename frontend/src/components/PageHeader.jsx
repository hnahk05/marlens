import { Typography } from 'antd';
import { useLocation } from 'react-router-dom';
import { navFor } from '../layout/nav';

// Đầu trang dùng chung: biểu tượng màn hình + tên màn hình + một câu nói màn hình này giúp gì.
// Nằm sát mép trên khung trái, nền trắng, tách khỏi phần nội dung bên dưới.
export default function PageHeader({ title, sub, extra, id }) {
  const { pathname } = useLocation();
  const Icon = navFor(pathname)?.Icon;
  return (
    <header className="ml-page-head">
      <div className="ml-page-head-row">
        {Icon && <span className="ml-page-icon" aria-hidden="true"><Icon /></span>}
        <div className="ml-page-head-text">
          <div className="ml-page-eyebrow">MarLens · Đà Nẵng</div>
          <Typography.Title level={4} id={id}>{title}</Typography.Title>
        </div>
        {extra}
      </div>
      {sub && <p className="ml-page-sub">{sub}</p>}
    </header>
  );
}
