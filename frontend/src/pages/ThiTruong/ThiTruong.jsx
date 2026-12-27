import { useEffect, useMemo, useState } from 'react';
import {
  Alert, Button, Segmented, Select, Spin, Tag,
} from 'antd';
import {
  AlertOutlined, BulbOutlined, CheckCircleOutlined, ExperimentOutlined, RiseOutlined,
} from '@ant-design/icons';
import {
  Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { api } from '../../api/client';
import { useMap } from '../../map/useMap';
import { CITY, useMapData } from '../../map/useMapData';
import { fitToBbox } from '../../map/layers';
import { COMPANY_GROUPS } from '../../map/overlays';
import { bboxOf } from '../../utils/geo';
import { fmtNumber } from '../../utils/format';
import PageHeader from '../../components/PageHeader';
import { ChartTip } from '../../charts/ChartTip';
import {
  AXIS_DARK, BAR_H, cursorFill, LABEL, MUTED, PRIMARY,
} from '../../charts/chartTheme';
import { useLang } from '../../i18n/useLang';
import { term } from '../../i18n/terms';
import {
  DAC_TRUNG, KIEU, MUC, NHOM,
} from './nhuCau';
import { clearCategoryLayer, joinWards, showCategoryLayer } from './thiTruongLayer';
import './ThiTruong.css';

// Màn Thị trường & Nhu cầu: tổng quan kiểu BI, chỉ số thiếu cung theo nhóm nhu cầu,
// và phân khúc xã/phường bằng K-means (GET /api/thi-truong/*).

const BAR = PRIMARY;
const BAR_MUTED = MUTED;
const CO_BAN = ['mua_sam', 'an_uong', 'y_te', 'giao_duc', 'tai_chinh'];

// Tải dữ liệu theo khóa; chỉ cập nhật state trong callback (không setState đồng bộ trong effect).
function useLoad(key, load) {
  const [state, setState] = useState({ key: null, data: null, error: null });
  useEffect(() => {
    if (key == null) return undefined;
    let active = true;
    load().then(
      (data) => { if (active) setState({ key, data, error: null }); },
      (error) => { if (active) setState({ key, data: null, error }); },
    );
    return () => { active = false; };
    // load đổi theo key nên chỉ cần key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const ready = state.key === key;
  return { data: ready ? state.data : null, error: ready ? state.error : null, loading: !ready };
}

function HBar({ rows, digits = 0, unit = '', height }) {
  return (
    <div style={{ height: height ?? Math.max(120, rows.length * 30 + 16) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 56, left: 0, bottom: 4 }} barCategoryGap={7}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="name" width={172} tick={{ ...AXIS_DARK, fontSize: 12 }} axisLine={false} tickLine={false} interval={0} />
          <Tooltip
            cursor={cursorFill}
            content={<ChartTip format={(v) => `${fmtNumber(v, digits)}${unit ? ` ${unit}` : ''}`} nameOf={(k, p) => p.payload.name} title={() => null} />}
          />
          <Bar dataKey="value" {...BAR_H}>
            {rows.map((r) => <Cell key={r.name} fill={r.color ?? BAR} />)}
            <LabelList dataKey="value" position="right" formatter={(v) => fmtNumber(v, digits)} style={LABEL} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function Kpi({ label, value }) {
  return (
    <div className="tt-kpi">
      <div className="tt-kpi-value">{value}</div>
      <div className="tt-kpi-label">{label}</div>
    </div>
  );
}

function Section({ title, children, extra }) {
  return (
    <section className="tt-section">
      <div className="tt-section-head"><h5>{title}</h5>{extra}</div>
      {children}
    </section>
  );
}

const tenKieu = (lang, kieu) => (lang === 'en' ? KIEU[kieu]?.en : KIEU[kieu]?.vi) ?? kieu;
const tenNhom = (tx, nhom) => tx(NHOM[nhom] ?? [nhom, nhom]);

const TEN_POI_VI = {
  an_uong: 'Ăn uống', luu_tru: 'Lưu trú', giao_thong: 'Giao thông', cua_hang_khac: 'Cửa hàng khác',
  du_lich: 'Du lịch', ngan_hang: 'Ngân hàng, ATM', tien_loi: 'Tiện lợi', giao_duc: 'Giáo dục',
  giai_tri: 'Giải trí', ton_giao: 'Tôn giáo', y_te: 'Y tế', co_quan: 'Cơ quan', thoi_trang: 'Thời trang',
  cho: 'Chợ', sieu_thi: 'Siêu thị', dien_tu: 'Điện tử', buu_cuc: 'Bưu cục', nha_cua: 'Nhà cửa',
  tttm: 'TTTM', my_pham: 'Mỹ phẩm',
};

function TongQuan({ tq, pc }) {
  const { lang, tr, tx } = useLang();
  const tongDan = pc.cum.reduce((s, c) => s + c.dan_so, 0);
  const loi = pc.cum.find((c) => c.kieu === 'loi_do_thi');
  const coBan = tq.nhu_cau.filter((n) => CO_BAN.includes(n.nhom));
  const mongNhat = [...coBan].sort((a, b) => a.tren_10k_dan - b.tren_10k_dan)[0];
  const nhomCt = Object.fromEntries(COMPANY_GROUPS.map((g) => [g.code, [g.label, g.en]]));
  const mauCt = Object.fromEntries(COMPANY_GROUPS.map((g) => [g.code, g.color]));

  return (
    <>
      <div className="tt-kpis">
        <Kpi label={tr('dân (93 xã/phường)', 'residents (93 units)')} value={fmtNumber(tq.dan_so)} />
        <Kpi label={tr('điểm POI', 'POIs')} value={fmtNumber(tq.so_poi)} />
        <Kpi label={tr('công ty', 'companies')} value={fmtNumber(tq.so_cong_ty)} />
        <Kpi label={tr('km đường', 'km of roads')} value={fmtNumber(tq.km_duong)} />
      </div>

      <div className="tt-insight">
        <BulbOutlined />
        <div>
          {loi && (
            <p>
              {tr(
                `${fmtNumber((loi.dan_so / tongDan) * 100, 0)}% dân số sống ở ${loi.so_xa} xã/phường "lõi đô thị", nơi tập trung phần lớn cửa hàng và doanh nghiệp.`,
                `${fmtNumber((loi.dan_so / tongDan) * 100, 0)}% of residents live in ${loi.so_xa} "urban core" units, where most shops and companies are.`,
              )}
            </p>
          )}
          {mongNhat && (
            <p>
              {tr(
                `Nhu cầu thiết yếu được phủ mỏng nhất: ${tenNhom(tx, mongNhat.nhom).toLowerCase()} (${fmtNumber(mongNhat.tren_10k_dan, 2)} điểm trên 10.000 dân).`,
                `Most thinly covered basic need: ${tenNhom(tx, mongNhat.nhom).toLowerCase()} (${fmtNumber(mongNhat.tren_10k_dan, 2)} points per 10,000 residents).`,
              )}
            </p>
          )}
        </div>
      </div>

      <Section title={tr('Dân số theo kiểu khu vực', 'Population by area type')}>
        <HBar rows={pc.cum.map((c) => ({ name: tenKieu(lang, c.kieu), value: c.dan_so, color: KIEU[c.kieu]?.color }))} unit={tr('người', 'people')} />
        <p className="ml-note">{tr('Kiểu khu vực lấy từ phân khúc K-means (thẻ "Phân khúc").', 'Area types come from K-means segmentation ("Segments" tab).')}</p>
      </Section>

      <Section title={tr('Mức phủ từng nhóm nhu cầu (điểm trên 10.000 dân)', 'Coverage by need (points per 10,000 residents)')}>
        <HBar
          digits={2}
          rows={tq.nhu_cau.map((n) => ({
            name: tenNhom(tx, n.nhom).split(' (')[0],
            value: n.tren_10k_dan,
            color: n.it_du_lieu ? BAR_MUTED : BAR,
          }))}
        />
        <p className="ml-note">{tr('Cột xám: ít hơn 100 điểm trên bản đồ, chỉ để tham khảo.', 'Grey bars: fewer than 100 mapped points, indicative only.')}</p>
      </Section>

      <Section title={tr('Doanh nghiệp theo ngành', 'Companies by sector')}>
        <HBar rows={tq.cong_ty_theo_nhom.map((r) => ({ name: tx(nhomCt[r.nhom] ?? [r.nhom, r.nhom]), value: r.so_luong, color: mauCt[r.nhom] }))} />
      </Section>

      <Section title={tr('Loại điểm POI nhiều nhất', 'Most common POI types')}>
        <HBar rows={tq.poi_theo_loai.slice(0, 8).map((r) => ({ name: lang === 'en' ? term('en', 'poi', r.loai, r.loai) : (TEN_POI_VI[r.loai] ?? r.loai), value: r.so_luong }))} />
      </Section>
    </>
  );
}


function ThieuCung({ nhom, setNhom, tc, loading, error, tq, pc, onPick, picked }) {
  const { lang, tr, tx } = useLang();
  const itDuLieu = new Set(tq?.nhu_cau.filter((n) => n.it_du_lieu).map((n) => n.nhom));
  const thieu = tc?.xa.filter((x) => x.muc === 'thieu') ?? [];
  const du = (tc?.xa.filter((x) => x.muc === 'du') ?? []).sort((a, b) => a.khoang_trong - b.khoang_trong);
  const tenCum = (id) => tenKieu(lang, pc?.cum[id]?.kieu);

  const item = (x, loai) => (
    <button type="button" key={x.ma_xa} className={`ml-pick${picked === x.ma_xa ? ' is-active' : ''}`} onClick={() => onPick(x.ma_xa)}>
      <div className="tt-pick-head">
        <strong>{x.ten}</strong>
        <span className={`tt-gap tt-gap-${loai}`}>
          {loai === 'thieu'
            ? tr(`thiếu ~${fmtNumber(x.khoang_trong, 0)} điểm`, `~${fmtNumber(x.khoang_trong, 0)} short`)
            : tr(`dư ~${fmtNumber(-x.khoang_trong, 0)} điểm`, `~${fmtNumber(-x.khoang_trong, 0)} extra`)}
        </span>
      </div>
      <div className="ml-pick-meta">
        {tr(
          `Có ${x.so_diem} điểm cho ${fmtNumber(x.dan_so)} dân; mức phổ biến ở khu vực cùng kiểu là ${fmtNumber(x.ky_vong, 0)} điểm`,
          `${x.so_diem} points for ${fmtNumber(x.dan_so)} residents; typical for similar areas: ${fmtNumber(x.ky_vong, 0)}`,
        )}
        {' · '}{tenCum(x.cum)}
      </div>
    </button>
  );

  return (
    <>
      <p className="tt-lead">
        {tr(
          'Khu vực đông dân nhưng ít điểm phục vụ một nhu cầu là nơi nhu cầu chưa được đáp ứng: cơ hội mở điểm bán mới.',
          'Populous areas with few outlets for a need are where demand is unmet: an opening for a new store.',
        )}
      </p>
      <Select
        value={nhom}
        onChange={setNhom}
        style={{ width: '100%' }}
        options={Object.keys(NHOM).map((k) => ({
          value: k,
          label: <span>{tenNhom(tx, k)}{itDuLieu.has(k) && <Tag style={{ marginLeft: 6 }}>{tr('ít dữ liệu', 'sparse')}</Tag>}</span>,
        }))}
      />
      {error && <Alert style={{ marginTop: 12 }} type="error" showIcon title={tr('Không tải được chỉ số thiếu cung.', 'Could not load supply gaps.')} description={error.message} />}
      {loading && !error && <div className="tt-center"><Spin /></div>}
      {tc && (
        <>
          {tc.it_du_lieu && (
            <Alert
              style={{ marginTop: 12 }}
              type="warning"
              showIcon
              title={tr(
                `Cả thành phố chỉ có ${tc.tong_diem} điểm loại này trên bản đồ, kết quả chưa đáng tin.`,
                `Only ${tc.tong_diem} such points are mapped city-wide; results are not reliable.`,
              )}
            />
          )}
          <div className="tt-legend">
            {Object.entries(MUC).map(([m, v]) => (
              <span key={m}><i style={{ background: v.color }} />{lang === 'en' ? v.en : v.vi} ({tc.dem_muc[m] ?? 0})</span>
            ))}
          </div>

          <Section title={<><AlertOutlined style={{ color: MUC.thieu.color }} /> {tr('Khu vực thiếu cung', 'Under-supplied areas')}</>}>
            {thieu.length
              ? <div className="tt-list">{thieu.map((x) => item(x, 'thieu'))}</div>
              : <p className="ml-note">{tr('Không có khu vực nào thiếu rõ rệt (sau kiểm định thống kê).', 'No area is clearly under-supplied (after the statistical test).')}</p>}
          </Section>

          {du.length > 0 && (
            <Section title={<><RiseOutlined style={{ color: MUC.du.color }} /> {tr('Dư cung: cạnh tranh cao, nên tránh', 'Over-supplied: crowded, avoid')}</>}>
              <div className="tt-list">{du.slice(0, 5).map((x) => item(x, 'du'))}</div>
            </Section>
          )}

          <details className="tt-method">
            <summary><ExperimentOutlined /> {tr('Cách tính', 'Method')}</summary>
            <p>
              {tr(
                'Mức phổ biến = trung vị số điểm trên 10.000 dân của các xã cùng kiểu khu vực (thẻ Phân khúc). Kỳ vọng = dân số × mức phổ biến. Xã bị coi là thiếu khi có ít hơn 80% kỳ vọng và kiểm định Poisson cho p ≤ 0,05, nên chênh lệch không phải do ngẫu nhiên. Kỳ vọng dưới 2 điểm thì không kết luận.',
                'Typical level = median points per 10,000 residents among units of the same area type (Segments tab). Expected = population × typical level. A unit is under-supplied when it has under 80% of expected and a Poisson test gives p ≤ 0.05, so the gap is not chance. No verdict when fewer than 2 points are expected.',
              )}
            </p>
            <p>
              {tr(
                `Loại POI tính: ${tc.loai_poi.map((l) => TEN_POI_VI[l] ?? l).join(', ')}. Dữ liệu OpenStreetMap có thể thiếu cửa hàng chưa ai vẽ, nên "thiếu cung" là gợi ý để đi khảo sát, không phải kết luận cuối.`,
                `POI types counted: ${tc.loai_poi.map((l) => term('en', 'poi', l, l)).join(', ')}. OpenStreetMap may miss unmapped shops, so "under-supplied" is a lead to survey, not a final verdict.`,
              )}
            </p>
          </details>
        </>
      )}
    </>
  );
}

function PhanKhuc({ k, setK, pc, loading, error, focus, setFocus }) {
  const { lang, tr, tx } = useLang();
  const fmtDt = (key, v) => {
    const d = DAC_TRUNG[key];
    return d.pct ? `${fmtNumber(v * 100, 0)}%` : `${fmtNumber(v, d.digits)}${d.unit[0] ? ` ${tx(d.unit)}` : ''}`;
  };
  return (
    <>
      <p className="tt-lead">
        {tr(
          'Gom 93 xã/phường thành các nhóm giống nhau về dân cư, cửa hàng và doanh nghiệp (thuật toán K-means). Mỗi nhóm là một kiểu khách hàng với nhu cầu khác nhau.',
          'Groups the 93 units by similar population, shops and companies (K-means). Each group is a customer type with different needs.',
        )}
      </p>
      <div className="tt-row">
        <span>{tr('Số nhóm', 'Groups')}</span>
        <Select value={k} onChange={setK} style={{ width: 80 }} options={[3, 4, 5, 6, 7].map((n) => ({ value: n, label: n }))} />
        {pc && <span className="ml-note">{tr('Độ tách bạch (silhouette)', 'Separation (silhouette)')}: {fmtNumber(pc.silhouette, 2)}</span>}
      </div>
      {error && <Alert style={{ marginTop: 12 }} type="error" showIcon title={tr('Không tải được phân khúc.', 'Could not load segments.')} description={error.message} />}
      {loading && !error && <div className="tt-center"><Spin /></div>}
      {pc && (
        <>
          <p className="ml-note" style={{ marginTop: 8 }}>{tr('Bấm một nhóm để làm nổi các xã/phường của nhóm đó trên bản đồ.', 'Click a group to highlight its units on the map.')}</p>
          <div className="tt-list">
            {pc.cum.map((c) => {
              const kieu = KIEU[c.kieu];
              const xa = pc.xa.filter((x) => x.cum === c.id).map((x) => x.ten);
              const active = focus === c.id;
              return (
                <button type="button" key={c.id} className={`ml-pick tt-cum${active ? ' is-active' : ''}`} onClick={() => setFocus(active ? null : c.id)}>
                  <div className="tt-pick-head">
                    <span className="tt-swatch" style={{ background: kieu?.color }} />
                    <strong>{tenKieu(lang, c.kieu)}</strong>
                    <span className="ml-pick-meta">{tr(`${c.so_xa} xã · ${fmtNumber(c.dan_so)} dân`, `${c.so_xa} units · ${fmtNumber(c.dan_so)} people`)}</span>
                  </div>
                  <div className="ml-pick-meta">{kieu && tx(kieu.moTa)}</div>
                  <dl className="tt-profile">
                    {Object.keys(DAC_TRUNG).map((key) => (
                      <div key={key}><dt>{tx(DAC_TRUNG[key].label)}</dt><dd>{fmtDt(key, c.trung_vi[key])}</dd></div>
                    ))}
                  </dl>
                  {kieu && (
                    <div className="tt-needs">
                      <BulbOutlined /> <span><b>{tr('Nhu cầu gợi ý', 'Likely needs')}:</b> {tx(kieu.nhuCau)}</span>
                    </div>
                  )}
                  {active && <div className="ml-pick-meta tt-members">{xa.join(', ')}</div>}
                </button>
              );
            })}
          </div>
          <p className="ml-note">{tr('Số liệu trên mỗi thẻ là trung vị của nhóm. "Nhu cầu gợi ý" là giả thuyết suy ra từ đặc trưng, cần khảo sát để kiểm chứng.', 'Figures are group medians. "Likely needs" are hypotheses drawn from the features and need field checks.')}</p>

          <details className="tt-method">
            <summary><ExperimentOutlined /> {tr('Cách chọn số nhóm', 'Choosing the number of groups')}</summary>
            <p>
              {tr(
                'Đặc trưng: mật độ dân, POI/km², công ty/km² (lấy log), tỉ lệ POI du lịch và tỉ lệ công ty sản xuất (làm trơn về mức chung khi xã có ít điểm), chuẩn hóa z-score. K-means chạy 30 lần khởi tạo k-means++, giữ lần tốt nhất. Inertia giảm chậm dần sau k = 5 (điểm khuỷu tay) và 5 nhóm đều đặt tên được, nên mặc định k = 5.',
                'Features: population density, POIs/km², companies/km² (log), share of tourism POIs and share of manufacturing firms (shrunk toward the city level for units with few points), z-scored. K-means runs 30 k-means++ starts and keeps the best. Inertia flattens after k = 5 (elbow) and all 5 groups are nameable, so k = 5 is the default.',
              )}
            </p>
            <table className="tt-table">
              <thead><tr><th>k</th><th>{tr('Inertia', 'Inertia')}</th><th>Silhouette</th></tr></thead>
              <tbody>
                {pc.danh_gia.map((d) => (
                  <tr key={d.k} className={d.k === k ? 'is-current' : ''}>
                    <td>{d.k}</td><td>{fmtNumber(d.inertia, 1)}</td><td>{fmtNumber(d.silhouette, 3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </>
  );
}

export default function ThiTruong() {
  const { map } = useMap();
  const { wardFc, holdFill, focusWard } = useMapData();
  const { tr } = useLang();
  const [tab, setTab] = useState('tong_quan');
  const [k, setK] = useState(5);
  const [nhom, setNhom] = useState('mua_sam');
  const [focus, setFocus] = useState(null);
  const [picked, setPicked] = useState(null);
  const [attempt, setAttempt] = useState(0);

  const tqRes = useLoad(`tq-${attempt}`, () => api.thiTruongTongQuan());
  const pcRes = useLoad(`pc-${k}-${attempt}`, () => api.thiTruongPhanCum(k));
  const tcRes = useLoad(tab === 'thieu_cung' ? `tc-${nhom}-${k}-${attempt}` : null, () => api.thiTruongThieuCung(nhom, k));
  // Hình học xã/phường: dùng lớp đã nạp của bản đồ, chưa có thì tự tải
  const ownWards = useLoad(wardFc ? null : 'wards', () => api.geoWards(CITY));
  const wards = wardFc ?? ownWards.data;

  const pc = pcRes.data;
  const tc = tcRes.data;

  // Dữ liệu tô màu: theo mức thiếu cung ở thẻ Thiếu cung, còn lại theo nhóm phân khúc
  const layer = useMemo(() => {
    if (!wards) return null;
    if (tab === 'thieu_cung') {
      if (!tc) return null;
      const colors = Object.fromEntries(Object.entries(MUC).map(([m, v]) => [m, v.color]));
      return { fc: joinWards(wards, new Map(tc.xa.map((x) => [x.ma_xa, x.muc])), 'v'), colors, focus: null };
    }
    if (!pc) return null;
    const colors = Object.fromEntries(pc.cum.map((c) => [String(c.id), KIEU[c.kieu]?.color ?? '#999']));
    return {
      fc: joinWards(wards, new Map(pc.xa.map((x) => [x.ma_xa, x.cum])), 'v'),
      colors,
      focus: tab === 'phan_khuc' ? focus : null,
    };
  }, [wards, tab, tc, pc, focus]);

  useEffect(() => {
    if (!map || !layer?.fc.features.length) return undefined;
    const draw = () => {
      map.off('idle', draw);
      showCategoryLayer(map, layer.fc, 'v', layer.colors, layer.focus);
    };
    holdFill(true);
    map.on('style.load', draw);
    if (map.isStyleLoaded()) draw();
    else map.on('idle', draw);
    return () => {
      map.off('idle', draw);
      map.off('style.load', draw);
    };
  }, [map, layer, holdFill]);

  // Rời màn hình: gỡ lớp và trả lại lớp dân số
  useEffect(() => () => {
    if (map) clearCategoryLayer(map);
    holdFill(false);
  }, [map, holdFill]);

  // Làm nổi một nhóm: thu bản đồ về khung bao các xã của nhóm
  useEffect(() => {
    if (!map || focus == null || !pc || !wards) return;
    const codes = new Set(pc.xa.filter((x) => x.cum === focus).map((x) => x.ma_xa));
    const geoms = wards.features.filter((f) => codes.has(f.properties.ma_xa)).map((f) => f.geometry.coordinates);
    const bb = bboxOf({ coordinates: geoms });
    if (bb) fitToBbox(map, bb, { maxZoom: 12 });
  }, [map, focus, pc, wards]);

  const pick = (ma) => {
    setPicked(ma);
    focusWard(ma, CITY);
  };
  const changeK = (v) => { setK(v); setFocus(null); };
  const err = tqRes.error || pcRes.error;

  return (
    <>
      <PageHeader
        title={tr('Thị trường & Nhu cầu', 'Market & Needs')}
        sub={tr(
          'Hiểu khách hàng sống ở đâu, thuộc kiểu khu vực nào và nhu cầu nào còn chưa được phục vụ.',
          'See where customers live, what kind of area it is, and which needs are not yet served.',
        )}
      />
      <Segmented
        block
        value={tab}
        onChange={setTab}
        options={[
          { value: 'tong_quan', label: tr('Tổng quan', 'Overview') },
          { value: 'thieu_cung', label: tr('Thiếu cung', 'Supply gaps') },
          { value: 'phan_khuc', label: tr('Phân khúc', 'Segments') },
        ]}
        style={{ marginBottom: 14 }}
      />
      {err && (
        <Alert
          type="error"
          showIcon
          title={tr('Không tải được dữ liệu thị trường.', 'Could not load market data.')}
          description={err.message}
          action={<Button size="small" onClick={() => setAttempt((n) => n + 1)}>{tr('Thử lại', 'Retry')}</Button>}
        />
      )}
      {tab === 'tong_quan' && (tqRes.data && pc
        ? <TongQuan tq={tqRes.data} pc={pc} />
        : !err && <div className="tt-center"><Spin /></div>)}
      {tab === 'thieu_cung' && (
        <ThieuCung
          nhom={nhom}
          setNhom={setNhom}
          tc={tc}
          loading={tcRes.loading}
          error={tcRes.error}
          tq={tqRes.data}
          pc={pc}
          onPick={pick}
          picked={picked}
        />
      )}
      {tab === 'phan_khuc' && (
        <PhanKhuc k={k} setK={changeK} pc={pc} loading={pcRes.loading} error={pcRes.error} focus={focus} setFocus={setFocus} />
      )}
      <p className="ml-note tt-foot">
        <CheckCircleOutlined /> {tr(
          'Tính từ dữ liệu đang có (dân số, POI, công ty, đường), không thu thập thêm. Không có dữ liệu thu nhập, chi tiêu cấp xã.',
          'Computed from existing data (population, POIs, companies, roads). No ward-level income or spending data.',
        )}
      </p>
    </>
  );
}
