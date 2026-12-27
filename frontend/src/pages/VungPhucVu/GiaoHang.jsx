import { Alert, Button, Card, InputNumber, Segmented, Typography } from 'antd';
import { useLang } from '../../i18n/useLang';
import { fmtNumber } from '../../utils/format';
import {
  GIA_DINH_MAC_DINH, PHI_GIAO_DICH, hoaHong, laSan, nguoiMuaOnline, nhapSo, phiGiaoHang, phiKenhMacDinh,
  soCuaVung, soSanhTuyen, uocTinhGiaoHang,
} from '../../utils/giaoHang';

const { Text } = Typography;
const TEN_TUYEN = {
  noi_tinh: ['Trong Đà Nẵng', 'Within Da Nang'],
  noi_mien: ['Các tỉnh miền Trung', 'Central provinces'],
  lien_mien_gan: ['Miền Bắc, miền Nam gần', 'North and South, nearer'],
  lien_mien_xa: ['Miền Bắc, miền Nam xa', 'North and South, farther'],
};
const NGUON = [
  ['GHTK', 'https://ghtk.vn/dich-vu-giao-hang/undefined/bang-gia-dich-vu-ghtk/'],
  ['Shopee (GHN)', 'https://ghn.vn/blogs/tip-ban-hang/tong-hop-cac-loai-phi-ban-hang-tren-shopee-moi-nhat'],
  ['TikTok Shop', 'https://seller-vn.tiktok.com/university/essay?knowledge_id=3396736626312961&lang=vi-VN'],
];

/** Ước tính bán online và giao hàng trong vùng: số dân của vùng, bảng phí thật và số của shop. */
export default function GiaoHang({ danSo, phut, nganh, giaDinh: g, onChange }) {
  const { lang, tr } = useLang();
  const r = uocTinhGiaoHang(danSo, nganh, g);
  const tien = (v) => `${fmtNumber(Math.round(v / 1000) * 1000)} ₫`;
  const pt = (v) => String(v).replace('.', lang === 'en' ? '.' : ',');
  const dat = (thay) => onChange({ ...g, ...thay });
  const [hh] = hoaHong(nganh, g.kenh);
  const v4 = soCuaVung(danSo, g);
  const coNguoi = nguoiMuaOnline(danSo, g) > 0;
  const donBan = v4.donGui !== null && v4.donTra !== null ? v4.donGui - v4.donTra : null;

  // Hàm thường, không phải component: ô nhập không bị tạo lại (mất con trỏ) mỗi lần gõ
  const o = (k, ten, donVi, { goiY, value = g[k], doi = (v) => dat({ [k]: v }), ...prop } = {}) => (
    <label key={k} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <span>{ten}{goiY && <small className="ml-note" style={{ display: 'block' }}>{goiY}</small>}</span>
      <InputNumber
        size="small"
        style={{ width: 132, flexShrink: 0 }}
        min={0}
        value={value}
        onChange={doi}
        suffix={donVi}
        decimalSeparator={lang === 'en' ? '.' : ','}
        // Ô tiền: thêm dấu ngăn cách hàng nghìn, chỉ nhận chữ số
        {...(donVi === '₫' && {
          step: 10_000,
          formatter: (v) => (v === '' || v == null ? '' : fmtNumber(v)),
          parser: (v) => v.replace(/\D/g, ''),
        })}
        aria-label={ten}
        {...prop}
      />
    </label>
  );
  // Ô theo tháng: hiện số của vùng đang chọn
  const oThang = (k, ten, donVi, prop) => o(k, ten, donVi, {
    value: v4[k] === null ? null : Math.round(v4[k]),
    precision: 0,
    disabled: !coNguoi,
    doi: (v) => onChange(nhapSo(danSo, g, k, v)),
    ...prop,
  });
  const nhom = { display: 'flex', flexDirection: 'column', gap: 8, margin: '4px 0 12px' };
  const dong = r && [
    [tr('Tiền bán hàng', 'Sales'), tien(r.doanhThu)],
    [tr('− Tiền nhập hàng', '− Cost of goods'), tien(r.giaVon)],
    [tr('− Phí kênh bán', '− Channel fees'), tien(r.phiKenh)],
    [tr('− Phí giao shop trả', '− Delivery you pay'), tien(r.phiGiao)],
    [tr('− Mặt bằng, nhân viên', '− Rent and staff'), tien(g.coDinh)],
    [tr('= Còn lại mỗi tháng', '= Left each month'), tien(r.conLai)],
    [tr('Cần gửi để hòa vốn', 'Orders needed to break even'), r.donHoaVon === null ? '—' : `${fmtNumber(r.donHoaVon)} ${tr('đơn', 'orders')}`],
  ];

  return (
    <Card
      size="small"
      title={tr('Ước tính bán online và giao hàng', 'Online sales and delivery estimate')}
      extra={<Button size="small" type="link" onClick={() => onChange(GIA_DINH_MAC_DINH)}>{tr('Về mặc định', 'Reset')}</Button>}
    >
      <p style={{ marginTop: 0 }}>
        {tr(
          `Nếu đặt shop ở điểm đã chọn, mỗi tháng lời hay lỗ? Chỉ tính khách ở gần, đi xe từ shop tới trong ${phut} phút.`,
          `If your shop were at the chosen point, would it make money each month? Only nearby customers count, up to ${phut} minutes by road.`,
        )}
      </p>
      <Text strong>{tr('Kênh bán', 'Sales channel')}</Text>
      <Segmented
        block
        style={{ margin: '4px 0 12px' }}
        value={g.kenh}
        onChange={(kenh) => dat({ kenh, phiKenh: null })}
        options={[
          { value: 'shopee', label: 'Shopee' },
          { value: 'tiktok', label: 'TikTok Shop' },
          { value: 'rieng', label: tr('Web riêng', 'Own web') },
        ]}
      />

      <Text strong>{tr('Shop của bạn trong một tháng', 'Your shop in one month')}</Text>
      <div style={nhom}>
        <small className="ml-note">{tr('Đang là số ví dụ, hãy sửa lại. Đổi điểm thì app tính theo dân nơi mới.', 'Example numbers, please edit. They adjust to the population when you move the point.')}</small>
        {oThang('donGui', tr('Đơn đã gửi', 'Orders sent'), tr('đơn', 'orders'), {
          goiY: tr('Gồm cả đơn bị trả lại', 'Including returned ones'),
        })}
        {oThang('donTra', tr('Đơn bị trả lại', 'Orders returned'), tr('đơn', 'orders'), {
          goiY: donBan >= 0 && donBan !== null && tr(`→ Bán được ${fmtNumber(donBan)} đơn`, `→ ${fmtNumber(donBan)} orders sold`),
        })}
        {oThang('tienBan', tr('Tổng tiền bán hàng', 'Total sales'), '₫', {
          step: 1_000_000,
          goiY: donBan > 0 && v4.tienBan !== null && tr(`→ Trung bình ${tien(v4.tienBan / donBan)}/đơn`, `→ ${tien(v4.tienBan / donBan)} per order on average`),
        })}
        {oThang('tienNhap', tr('Tổng tiền nhập số hàng đó', 'Total cost of those goods'), '₫', {
          step: 1_000_000,
          goiY: v4.tienBan > 0 && v4.tienNhap !== null && tr(
            `→ Lãi ${pt(Math.round((1 - v4.tienNhap / v4.tienBan) * 1000) / 10)}%, chưa trừ phí`,
            `→ ${Math.round((1 - v4.tienNhap / v4.tienBan) * 1000) / 10}% margin before fees`,
          ),
        })}
        {o('coDinh', tr('Tiền mặt bằng, nhân viên', 'Rent and staff'), '₫', { step: 1_000_000 })}
      </div>

      <Text strong>{tr('Phí app điền sẵn', 'Fees filled in for you')}</Text>
      <div style={nhom}>
        {o('phiKenh', tr('Phí kênh bán', 'Channel fees'), '%', {
          max: 100,
          placeholder: pt(phiKenhMacDinh(nganh, g.kenh)), // ô trống: dùng mức theo bảng phí
          goiY: laSan(g.kenh)
            ? tr(
              `Sàn thu ${pt(hh)}% + ${PHI_GIAO_DICH}%, thêm 3.000 ₫/đơn`,
              `Marketplace takes ${hh}% + ${PHI_GIAO_DICH}%, plus 3,000 ₫ per order`,
            )
            : tr('Nhập tiền quảng cáo, % tiền bán', 'Enter advertising, % of sales'),
        })}
        {o('phiGiao', tr('Phí giao trung bình mỗi đơn', 'Average delivery cost per order'), '₫', {
          step: 1_000,
          placeholder: fmtNumber(phiGiaoHang('noi_tinh', g.canNang) ?? 0),
          goiY: tr('Để trống = giá GHTK', 'Blank = GHTK price'),
        })}
        {o('canNang', tr('Cân nặng một đơn', 'Weight per order'), 'kg', { min: 0.1, max: 19.9, step: 0.5 })}
        {o('tyLeMuaOnline', tr('Người dân mua online', 'People who buy online'), '%', {
          max: 100, step: 5, goiY: tr('Mức cả nước 2025', '2025 national figure'),
        })}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span>{tr('Ai trả phí giao?', 'Who pays delivery?')}</span>
          <Segmented
            size="small"
            value={g.aiTraShip}
            onChange={(aiTraShip) => dat({ aiTraShip })}
            options={[{ value: 'khach', label: tr('Khách', 'Customer') }, { value: 'shop', label: 'Shop' }]}
          />
        </div>
      </div>

      {r ? (
        <>
          <div role="region" aria-label={tr('Kết quả ước tính', 'Estimate')} className="ml-reco">
            {dong.map(([ten, v]) => (
              <div key={ten} style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span>{ten}</span><b className="ml-num" style={{ whiteSpace: 'nowrap' }}>{v}</b>
              </div>
            ))}
            {g.kenh === 'rieng' && !g.phiKenh && (
              <div className="ml-reco-warn">{tr('Chưa tính quảng cáo. Hãy nhập vào ô phí kênh bán.', 'Advertising is not included. Enter it as the channel fee.')}</div>
            )}
            {r.donHoaVon === null && (
              <div className="ml-reco-warn">{tr('Mỗi đơn đang lỗ, bán thêm cũng không hòa vốn.', 'Each order loses money, so more sales will not break even.')}</div>
            )}
          </div>

          <div style={{ marginTop: 12 }}><Text strong>{tr('Giao xa hơn thì sao? (giá GHTK)', 'What about longer distances? (GHTK prices)')}</Text></div>
          <table aria-label={tr('Phí giao theo tuyến', 'Delivery cost by route')} style={{ width: '100%', borderCollapse: 'collapse', margin: '4px 0' }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'left' }}>{tr('Giao tới', 'To')}</th>
                <th style={{ textAlign: 'right' }}>{tr('Phí giao', 'Delivery')}</th>
                <th style={{ textAlign: 'right' }}>{tr('Còn lại mỗi đơn', 'Left per order')}</th>
              </tr>
            </thead>
            <tbody>
              {soSanhTuyen(nganh, g).map((t) => (
                <tr key={t.tuyen} style={{ borderTop: '1px solid rgba(128, 128, 128, 0.25)', verticalAlign: 'top' }}>
                  <td style={{ padding: '4px 0' }}>
                    {tr(...TEN_TUYEN[t.tuyen])}
                    <small className="ml-note" style={{ display: 'block' }}>{t.ngay.join('–')} {tr('ngày', 'days')}</small>
                  </td>
                  <td className="ml-num" style={{ textAlign: 'right', padding: 4 }}>
                    {fmtNumber(t.phiPhuong)} ₫
                    {t.phiXa !== t.phiPhuong && <small className="ml-note" style={{ display: 'block' }}>{tr('về xã', 'communes')} {fmtNumber(t.phiXa)} ₫</small>}
                  </td>
                  <td className="ml-num" style={{ textAlign: 'right', padding: '4px 0' }}>{tien(t.conLai)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="ml-note" style={{ margin: 0 }}>
            {tr(
              'Gần: trước Hà Nội, trước TP.HCM. Xa: các tỉnh còn lại. Chưa trừ mặt bằng, nhân viên.',
              'Nearer: before Hanoi or Ho Chi Minh City. Farther: the rest. Before rent and staff.',
            )}
          </p>
        </>
      ) : (
        <Alert type="info" showIcon title={coNguoi
          ? tr('Còn ô trống, hoặc đơn trả lại không ít hơn đơn đã gửi.', 'A field is empty, or returned orders are not fewer than orders sent.')
          : tr('Vùng này không có người mua online để tính.', 'There are no online buyers in this area.')} />
      )}
      <p className="ml-note" style={{ marginBottom: 0 }}>
        {tr(
          'Phí xem ngày 27/12/2026, cho shop thường, chưa gồm quảng cáo, voucher, thuế. Đơn qua sàn có thể có phí giao khác. Không ảnh hưởng điểm MPI. Nguồn: ',
          'Fees checked 27 Dec 2026, for standard shops, excluding advertising, vouchers and tax. Marketplace delivery may differ. Does not affect the MPI score. Sources: ',
        )}
        {NGUON.map(([ten, url], i) => (
          <span key={ten}>{i > 0 && ', '}<a href={url} target="_blank" rel="noreferrer">{ten}</a></span>
        ))}.
      </p>
    </Card>
  );
}
