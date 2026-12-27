import { Alert, Button, Card, InputNumber, Segmented, Select, Typography } from 'antd';
import { useLang } from '../../i18n/useLang';
import { fmtNumber } from '../../utils/format';
import {
  GIA_DINH_MAC_DINH, NHOM_CAN, PHI_GIAO_DICH, doiKieu, donNhe, hoaHong, kenhDung, laSan, nguoiMuaOnline, nhapSo, phiGiaoMacDinh,
  phiKenhMacDinh, soCuaVung, soSanhTuyen, uocTinhGiaoHang,
} from '../../utils/giaoHang';

const { Text } = Typography;
const TEN_TUYEN = {
  noi_tinh: ['Trong Đà Nẵng', 'Within Da Nang'],
  noi_mien: ['Các tỉnh miền Trung', 'Central provinces'],
  lien_mien_gan: ['Miền Bắc, miền Nam gần', 'North and South, nearer'],
  lien_mien_xa: ['Miền Bắc, miền Nam xa', 'North and South, farther'],
};
const NGUON = {
  gan: [['GrabExpress', 'https://www.grab.com/vn/blog/bang-thong-tin-cac-dich-vu-tren-ung-dung-grab/']],
  ca_nuoc: [
    ['GHTK', 'https://ghtk.vn/dich-vu-giao-hang/undefined/bang-gia-dich-vu-ghtk/'],
    ['Shopee (GHN)', 'https://ghn.vn/blogs/tip-ban-hang/tong-hop-cac-loai-phi-ban-hang-tren-shopee-moi-nhat'],
    ['TikTok Shop', 'https://seller-vn.tiktok.com/university/essay?knowledge_id=3396736626312961&lang=vi-VN'],
  ],
};

/** Ước tính lời lỗ khi giao quanh shop hoặc bán cả nước, từ số của shop và bảng phí thật. */
export default function GiaoHang({ danSo, phut, nganh, giaDinh: g, onChange }) {
  const { lang, tr } = useLang();
  const r = uocTinhGiaoHang(danSo, nganh, g);
  const tien = (v) => `${fmtNumber(Math.round(v / 1000) * 1000)} ₫`;
  const pt = (v) => String(v).replace('.', lang === 'en' ? '.' : ',');
  const dat = (thay) => onChange({ ...g, ...thay });
  const gan = g.kieu === 'gan';
  const kenh = kenhDung(g);
  const [hh] = hoaHong(nganh, kenh);
  const v4 = soCuaVung(danSo, g);
  const coNguoi = !gan || nguoiMuaOnline(danSo, g) > 0;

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
    ...(laSan(kenh) ? [[tr('− Phí sàn', '− Marketplace fees'), tien(r.phiKenh)]] : []),
    [tr('− Phí giao shop trả', '− Delivery you pay'), tien(r.phiGiao)],
    [tr('− Mặt bằng, nhân viên', '− Rent and staff'), tien(g.coDinh)],
    [tr('− Quảng cáo', '− Advertising'), tien(g.quangCao)],
    [tr('= Còn lại mỗi tháng', '= Left each month'), tien(r.conLai)],
    [tr('Cần gửi để hòa vốn', 'Orders needed to break even'), r.donHoaVon === null ? '—' : `${fmtNumber(r.donHoaVon)} ${tr('đơn', 'orders')}`],
  ];

  return (
    <Card
      size="small"
      title={tr('Ước tính bán online và giao hàng', 'Online sales and delivery estimate')}
      extra={<Button size="small" type="link" onClick={() => onChange(GIA_DINH_MAC_DINH)}>{tr('Về mặc định', 'Reset')}</Button>}
    >
      <Segmented
        block
        value={g.kieu}
        onChange={(kieu) => onChange(doiKieu(g, kieu))}
        options={[
          { value: 'gan', label: tr('Giao quanh shop', 'Nearby delivery') },
          { value: 'ca_nuoc', label: tr('Bán cả nước', 'Nationwide') },
        ]}
      />
      <p style={{ margin: '8px 0 12px' }}>
        {gan
          ? tr(
            `Khách ở gần đặt qua web, Facebook. Shop giao ngay, khách ở trong ${phut} phút đi xe. Hợp với đồ ăn, tạp hóa, hàng cần gấp.`,
            `Nearby customers order on your web or Facebook page. You deliver right away, within ${phut} minutes by road. Suits food, groceries and urgent items.`,
          )
          : tr(
            'Khách ở mọi nơi đặt qua sàn hoặc web, hàng gửi qua hãng vận chuyển. Kết quả không đổi theo điểm trên bản đồ.',
            'Customers anywhere order on a marketplace or your web, shipped by a carrier. The result does not depend on the map point.',
          )}
      </p>
      {!gan && (
        <>
          <Text strong>{tr('Kênh bán', 'Sales channel')}</Text>
          <Segmented
            block
            style={{ margin: '4px 0 12px' }}
            value={g.kenh}
            onChange={(k) => dat({ kenh: k, phiKenh: null })}
            options={[
              { value: 'shopee', label: 'Shopee' },
              { value: 'tiktok', label: 'TikTok Shop' },
              { value: 'rieng', label: tr('Web riêng', 'Own web') },
            ]}
          />
        </>
      )}

      <Text strong>{tr('Shop của bạn trong một tháng', 'Your shop in one month')}</Text>
      <div style={nhom}>
        {oThang('donGui', tr('Đơn đã gửi', 'Orders sent'), tr('đơn', 'orders'), {
          goiY: tr('Gồm cả đơn bị trả lại', 'Including returned ones'),
        })}
        {oThang('donTra', tr('Đơn bị trả lại', 'Orders returned'), tr('đơn', 'orders'))}
        {oThang('tienBan', tr('Tổng tiền bán hàng', 'Total sales'), '₫', { step: 1_000_000 })}
        {oThang('tienNhap', tr('Tổng tiền nhập số hàng đó', 'Total cost of those goods'), '₫', { step: 1_000_000 })}
        {o('coDinh', tr('Tiền mặt bằng, nhân viên', 'Rent and staff'), '₫', { step: 1_000_000 })}
        {o('quangCao', tr('Tiền quảng cáo', 'Advertising'), '₫', { step: 500_000, goiY: tr('Facebook, TikTok, quảng cáo trên sàn', 'Facebook, TikTok, marketplace ads') })}
      </div>

      <Text strong>{tr('Phí app điền sẵn', 'Fees filled in for you')}</Text>
      <div style={nhom}>
        {laSan(kenh) && o('phiKenh', tr('Phí sàn', 'Marketplace fees'), '%', {
          max: 100,
          placeholder: pt(phiKenhMacDinh(nganh, kenh)), // ô trống: dùng mức theo bảng phí
          goiY: tr(
            `Sàn thu ${pt(hh)}% + ${PHI_GIAO_DICH}%, thêm 3.000 ₫/đơn`,
            `Marketplace takes ${hh}% + ${PHI_GIAO_DICH}%, plus 3,000 ₫ per order`,
          ),
        })}
        {o('phiGiao', tr('Phí giao trung bình mỗi đơn', 'Average delivery cost per order'), '₫', {
          step: 1_000,
          placeholder: fmtNumber(phiGiaoMacDinh(g) ?? 0),
          goiY: gan ? tr('Để trống = giá GrabExpress', 'Blank = GrabExpress price') : tr('Để trống = giá GHTK', 'Blank = GHTK price'),
        })}
        {gan ? (
          <>
            {o('km', tr('Khách cách shop trung bình', 'Average distance to customers'), 'km', { min: 0.1, max: 50, step: 0.5 })}
            {o('tyLeMuaOnline', tr('Người dân mua online', 'People who buy online'), '%', {
              max: 100, step: 5, goiY: tr('Mức cả nước 2025', '2025 national figure'),
            })}
          </>
        ) : (
          <>
            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span>{tr('Khách ở đâu nhiều nhất?', 'Where are most customers?')}</span>
              <Select
                size="small"
                style={{ width: 176, flexShrink: 0 }}
                value={g.tuyen}
                onChange={(tuyen) => dat({ tuyen })}
                options={Object.entries(TEN_TUYEN).map(([value, ten]) => ({ value, label: tr(...ten) }))}
                aria-label={tr('Khách ở đâu nhiều nhất?', 'Where are most customers?')}
              />
            </label>
            <span>{tr('Cứ 10 đơn gửi đi thì có mấy đơn:', 'Out of 10 orders, how many are:')}</span>
            {o('donNhe', tr(`Nhẹ, tới ${pt(NHOM_CAN.nhe)} kg`, `Light, up to ${NHOM_CAN.nhe} kg`), tr('đơn', 'orders'), { value: donNhe(g), disabled: true })}
            {o('donVua', tr(`Vừa, tới ${NHOM_CAN.vua} kg`, `Medium, up to ${NHOM_CAN.vua} kg`), tr('đơn', 'orders'), { precision: 0, max: 10 - (g.donNang ?? 0) })}
            {o('donNang', tr(`Nặng, tới ${NHOM_CAN.nang} kg`, `Heavy, up to ${NHOM_CAN.nang} kg`), tr('đơn', 'orders'), { precision: 0, max: 10 - (g.donVua ?? 0) })}
          </>
        )}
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
            {g.quangCao === 0 && (
              <div className="ml-reco-warn">{tr('Chưa tính quảng cáo, nên số lời đang cao hơn thực tế.', 'Advertising is not included, so the profit shown is too high.')}</div>
            )}
            {r.donHoaVon === null && (
              <div className="ml-reco-warn">{tr('Mỗi đơn đang lỗ, bán thêm cũng không hòa vốn.', 'Each order loses money, so more sales will not break even.')}</div>
            )}
          </div>

          {!gan && (
            <>
              <div style={{ marginTop: 12 }}><Text strong>{tr('Phí giao theo nơi khách ở (giá GHTK)', 'Delivery by customer location (GHTK prices)')}</Text></div>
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
          )}
        </>
      ) : (
        <Alert type="info" showIcon title={coNguoi
          ? tr('Còn ô trống, hoặc đơn trả lại không ít hơn đơn đã gửi.', 'A field is empty, or returned orders are not fewer than orders sent.')
          : tr('Vùng này không có người mua online để tính.', 'There are no online buyers in this area.')} />
      )}
      <p className="ml-note" style={{ marginBottom: 0 }}>
        {gan
          ? tr(
            'Phí giao theo bảng 08/07/2026, giờ cao điểm có thể cao hơn. Chưa gồm thuế. Không ảnh hưởng điểm MPI. Nguồn: ',
            'Delivery price from the 8 Jul 2026 table; peak hours may cost more. Tax excluded. Does not affect the MPI score. Source: ',
          )
          : tr(
            'Phí xem ngày 27/12/2026, cho shop thường, chưa gồm voucher, thuế. Đơn qua sàn có thể có phí giao khác. Không ảnh hưởng điểm MPI. Nguồn: ',
            'Fees checked 27 Dec 2026, for standard shops, excluding vouchers and tax. Marketplace delivery may differ. Does not affect the MPI score. Sources: ',
          )}
        {NGUON[g.kieu].map(([ten, url], i) => (
          <span key={ten}>{i > 0 && ', '}<a href={url} target="_blank" rel="noreferrer">{ten}</a></span>
        ))}.
      </p>
    </Card>
  );
}
