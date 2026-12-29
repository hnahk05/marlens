import { useEffect, useState } from 'react';
import {
  Alert, Button, Segmented, Spin,
} from 'antd';
import { LockOutlined } from '@ant-design/icons';
import PageHeader from '../../components/PageHeader';
import { useLang } from '../../i18n/useLang';
import { useAuth } from '../../auth/useAuth';
import { api } from '../../api/client';
import { saas } from '../../api/saas';
import NganhOnline from './NganhOnline';
import XuHuong from './XuHuong';
import DonHang from './DonHang';
import './NhuCauOnline.css';

// Màn Nhu cầu khách hàng online: thị trường online theo ngành (số liệu có nguồn, cả nước),
// xu hướng tìm kiếm (file Google Trends người dùng tự tải) và đơn hàng của chính shop (gói trả phí).
export default function NhuCauOnline() {
  const { tr } = useLang();
  const { can } = useAuth();
  const [tab, setTab] = useState('nganh');
  const [data, setData] = useState(null);
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [nganh, setNganh] = useState('my_pham');

  useEffect(() => {
    let active = true;
    Promise.all([saas.nhuCauOnline(), api.nganh()]).then(
      ([d, c]) => { if (active) { setData(d); setCatalog(c); setError(''); } },
      (e) => { if (active) setError(e.message); },
    );
    return () => { active = false; };
  }, [attempt]);

  return (
    <section aria-labelledby="nco-title">
      <PageHeader
        id="nco-title"
        title={tr('Nhu cầu khách hàng online', 'Online customer demand')}
        sub={tr(
          'Khách mua gì trên mạng, quan tâm lúc nào và shop của bạn đang có khách ở đâu. Số liệu theo ngành là cấp cả nước, có ghi nguồn; chưa có nguồn công khai về đơn hàng online theo xã/phường.',
          'What people buy online, when they are interested, and where your shop\'s customers are. Industry figures are national and sourced; there is no public source of online orders by ward.',
        )}
      />
      <Segmented
        block
        value={tab}
        onChange={setTab}
        options={[
          { value: 'nganh', label: tr('Thị trường', 'Market') },
          { value: 'xu_huong', label: tr('Xu hướng', 'Trends') },
          { value: 'don_hang', label: <span>{!can('don_hang_rieng') && <LockOutlined style={{ marginRight: 4 }} />}{tr('Đơn hàng', 'Orders')}</span> },
        ]}
        style={{ marginBottom: 12 }}
      />
      {error && (
        <Alert type="error" showIcon title={tr('Không tải được dữ liệu từ backend.', 'Could not load data from the backend.')}
          description={error} action={<Button size="small" onClick={() => setAttempt((n) => n + 1)}>{tr('Thử lại', 'Retry')}</Button>} />
      )}
      {tab === 'nganh' && !data && !error && <Spin style={{ display: 'block', margin: '32px auto' }} />}
      {tab === 'nganh' && data && <NganhOnline data={data} nganh={nganh} setNganh={setNganh} />}
      {tab === 'xu_huong' && <XuHuong />}
      {tab === 'don_hang' && <DonHang catalog={catalog} />}
    </section>
  );
}
