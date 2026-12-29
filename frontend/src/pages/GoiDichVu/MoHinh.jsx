import { useEffect, useState } from 'react';
import { Alert, Button } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { useLang } from '../../i18n/useLang';
import { saas } from '../../api/saas';
import { tien } from './tien';

// Mô hình kinh doanh SaaS của chính MarLens (đề xuất của nhóm) và chỉ số tính từ đơn thanh toán thử.
const KHOI = [
  {
    ten: ['Khách hàng', 'Customers'],
    noi_dung: [
      'Shop online muốn mở điểm giao nhận, chuỗi bán lẻ nhỏ chọn nơi mở cửa hàng, công ty nghiên cứu thị trường cần số liệu theo xã/phường.',
      'Online shops opening pickup points, small retail chains choosing store sites, market research firms needing ward-level data.',
    ],
  },
  {
    ten: ['Giá trị', 'Value'],
    noi_dung: [
      'Gom dân số, POI, đường, công ty, sức mua ước lượng của 94 xã/phường Đà Nẵng trên một bản đồ, chấm điểm MPI theo ngành thay cho khảo sát thủ công ban đầu.',
      'One map with population, POIs, roads, companies and estimated spending power for 94 Đà Nẵng wards, plus an industry MPI score in place of a first manual survey.',
    ],
  },
  {
    ten: ['Kênh', 'Channels'],
    noi_dung: [
      'Website tự phục vụ: đăng ký miễn phí, dùng thử rồi nâng cấp ngay trên web (mô hình freemium). Tiếp cận qua hội nhóm người bán online, đối tác sàn TMĐT, hiệp hội doanh nghiệp.',
      'Self-serve website: free sign-up, try, then upgrade on the web (freemium). Reach sellers through online seller groups, e-commerce platform partners, business associations.',
    ],
  },
  {
    ten: ['Doanh thu', 'Revenue'],
    noi_dung: [
      'Thuê bao theo tháng hoặc năm (gói Pro, Doanh nghiệp); về sau có thể bán báo cáo theo yêu cầu.',
      'Monthly or yearly subscriptions (Pro, Business); custom reports later on.',
    ],
  },
  {
    ten: ['Chi phí', 'Costs'],
    noi_dung: [
      'Máy chủ và CSDL PostGIS, phí bản đồ WeMap theo lượt dùng, công cập nhật dữ liệu, chăm sóc khách hàng.',
      'Servers and the PostGIS database, WeMap map usage fees, data updates, customer support.',
    ],
  },
];

function Kpi({ label, value, hint }) {
  return (
    <div className="gd-kpi">
      <div className="gd-kpi-value">{value}</div>
      <div className="gd-kpi-label">{label}</div>
      {hint && <div className="gd-kpi-hint">{hint}</div>}
    </div>
  );
}

export default function MoHinh({ version }) {
  const { tr, tx } = useLang();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    saas.thongKe().then(
      (s) => { if (active) { setStats(s); setError(''); } },
      (e) => { if (active) setError(e.message); },
    );
    return () => { active = false; };
  }, [version, attempt]);

  const pct = (v) => (v == null ? '—' : `${(v * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`);

  return (
    <div className="ml-stack">
      <div className="gd-card">
        <h3 className="gd-h3">{tr('MarLens bán gì, bán cho ai', 'What MarLens sells, and to whom')}</h3>
        <dl className="gd-bmc">
          {KHOI.map((k) => (
            <div key={k.ten[0]}>
              <dt>{tx(k.ten)}</dt>
              <dd>{tx(k.noi_dung)}</dd>
            </div>
          ))}
        </dl>
        <p className="gd-note">{tr('Đề xuất của Nhóm 5, chưa kiểm chứng với khách hàng thật.', 'Team 5\'s proposal, not yet validated with real customers.')}</p>
      </div>

      <div className="gd-card">
        <div className="gd-card-head">
          <h3 className="gd-h3">{tr('Chỉ số kinh doanh (số thử)', 'Business metrics (test data)')}</h3>
          <Button size="small" icon={<ReloadOutlined />} onClick={() => setAttempt((n) => n + 1)} aria-label={tr('Tải lại', 'Reload')} />
        </div>
        {error && <Alert type="error" showIcon title={error} />}
        {stats && (
          <>
            <div className="gd-kpis">
              <Kpi label={tr('Tài khoản', 'Accounts')} value={stats.so_tai_khoan.toLocaleString('vi-VN')}
                hint={`${stats.theo_goi.pro ?? 0} Pro · ${stats.theo_goi.doanh_nghiep ?? 0} ${tr('DN', 'Biz')}`} />
              <Kpi label={tr('Tỷ lệ trả phí', 'Paid share')} value={pct(stats.ty_le_tra_phi)} />
              <Kpi label={tr('MRR (doanh thu định kỳ tháng)', 'MRR (monthly recurring revenue)')} value={tien(stats.mrr)} />
              <Kpi label={tr('Đã thu (thử)', 'Collected (test)')} value={tien(stats.doanh_thu_thu)}
                hint={tr(`Thanh toán thành công ${pct(stats.ty_le_thanh_toan_thanh_cong)} số đơn`, `${pct(stats.ty_le_thanh_toan_thanh_cong)} of orders paid`)} />
            </div>
            <p className="gd-note">{tr(
              'Tính từ tài khoản và đơn thanh toán thử trong CSDL của máy này, không phải doanh thu thật. MRR lấy số tiền thực trả (sau giảm giá) của đơn gần nhất, gói năm chia 12.',
              'Computed from test accounts and simulated orders on this machine, not real revenue. MRR uses the amount actually paid (after discounts) on the latest order; yearly plans are divided by 12.',
            )}</p>
          </>
        )}
      </div>
    </div>
  );
}
