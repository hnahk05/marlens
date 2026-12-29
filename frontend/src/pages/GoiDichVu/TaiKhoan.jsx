import { useEffect, useState } from 'react';
import {
  Alert, Button, Descriptions, Form, Input, Popconfirm, Segmented, Table, Tag,
} from 'antd';
import { useLang } from '../../i18n/useLang';
import { useAuth } from '../../auth/useAuth';
import { saas } from '../../api/saas';
import { CHU_KY, TRANG_THAI, tien } from './tien';

function DangNhapForm({ onDone }) {
  const { tr } = useLang();
  const { login, register } = useAuth();
  const [mode, setMode] = useState('dang_ky');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (v) => {
    setBusy(true); setError('');
    try {
      if (mode === 'dang_ky') await register(v);
      else await login({ email: v.email, mat_khau: v.mat_khau });
      onDone?.();
    } catch (e) { setError(e.detail || e.message); }
    setBusy(false);
  };

  return (
    <div className="gd-card">
      <Segmented
        block
        value={mode}
        onChange={(m) => { setMode(m); setError(''); }}
        options={[{ value: 'dang_ky', label: tr('Đăng ký', 'Sign up') }, { value: 'dang_nhap', label: tr('Đăng nhập', 'Sign in') }]}
        style={{ marginBottom: 14 }}
      />
      {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 12 }} />}
      <Form layout="vertical" onFinish={submit} requiredMark={false} key={mode}>
        {mode === 'dang_ky' && (
          <>
            <Form.Item name="ho_ten" label={tr('Họ tên', 'Full name')} rules={[{ required: true, message: tr('Nhập họ tên', 'Enter your name') }]}>
              <Input autoComplete="name" maxLength={80} />
            </Form.Item>
            <Form.Item name="doanh_nghiep" label={tr('Doanh nghiệp, cửa hàng (không bắt buộc)', 'Company or shop (optional)')}>
              <Input autoComplete="organization" maxLength={120} />
            </Form.Item>
          </>
        )}
        <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email', message: tr('Nhập email hợp lệ', 'Enter a valid email') }]}>
          <Input autoComplete="email" maxLength={120} />
        </Form.Item>
        <Form.Item
          name="mat_khau"
          label={tr('Mật khẩu', 'Password')}
          rules={[{ required: true, min: mode === 'dang_ky' ? 8 : 1, message: tr('Mật khẩu ít nhất 8 ký tự', 'At least 8 characters') }]}
        >
          <Input.Password autoComplete={mode === 'dang_ky' ? 'new-password' : 'current-password'} maxLength={128} />
        </Form.Item>
        <Button type="primary" htmlType="submit" block loading={busy}>
          {mode === 'dang_ky' ? tr('Tạo tài khoản miễn phí', 'Create a free account') : tr('Đăng nhập', 'Sign in')}
        </Button>
      </Form>
      <p className="gd-note">{tr(
        'Tài khoản lưu trong CSDL của máy đang chạy MarLens, mật khẩu được băm (PBKDF2), không lưu bản gốc. Đây là bản demo, hãy dùng email và mật khẩu thử.',
        'Accounts are stored in the database of the machine running MarLens; passwords are hashed (PBKDF2), never stored as typed. This is a demo, so use a test email and password.',
      )}</p>
    </div>
  );
}

export default function TaiKhoan({ data, onUpgrade, version }) {
  const { tr, tx } = useLang();
  const { account, token, logout, setAccount, checking } = useAuth();
  const [orders, setOrders] = useState(null);

  useEffect(() => {
    if (!token || !account) return undefined;
    let active = true;
    saas.dsDon(token).then((d) => { if (active) setOrders(d); }, () => {});
    return () => { active = false; };
  }, [token, account, version]);

  if (checking) return null;
  if (!account) return <DangNhapForm />;

  const plan = data.goi.find((g) => g.ma === account.goi);
  const het = account.het_han ? new Date(account.het_han) : null;

  return (
    <div className="ml-stack">
      <div className="gd-card">
        <Descriptions size="small" column={1}>
          <Descriptions.Item label={tr('Họ tên', 'Name')}>{account.ho_ten}</Descriptions.Item>
          <Descriptions.Item label="Email">{account.email}</Descriptions.Item>
          {account.doanh_nghiep && <Descriptions.Item label={tr('Doanh nghiệp', 'Company')}>{account.doanh_nghiep}</Descriptions.Item>}
          <Descriptions.Item label={tr('Gói hiện tại', 'Current plan')}>
            <Tag color={account.goi === 'mien_phi' ? 'default' : 'blue'}>{tx(plan?.ten ?? account.goi)}</Tag>
            {account.chu_ky && tx(CHU_KY[account.chu_ky])}
          </Descriptions.Item>
          {het && account.goi !== 'mien_phi' && (
            <Descriptions.Item label={tr('Hết hạn', 'Expires')}>{het.toLocaleDateString('vi-VN')}</Descriptions.Item>
          )}
        </Descriptions>
        {account.goi === 'mien_phi' && account.goi_da_mua !== 'mien_phi' && (
          <Alert type="info" showIcon title={tr('Gói trả phí đã hết hạn, tài khoản về gói Miễn phí.', 'Your paid plan expired; the account is back on Free.')} style={{ marginBottom: 10 }} />
        )}
        <div className="gd-account-actions">
          <Button type="primary" onClick={onUpgrade}>
            {account.goi === 'mien_phi' ? tr('Nâng cấp gói', 'Upgrade') : tr('Gia hạn, đổi gói', 'Renew or change plan')}
          </Button>
          {account.goi !== 'mien_phi' && (
            <Popconfirm
              title={tr('Về gói Miễn phí ngay?', 'Switch to Free now?')}
              description={tr('Bản demo không hoàn tiền phần còn lại.', 'The demo does not refund the remaining time.')}
              okText={tr('Về Miễn phí', 'Switch')}
              cancelText={tr('Không', 'No')}
              onConfirm={() => saas.veMienPhi(token).then(setAccount)}
            >
              <Button>{tr('Về gói Miễn phí', 'Switch to Free')}</Button>
            </Popconfirm>
          )}
          <Button onClick={logout}>{tr('Đăng xuất', 'Sign out')}</Button>
        </div>
      </div>
      <div className="gd-card">
        <h3 className="gd-h3">{tr('Lịch sử đơn hàng', 'Order history')}</h3>
        <Table
          size="small"
          rowKey="ma_don"
          loading={!orders}
          dataSource={orders ?? []}
          pagination={{ pageSize: 5, hideOnSinglePage: true }}
          locale={{ emptyText: tr('Chưa có đơn hàng', 'No orders yet') }}
          columns={[
            { title: tr('Mã đơn', 'Order'), dataIndex: 'ma_don' },
            {
              title: tr('Gói', 'Plan'),
              render: (_, d) => `${tx(data.goi.find((g) => g.ma === d.goi)?.ten ?? d.goi)} · ${tx(CHU_KY[d.chu_ky])}`,
            },
            { title: tr('Tổng', 'Total'), dataIndex: 'tong_tien', align: 'right', render: tien },
            {
              title: tr('Trạng thái', 'Status'),
              dataIndex: 'trang_thai',
              render: (s) => <Tag color={TRANG_THAI[s]?.color}>{tx(TRANG_THAI[s]?.text ?? s)}</Tag>,
            },
          ]}
        />
      </div>
    </div>
  );
}
