import { useEffect, useState } from 'react';
import { Alert, Button, Segmented, Spin } from 'antd';
import { useSearchParams } from 'react-router-dom';
import PageHeader from '../../components/PageHeader';
import { useLang } from '../../i18n/useLang';
import { useAuth } from '../../auth/useAuth';
import { saas } from '../../api/saas';
import BangGia from './BangGia';
import TaiKhoan from './TaiKhoan';
import MoHinh from './MoHinh';
import ThanhToanModal from './ThanhToanModal';
import './GoiDichVu.css';

// Màn Gói dịch vụ & Tài khoản: MarLens như một sản phẩm SaaS bán cho doanh nghiệp.
// Bảng giá 3 gói, đăng ký/đăng nhập, mua gói qua thanh toán thử, mô hình kinh doanh.
const TABS = ['bang_gia', 'tai_khoan', 'mo_hinh'];

export default function GoiDichVu() {
  const { tr } = useLang();
  const { account } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = TABS.includes(params.get('tab')) ? params.get('tab') : 'bang_gia';
  const setTab = (t) => setParams(t === 'bang_gia' ? {} : { tab: t }, { replace: true });
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [cycle, setCycle] = useState('thang');
  const [buying, setBuying] = useState(null); // mã gói đang mua
  const [pending, setPending] = useState(null); // gói đã chọn khi chưa đăng nhập
  const [version, setVersion] = useState(0); // tăng sau mỗi lần mua để tải lại lịch sử, chỉ số

  useEffect(() => {
    let active = true;
    saas.bangGia().then(
      (d) => { if (active) { setData(d); setError(''); } },
      (e) => { if (active) setError(e.message); },
    );
    return () => { active = false; };
  }, [attempt]);

  // Đăng nhập xong thì mở luôn bước thanh toán của gói đã chọn
  const muaGoi = buying ?? (account ? pending : null);

  const choose = (ma) => {
    if (ma === 'mien_phi') { setTab('tai_khoan'); return; }
    if (!account) { setPending(ma); setTab('tai_khoan'); return; }
    setBuying(ma);
  };

  return (
    <section aria-labelledby="gd-title">
      <PageHeader
        id="gd-title"
        title={tr('Gói dịch vụ & Tài khoản', 'Plans & Account')}
        sub={tr(
          'MarLens bán theo mô hình SaaS (phần mềm thuê bao trên web): dùng miễn phí các tính năng xem và phân tích, trả phí để xuất báo cáo và phân tích đơn hàng online của shop. Thanh toán ở đây là thanh toán thử.',
          'MarLens is sold as SaaS (subscription web software): viewing and analysis are free, paid plans add report export and online order analysis. Payment here is simulated.',
        )}
      />
      <Segmented
        block
        value={tab}
        onChange={setTab}
        options={[
          { value: 'bang_gia', label: tr('Bảng giá', 'Pricing') },
          { value: 'tai_khoan', label: tr('Tài khoản', 'Account') },
          { value: 'mo_hinh', label: tr('Mô hình KD', 'Business') },
        ]}
        style={{ marginBottom: 12 }}
      />
      {error && (
        <Alert type="error" showIcon title={tr('Không tải được bảng giá từ backend.', 'Could not load pricing from the backend.')}
          description={error} action={<Button size="small" onClick={() => setAttempt((n) => n + 1)}>{tr('Thử lại', 'Retry')}</Button>} />
      )}
      {!data && !error && <Spin style={{ display: 'block', margin: '32px auto' }} />}
      {data && pending && !account && tab === 'tai_khoan' && (
        <Alert type="info" showIcon style={{ marginBottom: 12 }}
          title={tr('Tạo tài khoản hoặc đăng nhập để tiếp tục mua gói.', 'Create an account or sign in to continue.')} />
      )}
      {data && tab === 'bang_gia' && <BangGia data={data} cycle={cycle} setCycle={setCycle} onChoose={choose} />}
      {data && tab === 'tai_khoan' && <TaiKhoan data={data} version={version} onUpgrade={() => setTab('bang_gia')} />}
      {data && tab === 'mo_hinh' && <MoHinh version={version} />}
      {data && muaGoi && (
        <ThanhToanModal
          goi={muaGoi}
          cycle={cycle}
          data={data}
          onClose={(paid) => {
            setBuying(null);
            setPending(null);
            setVersion((n) => n + 1);
            if (paid) setTab('tai_khoan');
          }}
        />
      )}
    </section>
  );
}
