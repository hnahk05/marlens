import { Button, Segmented, Tag } from 'antd';
import { CheckOutlined, MinusOutlined } from '@ant-design/icons';
import { useLang } from '../../i18n/useLang';
import { useAuth } from '../../auth/useAuth';
import { tien } from './tien';

// Bảng giá 3 gói: Miễn phí, Pro, Doanh nghiệp. Quyền lợi chưa có trong bản demo ghi "dự kiến".
export default function BangGia({ data, cycle, setCycle, onChoose }) {
  const { tr, tx } = useLang();
  const { plan, account } = useAuth();
  const quyen = data.quyen;
  const tietKiem = (g) => (g.gia_thang ? Math.round((1 - g.gia_nam / (g.gia_thang * 12)) * 100) : 0);

  return (
    <div className="ml-stack">
      <div className="gd-cycle">
        <Segmented
          value={cycle}
          onChange={setCycle}
          options={[
            { value: 'thang', label: tr('Theo tháng', 'Monthly') },
            { value: 'nam', label: tr('Theo năm (tiết kiệm ~17%)', 'Yearly (save ~17%)') },
          ]}
        />
      </div>
      {data.goi.map((g) => {
        const gia = cycle === 'thang' ? g.gia_thang : g.gia_nam;
        const dangDung = !!account && plan === g.ma;
        return (
          <article key={g.ma} className={g.noi_bat ? 'gd-plan is-featured' : 'gd-plan'} aria-label={tx(g.ten)}>
            <header className="gd-plan-head">
              <div>
                <div className="gd-plan-name">
                  {tx(g.ten)}
                  {g.noi_bat && <Tag color="blue">{tr('Phổ biến', 'Popular')}</Tag>}
                  {dangDung && <Tag color="green">{tr('Bạn đang dùng', 'Your plan')}</Tag>}
                </div>
                <div className="gd-plan-desc">{tx(g.mo_ta)}</div>
              </div>
              <div className="gd-price">
                <strong>{gia ? tien(gia) : tr('0 đ', '0 VND')}</strong>
                <span>{gia ? (cycle === 'thang' ? tr('/ tháng', '/ month') : tr('/ năm', '/ year')) : tr('mãi mãi', 'forever')}</span>
                {cycle === 'nam' && gia > 0 && <em>{tr(`tiết kiệm ${tietKiem(g)}%`, `save ${tietKiem(g)}%`)}</em>}
              </div>
            </header>
            <ul className="gd-features">
              {quyen.map((q) => {
                const co = g.quyen.includes(q.ma);
                return (
                  <li key={q.ma} className={co ? '' : 'is-off'}>
                    {co ? <CheckOutlined className="gd-yes" /> : <MinusOutlined className="gd-no" />}
                    <span>{tx(q.ten)}{co && !q.co_trong_demo && <Tag className="gd-soon">{tr('dự kiến', 'planned')}</Tag>}</span>
                  </li>
                );
              })}
            </ul>
            {g.ma === 'mien_phi' ? (
              <Button block disabled={dangDung || plan === 'mien_phi'} onClick={() => onChoose(g.ma)}>
                {dangDung || plan === 'mien_phi' ? tr('Gói mặc định', 'Default plan') : tr('Dùng gói Miễn phí', 'Use the Free plan')}
              </Button>
            ) : (
              <Button block type={g.noi_bat ? 'primary' : 'default'} onClick={() => onChoose(g.ma)}>
                {dangDung ? tr('Gia hạn', 'Renew') : tr(`Mua gói ${tx(g.ten)}`, `Buy ${tx(g.ten)}`)}
              </Button>
            )}
          </article>
        );
      })}
      <p className="gd-note">{tx([
        'Giá đề xuất của nhóm cho bản demo, chưa khảo sát thị trường. Thanh toán trong MarLens là thanh toán thử: không kết nối cổng thanh toán, không nhập số thẻ, không trừ tiền.',
        'Prices are the team\'s proposal for this demo, not yet tested with customers. Payment in MarLens is simulated: no payment gateway, no card details, no money is charged.',
      ])}</p>
    </div>
  );
}
