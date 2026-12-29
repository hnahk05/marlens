import { useEffect, useState } from 'react';
import {
  Alert, Button, Descriptions, Input, Modal, Radio, Result, Space, Steps, Typography,
} from 'antd';
import { useLang } from '../../i18n/useLang';
import { useAuth } from '../../auth/useAuth';
import { saas } from '../../api/saas';
import { CHU_KY, tien } from './tien';

const { Text } = Typography;

// Luồng mua gói như một trang thanh toán thương mại điện tử: xác nhận đơn (mã khuyến mãi)
// -> chọn phương thức -> kết quả. Bước thanh toán là giả lập, không nhận thông tin thẻ.
export default function ThanhToanModal({ goi, cycle, data, onClose }) {
  const { tr, tx } = useLang();
  const { token, setAccount } = useAuth();
  const [step, setStep] = useState(0);
  const [code, setCode] = useState('');
  const [quote, setQuote] = useState(null);
  const [codeError, setCodeError] = useState('');
  const [order, setOrder] = useState(null);
  const [method, setMethod] = useState('vi_dien_tu');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const plan = data.goi.find((g) => g.ma === goi);

  useEffect(() => {
    let active = true;
    saas.tinhTien(goi, cycle).then((q) => { if (active) setQuote(q); }, () => {});
    return () => { active = false; };
  }, [goi, cycle]);

  const applyCode = () => {
    setCodeError('');
    saas.tinhTien(goi, cycle, code.trim()).then(setQuote, (e) => setCodeError(e.detail || e.message));
  };

  const createOrder = async () => {
    setBusy(true); setError('');
    try {
      const d = await saas.taoDon(token, { goi, chu_ky: cycle, ma_khuyen_mai: quote?.ma_khuyen_mai ?? null });
      setOrder(d);
      setStep(1);
    } catch (e) { setError(e.detail || e.message); }
    setBusy(false);
  };

  const pay = async (ketQua) => {
    setBusy(true); setError('');
    try {
      const r = await saas.thanhToan(token, order.ma_don, { phuong_thuc: method, ket_qua: ketQua });
      setResult(r.don_hang);
      setAccount(r.tai_khoan);
      setStep(2);
    } catch (e) { setError(e.detail || e.message); }
    setBusy(false);
  };

  const close = () => {
    // Đóng khi đơn còn chờ thanh toán thì hủy đơn để lịch sử không treo đơn
    if (order && !result) saas.huyDon(token, order.ma_don).catch(() => {});
    onClose(result?.trang_thai === 'da_thanh_toan');
  };

  const methodName = (ma) => tx(data.phuong_thuc.find((p) => p.ma === ma)?.ten ?? ma);

  return (
    <Modal
      open
      title={tr(`Mua gói ${tx(plan.ten)}`, `Buy the ${tx(plan.ten)} plan`)}
      onCancel={close}
      footer={null}
      width={520}
      destroyOnHidden
    >
      <Steps
        size="small"
        current={step}
        className="gd-steps"
        items={[
          { title: tr('Đơn hàng', 'Order') },
          { title: tr('Thanh toán', 'Payment') },
          { title: tr('Kết quả', 'Result') },
        ]}
      />
      <Alert
        type="warning"
        showIcon
        className="gd-demo-alert"
        title={tr('Thanh toán thử (demo)', 'Simulated payment (demo)')}
        description={tr(
          'MarLens không kết nối cổng thanh toán và không hỏi số thẻ. Không có tiền nào bị trừ; bấm nút chỉ ghi kết quả thử vào CSDL.',
          'MarLens is not connected to any payment gateway and never asks for card details. No money is charged; the buttons only record a test result.',
        )}
      />
      {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 12 }} />}

      {step === 0 && (
        <>
          <Descriptions size="small" column={1} bordered>
            <Descriptions.Item label={tr('Gói', 'Plan')}>{tx(plan.ten)}</Descriptions.Item>
            <Descriptions.Item label={tr('Thời hạn', 'Period')}>{tx(CHU_KY[cycle])}</Descriptions.Item>
            <Descriptions.Item label={tr('Tạm tính', 'Subtotal')}>{quote ? tien(quote.tam_tinh) : '…'}</Descriptions.Item>
            <Descriptions.Item label={tr('Giảm giá', 'Discount')}>
              {quote?.giam_gia ? `− ${tien(quote.giam_gia)} (${quote.ma_khuyen_mai})` : '—'}
            </Descriptions.Item>
            <Descriptions.Item label={<strong>{tr('Tổng thanh toán', 'Total')}</strong>}>
              <strong>{quote ? tien(quote.tong_tien) : '…'}</strong>
            </Descriptions.Item>
          </Descriptions>
          <div className="gd-code">
            <Space.Compact style={{ width: '100%' }}>
              <Input
                placeholder={tr('Mã khuyến mãi', 'Promo code')}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                onPressEnter={applyCode}
                aria-label={tr('Mã khuyến mãi', 'Promo code')}
              />
              <Button onClick={applyCode} disabled={!code.trim()}>{tr('Áp dụng', 'Apply')}</Button>
            </Space.Compact>
            {codeError
              ? <Text type="danger">{codeError}</Text>
              : <Text type="secondary">{tr('Mã thử: ', 'Demo codes: ')}{data.khuyen_mai.map((k) => k.ma).join(', ')}</Text>}
          </div>
          <Button type="primary" block loading={busy} disabled={!quote} onClick={createOrder}>
            {tr('Tạo đơn hàng', 'Place order')}
          </Button>
        </>
      )}

      {step === 1 && order && (
        <>
          <p className="gd-order-line">
            {tr('Mã đơn', 'Order')} <Text code>{order.ma_don}</Text> · {tr('Tổng', 'Total')} <strong>{tien(order.tong_tien)}</strong>
          </p>
          <Radio.Group value={method} onChange={(e) => setMethod(e.target.value)} className="gd-methods">
            {data.phuong_thuc.map((p) => (
              <Radio key={p.ma} value={p.ma}>{tx(p.ten)}</Radio>
            ))}
          </Radio.Group>
          <div className="gd-pay-buttons">
            <Button type="primary" loading={busy} onClick={() => pay('thanh_cong')}>
              {tr('Thanh toán thử thành công', 'Simulate successful payment')}
            </Button>
            <Button loading={busy} onClick={() => pay('that_bai')}>
              {tr('Thử giao dịch lỗi', 'Simulate a failed payment')}
            </Button>
          </div>
        </>
      )}

      {step === 2 && result && (
        result.trang_thai === 'da_thanh_toan' ? (
          <Result
            status="success"
            title={tr(`Đã kích hoạt gói ${tx(plan.ten)}`, `${tx(plan.ten)} plan activated`)}
            subTitle={tr(
              `Đơn ${result.ma_don} · ${tien(result.tong_tien)} · ${methodName(result.phuong_thuc)}. Đây là hóa đơn thử, không có giá trị thanh toán.`,
              `Order ${result.ma_don} · ${tien(result.tong_tien)} · ${methodName(result.phuong_thuc)}. This is a test receipt with no payment value.`,
            )}
            extra={<Button type="primary" onClick={() => onClose(true)}>{tr('Xong', 'Done')}</Button>}
          />
        ) : (
          <Result
            status="error"
            title={tr('Giao dịch không thành công', 'Payment failed')}
            subTitle={tr(
              `Đơn ${result.ma_don} ghi trạng thái thất bại, gói của bạn giữ nguyên. Đây là kết quả thử để trình bày trường hợp lỗi.`,
              `Order ${result.ma_don} is marked as failed and your plan is unchanged. This is a test result for the error case.`,
            )}
            extra={<Button onClick={() => onClose(false)}>{tr('Đóng', 'Close')}</Button>}
          />
        )
      )}
    </Modal>
  );
}
