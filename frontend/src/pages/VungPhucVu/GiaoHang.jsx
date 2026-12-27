import { Alert, Button, Card, InputNumber, Segmented, Typography } from 'antd';
import { useLang } from '../../i18n/useLang';
import { fmtNumber } from '../../utils/format';
import { GIA_DINH_MAC_DINH, PHI_KENH, uocTinhGiaoHang } from '../../utils/giaoHang';

const { Text } = Typography;
// [khóa, tiếng Việt, tiếng Anh, đơn vị, bước, tối đa]
const O_NHAP = [
  ['tyLeMuaOnline', 'Dân có mua online', 'People who buy online', '%', 5, 100],
  ['tyLeKhach', 'Trong đó mua của shop mỗi tháng', 'Of those, buy from you monthly', '%', 0.1, 100],
  ['donMoiKhach', 'Số đơn mỗi khách mỗi tháng', 'Orders per customer per month', '', 0.5, 100],
  ['giaTriDon', 'Giá trị một đơn', 'Order value', '₫', 10_000, 1e9],
  ['laiGop', 'Lãi sau giá vốn', 'Margin after cost of goods', '%', 5, 100],
  ['phiKenh', 'Phí kênh bán', 'Channel fees', '%', 1, 100],
  ['phiGiao', 'Phí giao shop chịu mỗi đơn', 'Delivery cost you pay per order', '₫', 1_000, 1e8],
  ['tyLeHoan', 'Đơn giao không thành công', 'Failed deliveries', '%', 1, 100],
  ['coDinh', 'Mặt bằng, nhân viên mỗi tháng', 'Rent and staff per month', '₫', 1_000_000, 1e11],
];

/** Ước tính bán online và giao hàng trong vùng, từ số dân của vùng và giả định người dùng nhập. */
export default function GiaoHang({ danSo, phut, giaDinh, onChange }) {
  const { lang, tr } = useLang();
  const r = uocTinhGiaoHang(danSo, giaDinh);
  const tien = (v) => `${fmtNumber(Math.round(v / 1000) * 1000)} ₫`;
  const dat = (k, v) => onChange({ ...giaDinh, [k]: v });
  const dong = r && [
    [tr('Số đơn mỗi tháng', 'Orders per month'), fmtNumber(r.don)],
    [tr('Doanh thu đơn giao thành công', 'Revenue from delivered orders'), tien(r.doanhThu)],
    [tr('Trừ giá vốn hàng bán', 'Less cost of goods'), tien(r.giaVon)],
    [tr('Trừ phí kênh bán', 'Less channel fees'), tien(r.phiKenh)],
    [tr('Trừ phí giao hàng', 'Less delivery cost'), tien(r.phiGiao)],
    [tr('Trừ mặt bằng, nhân viên', 'Less rent and staff'), tien(giaDinh.coDinh)],
    [tr('Còn lại sau mọi chi phí đã nhập', 'Left after all costs entered'), tien(r.conLai)],
    [tr('Số đơn để hòa vốn mỗi tháng', 'Orders to break even per month'), r.donHoaVon === null ? '—' : fmtNumber(r.donHoaVon)],
  ];

  return (
    <Card
      size="small"
      title={tr('Ước tính bán online và giao hàng', 'Online sales and delivery estimate')}
      extra={<Button size="small" type="link" onClick={() => onChange(GIA_DINH_MAC_DINH)}>{tr('Về mặc định', 'Reset')}</Button>}
    >
      <p style={{ marginTop: 0 }}>
        {tr(
          `Nếu đặt điểm giao nhận tại đây và giao cho khách trong ${phut} phút đi xe thì được bao nhiêu đơn? Các số dưới là giả định, hãy thay bằng số của shop.`,
          `If you put a pickup point here and deliver within ${phut} minutes, how many orders could you get? The numbers below are assumptions; replace them with your own.`,
        )}
      </p>
      <Text strong>{tr('Kênh bán', 'Sales channel')}</Text>
      <Segmented
        block
        style={{ margin: '4px 0 10px' }}
        value={giaDinh.kenh}
        onChange={(kenh) => onChange({ ...giaDinh, kenh, phiKenh: PHI_KENH[kenh] })}
        options={[
          { value: 'san', label: 'Shopee, TikTok Shop' },
          { value: 'rieng', label: tr('Web, Facebook riêng', 'Own web, Facebook') },
        ]}
      />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {O_NHAP.map(([k, vi, en, donVi, step, max]) => (
          <label key={k} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span>{tr(vi, en)}{donVi && ` (${donVi})`}</span>
            <InputNumber
              size="small"
              style={{ width: 124, flexShrink: 0 }}
              min={0}
              max={max}
              step={step}
              value={giaDinh[k]}
              onChange={(v) => dat(k, v)}
              decimalSeparator={lang === 'en' ? '.' : ','}
              // Ô tiền: thêm dấu ngăn cách hàng nghìn, chỉ nhận chữ số
              {...(donVi === '₫' && {
                formatter: (v) => (v === '' || v == null ? '' : fmtNumber(v)),
                parser: (v) => v.replace(/\D/g, ''),
              })}
              aria-label={tr(vi, en)}
            />
          </label>
        ))}
      </div>
      {r ? (
        <div role="region" aria-label={tr('Kết quả ước tính', 'Estimate')} className="ml-reco" style={{ marginTop: 12 }}>
          {dong.map(([ten, v]) => (
            <div key={ten} style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <span>{ten}</span><b className="ml-num" style={{ whiteSpace: 'nowrap' }}>{v}</b>
            </div>
          ))}
          {giaDinh.kenh === 'rieng' && giaDinh.phiKenh === 0 && (
            <div className="ml-reco-warn">{tr('Chưa tính tiền quảng cáo, nên số còn lại đang cao hơn thực tế. Hãy nhập vào ô phí kênh.', 'Advertising is not included, so the amount left is too high. Enter it as the channel fee.')}</div>
          )}
          {r.donHoaVon === null && (
            <div className="ml-reco-warn">{tr('Mỗi đơn đang lỗ, bán thêm cũng không hòa vốn. Thử giảm phí giao hoặc tăng giá trị đơn.', 'Each order loses money, so more sales will not break even. Try a lower delivery cost or a higher order value.')}</div>
          )}
        </div>
      ) : (
        <Alert style={{ marginTop: 12 }} type="info" showIcon title={tr('Nhập đủ các ô để xem ước tính.', 'Fill in every field to see the estimate.')} />
      )}
      <p className="ml-note" style={{ marginBottom: 0 }}>
        {tr(
          'Chỉ số dân lấy từ bản đồ. 60% dân mua online là mức cả nước năm 2025 (Thời báo Tài chính Việt Nam); phí sàn khoảng 25% theo VnBusiness 2026, thay đổi theo ngành hàng. Kênh riêng không mất phí sàn nhưng cần tính tiền quảng cáo vào ô phí kênh. Các số còn lại là ví dụ. Thời gian đi xe chưa gồm lúc chuẩn bị hàng. Ước tính này không ảnh hưởng điểm MPI.',
          'Only the population comes from the map. 60% buying online is the 2025 national figure (Thoi bao Tai chinh Viet Nam); marketplace fees of about 25% are from VnBusiness 2026 and vary by category. Your own channel has no marketplace fee, but add your advertising cost to the channel fee. The other numbers are examples. Driving time excludes order preparation. This estimate does not affect the MPI score.',
        )}
      </p>
    </Card>
  );
}
