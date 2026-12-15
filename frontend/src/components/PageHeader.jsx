import { Typography } from 'antd';

// Đầu trang dùng chung: tên màn hình + một câu nói màn hình này giúp gì cho người dùng.
export default function PageHeader({ title, sub, extra, id }) {
  return (
    <header className="ml-page-head">
      <div className="ml-page-head-row">
        <Typography.Title level={4} id={id}>{title}</Typography.Title>
        {extra}
      </div>
      {sub && <p className="ml-page-sub">{sub}</p>}
    </header>
  );
}
