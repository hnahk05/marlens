import { useEffect, useState } from 'react';
import {
  Card, Empty, Spin, Tag, Tooltip,
} from 'antd';
import { ArrowDownOutlined, ArrowUpOutlined, InfoCircleOutlined } from '@ant-design/icons';
import { useMapData } from '../map/useMapData';
import { fmtNumber, noData } from '../utils/format';
import { useLang } from '../i18n/useLang';
import { loaiDonVi, term } from '../i18n/terms';
import { KIEU } from '../pages/ThiTruong/nhuCau';
import { layKieuKhuVuc } from '../pages/ThiTruong/kieuKhuVuc';
import DanhGiaNganh from './DanhGiaNganh';

// Thẻ khu vực: 4 số chính viết to, mỗi số so với xã/phường điển hình (trung vị) và kèm hạng;
// nguồn, kỳ số liệu nằm trong biểu tượng ⓘ để không lấn át con số.

const CHINH = ['dan_so', 'mat_do', 'so_poi', 'so_cong_ty'];
const PHU = ['dien_tich_km2', 'km_duong'];
const DIGITS = { dan_so: 0, mat_do: 0, so_poi: 0, so_cong_ty: 0, dien_tich_km2: 1, km_duong: 1 };

function SourceTip({ ct }) {
  const { tr } = useLang();
  if (!ct?.nguon && !ct?.ky) return null;
  const text = (
    <div style={{ fontSize: 12 }}>
      {ct.ky && <div>{tr('Kỳ số liệu', 'Period')}: {ct.ky}</div>}
      {ct.nguon && <div>{tr('Nguồn', 'Source')}: {ct.nguon}</div>}
    </div>
  );
  return (
    <Tooltip title={text}>
      <InfoCircleOutlined className="ml-area-info" aria-label={tr('Nguồn số liệu', 'Data source')} tabIndex={0} />
    </Tooltip>
  );
}

function Compare({ ss }) {
  const { tr } = useLang();
  if (!ss || ss.ty_le == null) return null;
  const r = ss.ty_le;
  let text;
  const x = fmtNumber(r, r >= 10 ? 0 : 1);
  if (r >= 1.15) text = tr(`gấp ${x} lần xã điển hình`, `${x}× a typical ward`);
  else if (r <= 0.87) text = tr(`bằng ${fmtNumber(r * 100, 0)}% xã điển hình`, `${fmtNumber(r * 100, 0)}% of a typical ward`);
  else text = tr('ngang xã điển hình', 'about a typical ward');
  const Icon = r >= 1.15 ? ArrowUpOutlined : r <= 0.87 ? ArrowDownOutlined : null;
  return (
    <div className="ml-area-cmp">
      {Icon && <Icon className={r >= 1 ? 'is-up' : 'is-down'} />}
      <span>{text}</span>
    </div>
  );
}

function Tile({ ct, ss, lang }) {
  // Hạng (#2) ở góc phải nhãn; chú thích dưới thẻ nói rõ "hạng trên 93 xã/phường"
  const ten = term(lang, 'chiTieu', ct.ma_chi_tieu, ct.ten);
  const donVi = ct.don_vi && term(lang, 'donVi', ct.don_vi, ct.don_vi);
  const coSo = ct.gia_tri !== null && ct.gia_tri !== undefined;
  return (
    <div className="ml-area-tile">
      <div className="ml-area-label">
        <span>{ten}<SourceTip ct={ct} /></span>
        {ss && <span className="ml-area-rank">#{ss.hang}</span>}
      </div>
      <div className="ml-area-value ml-num">
        {coSo ? fmtNumber(ct.gia_tri, DIGITS[ct.ma_chi_tieu] ?? 1) : <span className="ml-area-empty">{noData()}</span>}
        {coSo && donVi && <span className="ml-area-unit">{donVi}</span>}
      </div>
      {ct.loai_du_lieu === 'mo_phong' && <Tag color="orange">{lang === 'en' ? 'Simulated' : 'Mô phỏng'}</Tag>}
      <Compare ss={ss} />
    </div>
  );
}

export default function InfoPanel() {
  const { selected, stats, statsLoading, wardFc } = useMapData();
  const { lang, tr } = useLang();
  const [kieuMap, setKieuMap] = useState(null);

  // Kiểu khu vực chỉ để gắn nhãn; không tải được thì thẻ vẫn hiện bình thường
  const isXa = selected?.cap === 'xa';
  useEffect(() => {
    if (!isXa) return undefined;
    let active = true;
    layKieuKhuVuc().then((m) => { if (active) setKieuMap(m); }, () => {});
    return () => { active = false; };
  }, [isXa]);

  if (!selected) {
    return (
      <Card size="small" title={tr('Thông tin khu vực', 'Area details')}>
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={tr('Bấm vào một xã/phường trên bản đồ', 'Click a commune/ward on the map')} />
      </Card>
    );
  }

  const title = selected.ten ?? stats?.ten ?? selected.ma;
  const ct = Object.fromEntries((stats?.chi_tieu ?? []).map((c) => [c.ma_chi_tieu, c]));
  const ss = stats?.so_sanh ?? null;
  const loai = isXa ? wardFc?.features.find((f) => f.properties.ma_xa === selected.ma)?.properties.loai : null;
  const kieu = isXa ? kieuMap?.get(selected.ma) : null;
  const tongXa = ss?.dan_so?.tong ?? ss?.mat_do?.tong;

  return (
    <Card size="small" className="ml-area">
      <div className="ml-area-head">
        <div className="ml-area-name">{title}</div>
        <div className="ml-area-sub">
          {isXa ? (loai ? loaiDonVi(lang, loai) : tr('Xã/phường', 'Commune/ward')) : tr('Thành phố', 'City')}
          {' · '}{tr('Mã', 'Code')} {selected.ma}
          {kieu && KIEU[kieu] && (
            <Tag className="ml-area-kieu" style={{ borderColor: KIEU[kieu].color }}>
              <span className="ml-area-dot" style={{ background: KIEU[kieu].color }} />
              {lang === 'en' ? KIEU[kieu].en : KIEU[kieu].vi}
            </Tag>
          )}
        </div>
      </div>
      <Spin spinning={statsLoading}>
        {stats ? (
          <>
            <div className="ml-area-grid">
              {CHINH.filter((k) => ct[k]).map((k) => <Tile key={k} ct={ct[k]} ss={ss?.[k]} lang={lang} />)}
            </div>
            <dl className="ml-area-more">
              {PHU.filter((k) => ct[k]).map((k) => (
                <div key={k}>
                  <dt>{term(lang, 'chiTieu', k, ct[k].ten)}<SourceTip ct={ct[k]} /></dt>
                  <dd className="ml-num">
                    {ct[k].gia_tri == null ? noData() : `${fmtNumber(ct[k].gia_tri, DIGITS[k])} ${term(lang, 'donVi', ct[k].don_vi, ct[k].don_vi)}`}
                    {ss?.[k] && <span className="ml-area-rank">#{ss[k].hang}</span>}
                  </dd>
                </div>
              ))}
            </dl>
            {ss && (
              <p className="ml-note" style={{ margin: '8px 0 0' }}>
                {tr(
                  `#: hạng trên ${tongXa ?? 93} xã/phường (1 là cao nhất). Xã điển hình = mức trung vị. Di chuột vào ⓘ để xem nguồn.`,
                  `#: rank among ${tongXa ?? 93} units (1 = highest). Typical ward = median. Hover ⓘ for sources.`,
                )}
              </p>
            )}
            {isXa && ss && <DanhGiaNganh ma={selected.ma} />}
          </>
        ) : (
          !statsLoading && <div className="ml-note">{tr('Chưa có dữ liệu thống kê cho khu vực này.', 'No statistics for this area yet.')}</div>
        )}
      </Spin>
    </Card>
  );
}
