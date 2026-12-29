import { useEffect, useState } from 'react';
import {
  Alert, Button, Segmented, Spin,
} from 'antd';
import PageHeader from '../../components/PageHeader';
import { useLang } from '../../i18n/useLang';
import { saas } from '../../api/saas';
import NganhOnline from './NganhOnline';
import XuHuong from './XuHuong';
import OnlineCuaHang from './OnlineCuaHang';
import './NhuCauOnline.css';

// Màn Nhu cầu khách hàng online, viết cho nhà đầu tư: mở ra là xem, không phải nhập file.
// - Thị trường: số liệu thị trường online cả nước theo ngành (có nguồn) và gợi ý rút từ số liệu.
// - Xu hướng: chỉ số Google Trends nhóm đã tải sẵn (ẩn khi repo chưa có file).
// - Kênh bán: tỉ lệ người mua online theo nhóm hàng đặt cạnh số cửa hàng đếm được ở Đà Nẵng.
export default function NhuCauOnline() {
  const { tr } = useLang();
  const [tab, setTab] = useState('nganh');
  const [data, setData] = useState(null);
  const [cuaHang, setCuaHang] = useState(null);
  const [xuHuong, setXuHuong] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [nganh, setNganh] = useState('my_pham');

  useEffect(() => {
    let active = true;
    saas.nhuCauOnline().then(
      (d) => { if (active) { setData(d); setError(''); } },
      (e) => { if (active) setError(e.message); },
    );
    // Hai phần phụ: lỗi thì chỉ ẩn phần đó, không chặn thẻ Thị trường
    saas.cuaHang().then((d) => { if (active) setCuaHang(d); }, () => {});
    saas.xuHuong().then((d) => { if (active) setXuHuong(d); }, () => {});
    return () => { active = false; };
  }, [attempt]);

  const coXuHuong = Boolean(xuHuong?.co_du_lieu);
  const tabHienTai = tab === 'xu_huong' && !coXuHuong ? 'nganh' : tab;

  return (
    <section aria-labelledby="nco-title">
      <PageHeader
        id="nco-title"
        title={tr('Nhu cầu khách hàng online', 'Online customer demand')}
        sub={tr(
          'Khách mua gì trên mạng, ngành nào đang tăng và Đà Nẵng đã có bao nhiêu cửa hàng. Số liệu theo ngành là cấp cả nước, có ghi nguồn; số cửa hàng đếm từ bản đồ MarLens.',
          'What people buy online, which industries are growing, and how many stores Đà Nẵng already has. Industry figures are national and sourced; store counts come from the MarLens map.',
        )}
      />
      <Segmented
        block
        value={tabHienTai}
        onChange={setTab}
        options={[
          { value: 'nganh', label: tr('Thị trường', 'Market') },
          ...(coXuHuong ? [{ value: 'xu_huong', label: tr('Xu hướng', 'Trends') }] : []),
          { value: 'cua_hang', label: tr('Kênh bán', 'Channels') },
        ]}
        style={{ marginBottom: 12 }}
      />
      {error && (
        <Alert type="error" showIcon title={tr('Không tải được dữ liệu từ backend.', 'Could not load data from the backend.')}
          description={error} action={<Button size="small" onClick={() => setAttempt((n) => n + 1)}>{tr('Thử lại', 'Retry')}</Button>} />
      )}
      {!data && !error && <Spin style={{ display: 'block', margin: '32px auto' }} />}
      {data && tabHienTai === 'nganh' && <NganhOnline data={data} cuaHang={cuaHang} nganh={nganh} setNganh={setNganh} />}
      {data && tabHienTai === 'xu_huong' && <XuHuong xuHuong={xuHuong} nganh={nganh} setNganh={setNganh} />}
      {data && tabHienTai === 'cua_hang' && <OnlineCuaHang data={data} cuaHang={cuaHang} nganh={nganh} setNganh={setNganh} />}
    </section>
  );
}
