import { useState } from 'react';
import {
  Button, Dropdown, Tooltip, message,
} from 'antd';
import { DownloadOutlined, LockOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useLang } from '../i18n/useLang';
import { useAuth } from '../auth/useAuth';
import { saas } from '../api/saas';

// Nút xuất báo cáo xếp hạng MPI ra CSV (gói Pro: ngành đang chọn; gói Doanh nghiệp: thêm cả 7 ngành).
// Gói Miễn phí thấy nút có ổ khóa, bấm thì chuyển tới bảng giá.
export default function XuatBaoCao({ nganh }) {
  const { tr } = useLang();
  const { can, token } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  if (!can('xuat_bao_cao')) {
    return (
      <Tooltip title={tr('Xuất báo cáo CSV có ở gói Pro và Doanh nghiệp', 'CSV export is in the Pro and Business plans')}>
        <Button size="small" icon={<LockOutlined />} onClick={() => navigate('/goi-dich-vu')}>
          {tr('Xuất CSV', 'Export CSV')}
        </Button>
      </Tooltip>
    );
  }

  const run = async (ma) => {
    setBusy(true);
    try { await saas.xuatMpi(token, ma); } catch (e) { message.error(e.detail || e.message); }
    setBusy(false);
  };

  if (!can('bao_cao_moi_nganh')) {
    return (
      <Button size="small" icon={<DownloadOutlined />} loading={busy} disabled={!nganh} onClick={() => run(nganh)}>
        {tr('Xuất CSV', 'Export CSV')}
      </Button>
    );
  }
  return (
    <Dropdown
      trigger={['click']}
      menu={{
        items: [
          { key: 'mot', label: tr('Ngành đang chọn', 'Selected industry'), disabled: !nganh },
          { key: 'tat_ca', label: tr('Cả 7 ngành (một file)', 'All 7 industries (one file)') },
        ],
        onClick: ({ key }) => run(key === 'mot' ? nganh : 'tat_ca'),
      }}
    >
      <Button size="small" icon={<DownloadOutlined />} loading={busy}>{tr('Xuất CSV', 'Export CSV')}</Button>
    </Dropdown>
  );
}
