import { useEffect, useMemo, useState } from 'react';
import { Modal } from 'antd';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, ReferenceArea, ReferenceDot,
  ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis,
} from 'recharts';
import { useMapData } from '../../map/useMapData';
import { fmtNumber } from '../../utils/format';
import { useLang } from '../../i18n/useLang';
import { KIEU } from '../ThiTruong/nhuCau';
import { layKieuKhuVuc } from '../ThiTruong/kieuKhuVuc';
import './BangBieuDo.css';
import {
  AXIS, AXIS_DARK, AXIS_LINE, GRID, LABEL, LABEL_STRONG, MUTED, PRIMARY, PRIMARY_LIGHT, REF_LINE, SERIES, cursorFill, legendProps,
} from '../../charts/chartTheme';

// Bảng biểu đồ phân tích MPI (kiểu dashboard): mỗi biểu đồ kèm một câu đọc nhanh.
// Dữ liệu: kết quả POST /api/mpi (điểm, thành phần, số liệu gốc), dân số/mật độ của lớp
// xã/phường và kiểu khu vực (phân khúc K-means).

const INDICATORS = ['dan_so', 'mat_do', 'so_diem_ban', 'khoang_cach_buu_cuc', 'so_doi_thu', 'suc_mua', 'so_diem_tham_quan'];
const VI = {
  dan_so: 'Dân số', mat_do: 'Mật độ dân số', so_diem_ban: 'Điểm bán lẻ',
  khoang_cach_buu_cuc: 'Gần bưu cục', so_doi_thu: 'Ít đối thủ',
  suc_mua: 'Sức mua ước lượng', so_diem_tham_quan: 'Điểm tham quan',
};
const EN = {
  dan_so: 'Population', mat_do: 'Density', so_diem_ban: 'Retail points',
  khoang_cach_buu_cuc: 'Near post office', so_doi_thu: 'Few competitors',
  suc_mua: 'Spending power', so_diem_tham_quan: 'Attractions',
};
// Màu từng tiêu chí: theo thứ tự cố định của bảng màu biểu đồ chung (charts/chartTheme.js),
// mỗi tiêu chí luôn giữ một màu dù trọng số bằng 0 hay không.
const TOP = 10;

const median = (vals) => {
  const s = vals.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (!s.length) return null;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

function Panel({ title, insight, children, wide }) {
  return (
    <section className={`bbd-panel${wide ? ' is-wide' : ''}`}>
      <h4>{title}</h4>
      {insight && <p className="bbd-insight">{insight}</p>}
      <div className="bbd-chart">{children}</div>
    </section>
  );
}

function Kpi({ value, label }) {
  return <div className="bbd-kpi"><b className="ml-num">{value}</b><span>{label}</span></div>;
}

export default function BangBieuDo({ open, onClose, data, tenNganh }) {
  const { lang, tr } = useLang();
  const { wardFc } = useMapData();
  const [kieuMap, setKieuMap] = useState(null);
  const ten = (k) => (lang === 'en' ? EN[k] : VI[k]);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    layKieuKhuVuc().then((m) => { if (active) setKieuMap(m); }, () => {});
    return () => { active = false; };
  }, [open]);

  const d = useMemo(() => {
    const props = new Map((wardFc?.features ?? []).map((f) => [f.properties.ma_xa, f.properties]));
    const w = data.trong_so_da_chuan_hoa;
    const keys = INDICATORS.filter((k) => w[k] > 0);
    const rows = data.xep_hang
      .filter((r) => r.mpi != null)
      .map((r) => ({
        ...r,
        dan_so: props.get(r.ma)?.dan_so ?? r.gia_tri?.dan_so ?? null,
        mat_do: props.get(r.ma)?.mat_do ?? r.gia_tri?.mat_do ?? null,
      }))
      .sort((a, b) => a.hang - b.hang);
    const n = rows.length;
    const top = rows.slice(0, TOP);

    // Phân bố điểm: 10 nhóm 0–10 … 90–100
    const bins = Array.from({ length: 10 }, (_, i) => ({ name: `${i * 10}–${i * 10 + 10}`, lo: i * 10, n: 0 }));
    rows.forEach((r) => { bins[Math.min(9, Math.floor(r.mpi / 10))].n += 1; });
    const cao = rows.filter((r) => r.mpi >= 60).length;
    const binMax = bins.reduce((a, b) => (b.n > a.n ? b : a), bins[0]);

    // Top 10 tách điểm theo tiêu chí
    const stack = top.map((r) => ({
      name: r.ten,
      mpi: r.mpi,
      ...Object.fromEntries(keys.map((k) => [k, r.thanh_phan?.[k] == null ? 0 : w[k] * r.thanh_phan[k] * 100])),
    })).reverse();
    const tongTieuChi = Object.fromEntries(keys.map((k) => [k, top.reduce((s, r) => s + (r.thanh_phan?.[k] ?? 0) * w[k], 0)]));
    const manhNhat = keys.length ? keys.reduce((a, b) => (tongTieuChi[b] > tongTieuChi[a] ? b : a)) : null;

    // Top 10 chưa ghi nhận đối thủ nào: phần "ít đối thủ" có thể do OSM thiếu dữ liệu
    const chuaCoDoiThu = keys.includes('so_doi_thu') ? top.filter((r) => r.gia_tri?.so_doi_thu === 0).length : 0;

    // Mật độ dân và độ phủ cửa hàng (điểm bán lẻ / 10.000 dân): đông dân mà ít cửa hàng = chưa được phục vụ đủ
    const pts = rows
      .filter((r) => r.mat_do > 0 && r.dan_so > 0 && r.gia_tri?.so_diem_ban != null)
      .map((r) => ({
        ten: r.ten, hang: r.hang, x: r.mat_do, y: (r.gia_tri.so_diem_ban / r.dan_so) * 10_000, z: r.dan_so,
        doiThu: r.gia_tri?.so_doi_thu ?? null, top: r.hang <= TOP,
      }));
    const mx = median(pts.map((p) => p.x));
    // Nông thôn phần lớn chưa có cửa hàng trên OSM (trung vị = 0) nên so độ phủ trong nhóm đông dân với nhau
    const my = median(pts.filter((p) => p.x > mx).map((p) => p.y));
    const coHoi = pts.filter((p) => p.x > mx && p.y < my).sort((a, b) => a.hang - b.hang);

    // Dân số tích lũy theo thứ tự MPI
    const tongDan = rows.reduce((s, r) => s + (r.dan_so ?? 0), 0);
    const tichLuy = [];
    for (let i = 0, cong = 0; i < n; i += 1) {
      cong += rows[i].dan_so ?? 0;
      tichLuy.push({ k: i + 1, pct: tongDan ? (cong / tongDan) * 100 : 0, ten: rows[i].ten });
    }
    const pctTop = tichLuy[Math.min(TOP, n) - 1]?.pct ?? 0;
    const can50 = tichLuy.find((p) => p.pct >= 50)?.k ?? n;

    return {
      keys, rows, n, top, bins, cao, binMax, stack, manhNhat, chuaCoDoiThu, pts, mx, my, coHoi, tichLuy, pctTop, can50,
      mpiGiua: median(rows.map((r) => r.mpi)),
    };
  }, [data, wardFc]);

  // Kiểu khu vực: top 10 so với toàn bộ (cùng thang 100%)
  const kieuRows = useMemo(() => {
    if (!kieuMap) return null;
    const dem = (list) => {
      const c = Object.fromEntries(Object.keys(KIEU).map((k) => [k, 0]));
      list.forEach((r) => { const k = kieuMap.get(r.ma); if (k in c) c[k] += 1; });
      return c;
    };
    return [
      { name: tr(`Top ${TOP}`, `Top ${TOP}`), ...dem(d.top) },
      { name: tr(`Tất cả ${d.n}`, `All ${d.n}`), ...dem(d.rows) },
    ];
  }, [kieuMap, d, tr]);
  const kieuChinh = kieuRows ? Object.keys(KIEU).reduce((a, b) => (kieuRows[0][b] > kieuRows[0][a] ? b : a)) : null;
  const tenKieu = (k) => (lang === 'en' ? KIEU[k].en : KIEU[k].vi);

  const tip = {
    contentStyle: { borderRadius: 8, border: '1px solid #e3e8ef', boxShadow: '0 4px 16px rgba(15,27,45,.10)', fontSize: 12, padding: '8px 10px' },
    labelStyle: { fontWeight: 600, color: '#0f1b2d', marginBottom: 2 },
    itemStyle: { padding: 0 },
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width="min(1200px, 96vw)"
      centered
      destroyOnHidden
      className="bbd-modal"
      title={tr(`Bảng phân tích: ${tenNganh}`, `Analysis dashboard: ${tenNganh}`)}
      styles={{ body: { maxHeight: '82vh', overflow: 'auto' } }}
    >
      <div className="bbd-kpis">
        <Kpi value={d.n} label={tr('khu vực được chấm điểm', 'areas scored')} />
        <Kpi value={fmtNumber(d.mpiGiua, 1)} label={tr('điểm MPI trung vị', 'median MPI')} />
        <Kpi value={d.cao} label={tr('khu vực từ 60 điểm trở lên', 'areas scoring 60+')} />
        <Kpi value={`${fmtNumber(d.pctTop, 0)}%`} label={tr(`dân số nằm ở top ${TOP}`, `of residents live in the top ${TOP}`)} />
      </div>

      <div className="bbd-grid">
        <Panel
          title={tr('Phân bố điểm MPI', 'MPI score distribution')}
          insight={tr(
            `${d.cao}/${d.n} khu vực đạt từ 60 điểm; nhiều khu vực nhất nằm trong khoảng ${d.binMax.name} điểm (${d.binMax.n} khu vực).`,
            `${d.cao}/${d.n} areas score 60+; the most common band is ${d.binMax.name} (${d.binMax.n} areas).`,
          )}
        >
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={d.bins} margin={{ top: 16, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={GRID} />
              <XAxis dataKey="name" tick={AXIS} tickLine={false} axisLine={{ stroke: AXIS_LINE }} interval={0} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip {...tip} cursor={cursorFill} formatter={(v) => [v, tr('khu vực', 'areas')]} labelFormatter={(l) => tr(`MPI ${l}`, `MPI ${l}`)} />
              <Bar dataKey="n" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false}>
                {d.bins.map((b) => <Cell key={b.name} fill={b.lo >= 60 ? PRIMARY : PRIMARY_LIGHT} />)}
                <LabelList dataKey="n" position="top" style={LABEL} formatter={(v) => (v ? v : '')} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <p className="ml-note">{tr('Cột đậm: từ 60 điểm (tiềm năng cao).', 'Dark bars: 60+ (high potential).')}</p>
        </Panel>

        <Panel
          title={tr(`Top ${TOP}: điểm MPI đến từ đâu`, `Top ${TOP}: where the score comes from`)}
          insight={d.manhNhat && tr(
            `Ở nhóm dẫn đầu, tiêu chí đóng góp nhiều điểm nhất là "${ten(d.manhNhat).toLowerCase()}".`,
            `Among the leaders, "${ten(d.manhNhat).toLowerCase()}" contributes the most points.`,
          )}
        >
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={d.stack} layout="vertical" margin={{ top: 4, right: 40, left: 0, bottom: 0 }} barCategoryGap={5}>
              <XAxis type="number" domain={[0, 100]} tick={AXIS} tickLine={false} axisLine={{ stroke: AXIS_LINE }} />
              <YAxis type="category" dataKey="name" width={104} tick={AXIS_DARK} tickLine={false} axisLine={false} interval={0} />
              <Tooltip {...tip} cursor={cursorFill} formatter={(v, k) => [`${fmtNumber(v, 1)} ${tr('điểm', 'pts')}`, ten(k)]} />
              <Legend {...legendProps} formatter={(k) => ten(k)} />
              {d.keys.map((k, i) => (
                <Bar key={k} dataKey={k} stackId="mpi" fill={SERIES[INDICATORS.indexOf(k)]} stroke="#fff" strokeWidth={2} isAnimationActive={false} maxBarSize={18}>
                  {i === d.keys.length - 1 && (
                    <LabelList dataKey="mpi" position="right" formatter={(v) => fmtNumber(v, 1)} style={LABEL_STRONG} />
                  )}
                </Bar>
              ))}
            </BarChart>
          </ResponsiveContainer>
          {d.chuaCoDoiThu > 0 && (
            <p className="ml-note">
              {tr(
                `${d.chuaCoDoiThu}/${d.top.length} khu vực này chưa ghi nhận đối thủ trên bản đồ (có thể thiếu dữ liệu), nên phần "ít đối thủ" cần khảo sát lại.`,
                `${d.chuaCoDoiThu}/${d.top.length} of these areas have no competitors recorded on the map (data may be missing), so check the "few competitors" part on site.`,
              )}
            </p>
          )}
        </Panel>

        <Panel
          title={tr('Mật độ dân và độ phủ cửa hàng', 'Density vs shop coverage')}
          insight={d.pts.length > 0 && tr(
            `${d.coHoi.length} khu vực đông dân hơn mức giữa nhưng có ít cửa hàng trên mỗi 10.000 dân hơn phần lớn khu vực đông dân khác (vùng tô xanh)${d.coHoi.length ? `; hạng MPI cao nhất: ${d.coHoi.slice(0, 3).map((p) => p.ten).join(', ')}` : ''}.`,
            `${d.coHoi.length} areas are denser than the median yet have fewer shops per 10k residents than most other dense areas (green zone)${d.coHoi.length ? `; best MPI rank: ${d.coHoi.slice(0, 3).map((p) => p.ten).join(', ')}` : ''}.`,
          )}
        >
          {d.pts.length > 0 && (
            <ResponsiveContainer width="100%" height={280}>
              <ScatterChart margin={{ top: 10, right: 16, left: -4, bottom: 18 }}>
                <CartesianGrid stroke={GRID} />
                <XAxis
                  type="number" dataKey="x" scale="log" domain={['auto', 'auto']} tick={AXIS} tickLine={false}
                  tickFormatter={(v) => fmtNumber(v, 0)} axisLine={{ stroke: AXIS_LINE }}
                  label={{ value: tr('Mật độ dân (người/km², thang log)', 'Density (people/km², log scale)'), position: 'insideBottom', offset: -10, style: AXIS }}
                />
                <YAxis
                  type="number" dataKey="y" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(v) => fmtNumber(v, 1)}
                  label={{ value: tr('Điểm bán lẻ / 10.000 dân', 'Retail points / 10k'), angle: -90, position: 'insideLeft', offset: 14, style: AXIS }}
                />
                <ZAxis type="number" dataKey="z" range={[24, 320]} />
                {d.mx != null && d.my != null && (
                  <ReferenceArea x1={d.mx} y1={0} y2={d.my} fill="#2f9e44" fillOpacity={0.08} ifOverflow="extendDomain" />
                )}
                {d.mx != null && <ReferenceLine x={d.mx} {...REF_LINE} />}
                {d.my != null && <ReferenceLine y={d.my} {...REF_LINE} />}
                <Tooltip
                  {...tip}
                  cursor={{ strokeDasharray: '3 3' }}
                  content={({ active, payload }) => {
                    const p = active && payload?.[0]?.payload;
                    if (!p) return null;
                    return (
                      <div className="bbd-tip">
                        <b>{p.ten}</b> · {tr('hạng', 'rank')} {p.hang}
                        <div>{tr('Mật độ', 'Density')}: {fmtNumber(p.x, 0)}</div>
                        <div>{tr('Điểm bán lẻ/10.000 dân', 'Retail points/10k')}: {fmtNumber(p.y, 1)}</div>
                        {p.doiThu != null && <div>{tr('Cửa hàng cùng ngành (OSM)', 'Same-industry shops (OSM)')}: {fmtNumber(p.doiThu, 0)}</div>}
                        <div>{tr('Dân số', 'Population')}: {fmtNumber(p.z, 0)}</div>
                      </div>
                    );
                  }}
                />
                <Scatter name={tr('Còn lại', 'Others')} data={d.pts.filter((p) => !p.top)} fill={MUTED} fillOpacity={0.75} stroke="#fff" isAnimationActive={false} />
                <Scatter name={tr(`Top ${TOP} MPI`, `Top ${TOP} MPI`)} data={d.pts.filter((p) => p.top)} fill={PRIMARY} stroke="#fff" isAnimationActive={false} />
                <Legend {...legendProps} iconType="circle" verticalAlign="top" height={24} />
              </ScatterChart>
            </ResponsiveContainer>
          )}
          <p className="ml-note">{tr('Mỗi chấm là một xã/phường, chấm càng to dân càng đông. Đường dọc: mật độ trung vị; đường ngang: độ phủ trung vị của nhóm đông dân. Vùng xanh: đông dân nhưng ít cửa hàng, nên xem xét.', 'Each dot is a commune/ward; bigger dots mean more residents. Vertical line: median density; horizontal line: median coverage among dense areas. Green zone: dense but under-served.')}</p>
        </Panel>

        <Panel
          title={tr('Độ tập trung dân số theo thứ hạng MPI', 'Population concentration by MPI rank')}
          insight={tr(
            `${TOP} khu vực đứng đầu chiếm ${fmtNumber(d.pctTop, 0)}% dân số; cần ${d.can50} khu vực đầu bảng để phủ một nửa dân số.`,
            `The top ${TOP} hold ${fmtNumber(d.pctTop, 0)}% of residents; the first ${d.can50} areas cover half the population.`,
          )}
        >
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={d.tichLuy} margin={{ top: 12, right: 16, left: -12, bottom: 16 }}>
              <CartesianGrid vertical={false} stroke={GRID} />
              <XAxis
                type="number" dataKey="k" domain={[1, d.n]} tick={AXIS} tickLine={false} axisLine={{ stroke: AXIS_LINE }}
                label={{ value: tr('Số khu vực, xếp theo MPI từ cao xuống', 'Number of areas, by MPI rank'), position: 'insideBottom', offset: -8, style: AXIS }}
              />
              <YAxis domain={[0, 100]} tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
              <Tooltip {...tip} formatter={(v) => [`${fmtNumber(v, 1)}%`, tr('Dân số tích lũy', 'Cumulative population')]} labelFormatter={(k) => tr(`${k} khu vực đầu`, `First ${k} areas`)} />
              <ReferenceLine y={50} {...REF_LINE} />
              <Area type="monotone" dataKey="pct" stroke={PRIMARY} strokeWidth={2} fill={PRIMARY} fillOpacity={0.1} dot={false} activeDot={{ r: 4, stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false} />
              <ReferenceDot x={Math.min(TOP, d.n)} y={d.pctTop} r={5} fill={PRIMARY} stroke="#fff" strokeWidth={2}
                label={{ value: `${fmtNumber(d.pctTop, 0)}%`, position: 'top', style: LABEL_STRONG }} />
            </AreaChart>
          </ResponsiveContainer>
        </Panel>

        <Panel
          wide
          title={tr('Khu vực dẫn đầu thuộc kiểu nào', 'What kind of areas lead')}
          insight={kieuRows && kieuChinh && tr(
            `${kieuRows[0][kieuChinh]}/${Math.min(TOP, d.n)} khu vực dẫn đầu thuộc kiểu "${tenKieu(kieuChinh)}", trong khi kiểu này chỉ chiếm ${kieuRows[1][kieuChinh]}/${d.n} khu vực.`,
            `${kieuRows[0][kieuChinh]}/${Math.min(TOP, d.n)} leading areas are "${tenKieu(kieuChinh)}", a type that makes up only ${kieuRows[1][kieuChinh]}/${d.n} of all areas.`,
          )}
        >
          {kieuRows ? (
            <ResponsiveContainer width="100%" height={150}>
              <BarChart data={kieuRows} layout="vertical" stackOffset="expand" margin={{ top: 4, right: 16, left: 0, bottom: 0 }} barCategoryGap={10}>
                <XAxis type="number" tick={AXIS} tickFormatter={(v) => `${Math.round(v * 100)}%`} tickLine={false} axisLine={{ stroke: AXIS_LINE }} />
                <YAxis type="category" dataKey="name" width={80} tick={AXIS_DARK} tickLine={false} axisLine={false} />
                <Tooltip {...tip} cursor={cursorFill} formatter={(v, k) => [`${v} ${tr('khu vực', 'areas')}`, tenKieu(k)]} />
                <Legend {...legendProps} formatter={(k) => tenKieu(k)} />
                {Object.keys(KIEU).map((k) => (
                  <Bar key={k} dataKey={k} stackId="k" fill={KIEU[k].color} stroke="#fff" strokeWidth={2} isAnimationActive={false} maxBarSize={30} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          ) : <p className="ml-note">{tr('Đang tải kiểu khu vực…', 'Loading area types…')}</p>}
          <p className="ml-note">{tr('Hai thanh cùng thang 100% để so tỉ lệ: nhóm dẫn đầu khác toàn thành phố thế nào.', 'Both bars use a 100% scale to compare shares: how the leaders differ from the whole city.')}</p>
        </Panel>
      </div>
      <p className="ml-note" style={{ marginTop: 12 }}>
        {tr(
          `Ngành ${tenNganh}, trọng số đang chọn ở màn Phân tích. Số liệu: dân số theo cổng sắp xếp ĐVHC (Bộ NN&MT), POI OpenStreetMap; MPI chọn nơi khảo sát, không dự báo doanh thu.`,
          `${tenNganh} with the weights set on the Analysis screen. Data: population from the ministry's administrative reorganisation portal, OpenStreetMap POIs; MPI picks where to survey, it does not forecast revenue.`,
        )}
      </p>
    </Modal>
  );
}
