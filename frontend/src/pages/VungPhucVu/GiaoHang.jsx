import { Alert, Button, Card, InputNumber, Segmented, Typography } from 'antd';
import { useLang } from '../../i18n/useLang';
import { fmtNumber } from '../../utils/format';
import {
  GIA_DINH_MAC_DINH, PHI_GIAO_DICH, hoaHong, laSan, phiGiaoHang, nguoiMuaOnline, phanTram, phiKenhMacDinh,
  soDon, soDonHong, soSanhTuyen, tyLeLai, uocTinhGiaoHang,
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
  const [hh, thap, cao] = hoaHong(nganh, g.kenh);
  const lai = tyLeLai(g);
  const don = soDon(danSo, g);
  const pt1 = (v) => pt(Math.round(v * 100) / 100);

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
  const nhom = { display: 'flex', flexDirection: 'column', gap: 8, margin: '4px 0 12px' };
  const dong = r && [
    [tr('Doanh thu đơn giao thành công', 'Revenue from delivered orders'), tien(r.doanhThu)],
    [tr('Trừ giá vốn hàng bán', 'Less cost of goods'), tien(r.giaVon)],
    [tr('Trừ phí kênh bán', 'Less channel fees'), tien(r.phiKenh)],
    [tr('Trừ phí giao shop chịu', 'Less delivery cost you pay'), tien(r.phiGiao)],
    [tr('Trừ mặt bằng, nhân viên', 'Less rent and staff'), tien(g.coDinh)],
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
          `Nếu đặt điểm giao nhận tại đây và bán cho khách trong ${phut} phút đi xe thì mỗi tháng còn lại bao nhiêu, cần mấy đơn để hòa vốn?`,
          `If you put a pickup point here and sell to customers within ${phut} minutes, how much would be left each month and how many orders break even?`,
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

      <Text strong>{tr('Số của shop (đang là ví dụ, hãy sửa)', 'Your shop (examples, please edit)')}</Text>
      <div style={nhom}>
        {o('giaTriDon', tr('Giá bán một đơn', 'Selling price per order'), '₫')}
        {o('giaVon', tr('Tiền nhập hàng một đơn', 'Cost of goods per order'), '₫', {
          goiY: lai !== null && tr(`→ Lãi ${pt1(lai)}% trước các phí`, `→ ${pt1(lai)}% margin before fees`),
        })}
        {o('donGui', tr('Số đơn gửi mỗi tháng', 'Orders sent per month'), tr('đơn', 'orders'), {
          value: don,
          precision: 0,
          step: 10,
          doi: (v) => dat({ tyLeDon: phanTram(v, nguoiMuaOnline(danSo, g)) }),
          goiY: g.tyLeDon !== null && tr(
            `→ ${pt1(g.tyLeDon)} đơn trên 100 người mua online trong vùng. Đổi điểm, app tính lại theo dân nơi đó`,
            `→ ${pt1(g.tyLeDon)} orders per 100 online buyers in the area. Recalculated when you move the point`,
          ),
        })}
        {o('donTra', tr('Trong đó bị trả lại, không giao được', 'Of those, returned or undelivered'), tr('đơn', 'orders'), {
          value: soDonHong(danSo, g),
          precision: 0,
          doi: (v) => dat({ tyLeHong: phanTram(v, don) }),
          goiY: g.tyLeHong !== null && tr(`→ Giao hỏng ${pt1(g.tyLeHong)}%`, `→ ${pt1(g.tyLeHong)}% failed`),
        })}
        {o('coDinh', tr('Mặt bằng, nhân viên mỗi tháng', 'Rent and staff per month'), '₫', { step: 1_000_000 })}
      </div>

      <Text strong>{tr('Phí có sẵn (không cần nhập, sửa được)', 'Fees already filled in (optional to edit)')}</Text>
      <div style={nhom}>
        {o('phiKenh', tr('Phí kênh bán', 'Channel fees'), '%', {
          max: 100,
          placeholder: pt(phiKenhMacDinh(nganh, g.kenh)), // ô trống: dùng mức theo bảng phí
          goiY: laSan(g.kenh)
            ? tr(
              `Hoa hồng ${pt(hh)}%${thap < cao ? ` (ngành này ${pt(thap)}–${pt(cao)}%)` : ''} + giao dịch ${PHI_GIAO_DICH}%. App cộng thêm 3.000 ₫/đơn`,
              `Commission ${hh}%${thap < cao ? ` (range ${thap}–${cao}%)` : ''} + transaction ${PHI_GIAO_DICH}%. 3,000 ₫ per order is added`,
            )
            : tr('Không có phí sàn, hãy nhập tiền quảng cáo', 'No marketplace fee; enter your advertising cost'),
        })}
        {o('phiGiao', tr('Phí giao trung bình mỗi đơn', 'Average delivery cost per order'), '₫', {
          step: 1_000,
          placeholder: fmtNumber(phiGiaoHang('noi_tinh', g.canNang) ?? 0),
          goiY: tr('Để trống: giá GHTK trong Đà Nẵng. Shop có mức cố định thì nhập vào', 'Leave blank for the GHTK price within Da Nang, or enter your own flat rate'),
        })}
        {o('canNang', tr('Cân nặng một đơn', 'Weight per order'), 'kg', { min: 0.1, max: 19.9, step: 0.5 })}
        {o('tyLeMuaOnline', tr('Dân có mua online', 'People who buy online'), '%', {
          max: 100, step: 5, goiY: tr('Mức cả nước năm 2025', '2025 national figure'),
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
              <div className="ml-reco-warn">{tr('Chưa tính tiền quảng cáo, nên số còn lại đang cao hơn thực tế. Hãy nhập vào ô phí kênh.', 'Advertising is not included, so the amount left is too high. Enter it as the channel fee.')}</div>
            )}
            {r.donHoaVon === null && (
              <div className="ml-reco-warn">{tr('Mỗi đơn đang lỗ, bán thêm cũng không hòa vốn. Thử tăng giá bán hoặc để khách trả phí giao.', 'Each order loses money, so more sales will not break even. Try a higher price or let customers pay delivery.')}</div>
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
              '"Gần" là các tỉnh trước Hà Nội, trước TP.HCM; "xa" là các tỉnh còn lại. Gửi từ Đà Nẵng có thể thêm 0,5–1 ngày. Còn lại mỗi đơn chưa trừ mặt bằng, nhân viên.',
              '"Nearer" means provinces before Hanoi or Ho Chi Minh City; "farther" means the rest. Shipping from Da Nang may add 0.5–1 day. Left per order is before rent and staff.',
            )}
          </p>
        </>
      ) : (
        <Alert type="info" showIcon title={tr('Có ô còn trống hoặc chưa hợp lý (đơn trả lại không thể nhiều hơn đơn gửi).', 'A field is empty or not valid (returned orders cannot exceed orders sent).')} />
      )}
      <p className="ml-note" style={{ marginBottom: 0 }}>
        {tr(
          'Phí dành cho shop thường, xem ngày 27/12/2026, chưa gồm quảng cáo, voucher và thuế. Bán qua sàn thì phí giao theo đơn vị vận chuyển của sàn, có thể khác giá GHTK. Ước tính này không ảnh hưởng điểm MPI. Nguồn: ',
          'Fees are for standard (non-Mall) shops, checked 27 Dec 2026, excluding advertising, vouchers and tax. Marketplace orders use the marketplace carrier, so delivery may differ from GHTK. This estimate does not affect the MPI score. Sources: ',
        )}
        {NGUON.map(([ten, url], i) => (
          <span key={ten}>{i > 0 && ', '}<a href={url} target="_blank" rel="noreferrer">{ten}</a></span>
        ))}.
      </p>
    </Card>
  );
}
