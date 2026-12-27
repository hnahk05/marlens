import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Empty, Select, Segmented, Spin, Table, Tag } from 'antd';
import { CarOutlined, CheckCircleFilled } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import {
  Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { ChartTip } from '../../charts/ChartTip';
import {
  BAR_V, cursorFill, gridProps, LABEL_STRONG, SERIES, xAxisProps, yAxisProps,
} from '../../charts/chartTheme';
import { api } from '../../api/client';
import { fitToBbox } from '../../map/layers';
import { useMap } from '../../map/useMap';
import { CITY } from '../../map/useMapData';
import { bboxOf } from '../../utils/geo';
import { ketLuanSoSanh } from '../../utils/nhanXet';
import { fmtNumber, noData } from '../../utils/format';
import { useLang } from '../../i18n/useLang';
import { term } from '../../i18n/terms';
import { clearRoutes, showRoutes } from './routeLayer';
import { bboxCenter, routeToNearestPost } from './routing';

// Ba khu vực so sánh: ba màu đầu của bảng màu biểu đồ (phân biệt được cả trên bản đồ)
const COLORS = SERIES.slice(0, 3);
const METRICS = [
  { k: 'mpi', t: 'MPI', en: 'MPI' },
  { k: 'dan_so', t: 'Dân số', en: 'Population' },
  { k: 'mat_do', t: 'Mật độ', en: 'Density' },
  { k: 'dien_tich_km2', t: 'Diện tích', en: 'Area' },
  { k: 'so_diem_ban', t: 'Điểm bán', en: 'Retail pts' },
  { k: 'so_doi_thu', t: 'Đối thủ', en: 'Competitors' },
  { k: 'khoang_cach_buu_cuc', t: 'Cách bưu cục', en: 'To post office' },
  { k: 'suc_mua', t: 'Sức mua (ước lượng)', en: 'Spending power (est.)' },
  { k: 'so_diem_tham_quan', t: 'Điểm tham quan', en: 'Attractions' },
];
const ALWAYS = ['dan_so', 'mat_do'];
// Theo ngôn ngữ đang chọn (fmtNumber đọc VI/EN)
const fmt = (v) => (v == null ? noData() : fmtNumber(v, 1));
const pick = (it, k) => it[k] ?? it.chi_tieu?.find((c) => c.ma_chi_tieu === k)?.gia_tri ?? null;

// Chấp nhận cả dạng phẳng lẫn dạng { chi_tieu: [...] } của /api/statistics
function normalize(it) {
  const o = {
    ma: it.ma ?? it.ma_xa ?? it.ma_tinh,
    ten: it.ten,
    bbox: it.bbox ?? null,
    tam: it.tam ?? null,
    buuCuc: it.buu_cuc_gan_nhat ?? null,
    moPhong: !!it.chi_tieu?.some((c) => c.loai_du_lieu === 'mo_phong'),
    hang: it.hang ?? null,
    tongSoXa: it.tong_so_xa ?? null,
    thanhPhan: it.thanh_phan ?? null,
  };
  METRICS.forEach((m) => { o[m.k] = pick(it, m.k); });
  return o;
}

let wardCache; // ranh giới xã/phường Đà Nẵng, chỉ dùng khi chọn khu vực mà chưa biết khung bao
async function wardBbox(ma) {
  try {
    wardCache ??= await api.geoWards(CITY);
  } catch {
    return null;
  }
  const f = wardCache.features.find((x) => x.properties.ma_xa === ma);
  return f ? bboxOf(f.geometry) : null;
}

const unionBbox = (boxes) => [
  Math.min(...boxes.map((b) => b[0])), Math.min(...boxes.map((b) => b[1])),
  Math.max(...boxes.map((b) => b[2])), Math.max(...boxes.map((b) => b[3])),
];

// Ngành để kèm MPI/đối thủ: ?nganh= trên URL, không có thì lấy ngành vừa tính ở màn hình Phân tích.
function initialNganh() {
  const q = new URLSearchParams(window.location.search).get('nganh');
  if (q) return q;
  try {
    return sessionStorage.getItem('marlens:nganh') || null;
  } catch {
    return null;
  }
}

// Dùng riêng (route cũ) hoặc nhúng trong màn hình Phân tích & So sánh:
// - nganh: ngành đã tính ở phần Phân tích (null = chưa tính, không kèm MPI)
// - initialCodes: khu vực chọn sẵn (đổi bằng cách đổi key để dựng lại)
// - xepHang: bảng xếp hạng vừa tính; có thì MPI/hạng lấy từ đây để khớp đúng
//   trọng số người dùng đang dùng ở phần trên, thay vì trọng số mặc định của /api/compare.
export default function SoSanh({ embedded = false, nganh: nganhProp, initialCodes, xepHang } = {}) {
  const { map } = useMap();
  const { lang, tr, tx } = useLang();
  const [nganhState] = useState(initialNganh);
  const nganh = embedded ? (nganhProp ?? null) : nganhState;
  const [tenNganh, setTenNganh] = useState('');
  // /so-sanh?ma=00004,00005 để màn hình khác chuyển sang kèm sẵn khu vực
  const [sel, setSel] = useState(() => (initialCodes ?? (new URLSearchParams(window.location.search).get('ma') || '').split(',')).filter(Boolean).slice(0, 3));
  const [opts, setOpts] = useState([]);
  const [data, setData] = useState({ codes: '', rows: [], error: '' });
  const [routes, setRoutes] = useState({});
  const [metric, setMetric] = useState(nganh ? 'mpi' : 'dan_so'); // có ngành thì xem MPI trước
  const known = useRef({});
  const timer = useRef(null);
  const codes = sel.join(',');

  useEffect(() => {
    if (!nganh) return undefined;
    let dead = false;
    api.nganh().then((ds) => { if (!dead) setTenNganh(ds.find((n) => n.ma_nganh === nganh)?.ten ?? nganh); }).catch(() => {});
    return () => { dead = true; };
  }, [nganh]);
  const rows = useMemo(() => {
    const list = data.codes === codes ? data.rows : [];
    if (!xepHang) return list;
    const tong = xepHang.length;
    return list.map((r) => {
      const x = xepHang.find((h) => h.ma === r.ma);
      return x ? { ...r, mpi: x.mpi, hang: x.hang, tongSoXa: tong, thanhPhan: x.thanh_phan } : r;
    });
  }, [data, codes, xepHang]);

  const onSearch = (q) => {
    clearTimeout(timer.current);
    if (q.trim().length < 2) return;
    timer.current = setTimeout(async () => {
      try {
        const list = await api.search(q.trim(), 10);
        setOpts(list.map((x) => ({ value: x.ma, label: x.ten + (x.ten_tinh ? ` – ${x.ten_tinh}` : ''), item: x })));
      } catch (e) {
        console.warn(e.message);
      }
    }, 300);
  };

  const onChange = (vals) => {
    const list = vals.slice(0, 3);
    list.forEach((v) => {
      const o = opts.find((p) => p.value === v.value);
      if (o) known.current[v.value] = { ten: o.item.ten, bbox: o.item.bbox ?? null };
    });
    setSel(list.map((v) => v.value));
  };

  // 1) tải số liệu so sánh
  useEffect(() => {
    if (!codes) return undefined;
    let dead = false;
    (async () => {
      try {
        const r = await api.compare(codes.split(','), nganh);
        const list = (Array.isArray(r) ? r : r.khu_vuc ?? r.ket_qua ?? Object.values(r)).filter((x) => x && typeof x === 'object').map(normalize);
        const out = [];
        for (const ma of codes.split(',')) {
          const f = list.find((x) => x.ma === ma);
          if (f) {
            const k = known.current[ma];
            out.push({ ...f, ten: f.ten ?? k?.ten ?? ma, bbox: f.bbox ?? k?.bbox ?? await wardBbox(ma) });
          }
        }
        if (!dead) setData({ codes, rows: out, error: out.length ? '' : ['Không có số liệu cho khu vực đã chọn.', 'No data for the selected areas.'] });
      } catch (e) {
        if (!dead) setData({ codes, rows: [], error: [`Không tải được số liệu so sánh. ${e.message}`, `Could not load comparison data. ${e.message}`] });
      }
    })();
    return () => { dead = true; };
  }, [codes, nganh]);

  // 2) bay tới các khu vực và tính đường tới bưu cục gần nhất
  useEffect(() => {
    if (!map || !rows.length) return undefined;
    const boxes = rows.map((r) => r.bbox).filter(Boolean);
    if (boxes.length) fitToBbox(map, unionBbox(boxes), { maxZoom: 14 });
    let dead = false;
    rows.forEach(async (r) => {
      const set = (v) => { if (!dead) setRoutes((p) => ({ ...p, [r.ma]: v })); };
      const center = r.tam ?? (r.bbox && bboxCenter(r.bbox));
      if (!center) { set({ error: ['Thiếu tọa độ khu vực', 'Area coordinates missing'] }); return; }
      try {
        set(await routeToNearestPost(r.ma, center, r.buuCuc));
      } catch (e) {
        set({ error: e.message });
      }
    });
    return () => { dead = true; };
  }, [map, rows]);

  // 3) vẽ tuyến đường lên bản đồ (vẽ lại khi đổi kiểu bản đồ)
  const fc = useMemo(() => {
    const features = [];
    rows.forEach((r, i) => {
      const x = routes[r.ma];
      if (!x?.line) return;
      const color = COLORS[i];
      features.push({ type: 'Feature', properties: { color }, geometry: { type: 'LineString', coordinates: x.line } });
      features.push({ type: 'Feature', properties: { color, ten: x.post.ten }, geometry: { type: 'Point', coordinates: x.post.coord } });
      features.push({ type: 'Feature', properties: { color }, geometry: { type: 'Point', coordinates: x.center } });
    });
    return { type: 'FeatureCollection', features };
  }, [rows, routes]);

  useEffect(() => {
    if (!map) return undefined;
    const draw = () => (fc.features.length ? showRoutes(map, fc) : clearRoutes(map));
    if (map.isStyleLoaded()) draw();
    else map.once('idle', draw);
    map.on('style.load', draw);
    return () => { map.off('idle', draw); map.off('style.load', draw); };
  }, [map, fc]);

  useEffect(() => () => { if (map) clearRoutes(map); }, [map]);

  const metrics = METRICS.filter((m) => ALWAYS.includes(m.k) || rows.some((r) => r[m.k] != null));
  const current = metrics.some((m) => m.k === metric) ? metric : metrics[0].k;
  const chart = rows.map((r, i) => ({ name: r.ten, value: r[current], color: COLORS[i] }));

  const columns = [
    { title: tr('Khu vực', 'Area'), dataIndex: 'ten', fixed: 'left', render: (t, r) => <b className="ml-cmp-name"><span className="ml-dot" style={{ background: COLORS[rows.indexOf(r)] }} />{t}</b> },
    ...metrics.map((m) => ({ title: tr(m.t, m.en), dataIndex: m.k, align: 'right', render: fmt })),
  ];

  const tenNganhHien = term(lang, 'nganh', nganh, tenNganh);
  const ketLuan = ketLuanSoSanh(rows, tenNganhHien, lang);

  // Thời gian tới bưu cục hiện riêng phía trên bảng: để làm cột cuối thì khung 360 px che mất (phải cuộn ngang).
  const routeInfo = (r) => {
    const x = routes[r.ma];
    if (!x) return <span className="ml-note">{tr('Đang tính đường đi...', 'Calculating route...')}</span>;
    if (x.error) return <span className="ml-text-danger">{tx(x.error)}</span>;
    return (
      <>
        <b>{Math.round(x.phut)} {tr('phút', 'min')}</b> · {fmt(x.km)} km {tr('bằng ô tô tới', 'by car to')} {x.post.ten}
        <small>{x.uoc ? tr(' (ước lượng, không gọi được WeRouting)', ' (estimate, WeRouting unavailable)') : ' · WeRouting'}</small>
      </>
    );
  };

  return (
    <div style={embedded ? {} : { padding: 12, height: '100%', overflowY: 'auto' }}>
      {embedded ? (
        rows.some((r) => r.moPhong) && <Tag color="orange" style={{ marginBottom: 8 }}>{tr('Có số liệu mô phỏng', 'Includes simulated data')}</Tag>
      ) : (
        <h3 style={{ marginTop: 0 }}>
          {tr('So sánh khu vực', 'Compare areas')} {tenNganh && <Tag color="blue">{tr('MPI theo ngành', 'MPI for')}: {tenNganhHien}</Tag>} {rows.some((r) => r.moPhong) && <Tag color="orange">{tr('Có số liệu mô phỏng', 'Includes simulated data')}</Tag>}
        </h3>
      )}
      <Select
        mode="multiple"
        labelInValue
        showSearch
        filterOption={false}
        style={{ width: '100%' }}
        placeholder={tr('Gõ tên xã/phường để thêm (tối đa 3)', 'Type a commune/ward name to add (max 3)')}
        value={sel.map((ma) => ({ value: ma, label: rows.find((r) => r.ma === ma)?.ten ?? opts.find((o) => o.value === ma)?.item.ten ?? xepHang?.find((x) => x.ma === ma)?.ten ?? ma }))}
        options={opts}
        onSearch={onSearch}
        onChange={onChange}
        notFoundContent={tr('Gõ ít nhất 2 ký tự', 'Type at least 2 characters')}
      />
      {data.error && data.codes === codes && <Alert style={{ marginTop: 8 }} type="warning" showIcon title={tx(data.error)} />}
      {!rows.length && codes && data.codes !== codes ? (
        <div style={{ textAlign: 'center', padding: 24 }}><Spin description={tr('Đang tải số liệu so sánh...', 'Loading comparison data...')}><div style={{ height: 40 }} /></Spin></div>
      ) : !rows.length ? (
        <Empty style={{ marginTop: 24 }} description={embedded
          ? tr('Bấm "So sánh 3 khu vực này" ở phần Kết luận, hoặc gõ tên 2–3 xã/phường', 'Press "Compare these 3 areas" in the Conclusion, or type 2–3 commune/ward names')
          : tr('Chọn 2–3 khu vực để so sánh', 'Choose 2–3 areas to compare')} />
      ) : (
        <>
          {ketLuan ? (
            <div role="region" aria-label={tr('Khuyến nghị', 'Recommendation')} className="ml-reco">
              <div className="ml-reco-label"><CheckCircleFilled /> {tr('Khuyến nghị', 'Recommendation')}</div>
              <div className="ml-reco-title">{ketLuan.tieuDe}</div>
              <div>{ketLuan.chiTiet}</div>
              {ketLuan.luuY && <div className="ml-reco-warn">{ketLuan.luuY}</div>}
              <div className="ml-note" style={{ marginTop: 6 }}>{tr('MPI dùng để chọn khu vực ưu tiên khảo sát, không dự báo doanh thu.', 'MPI helps pick areas to survey first; it does not forecast revenue.')}</div>
            </div>
          ) : !nganh && (
            <Alert
              style={{ marginTop: 12 }} type="info" showIcon
              title={embedded
                ? tr('Chọn ngành và bấm Tính ở phần trên để có MPI và khuyến nghị cho các khu vực này.', 'Pick an industry and press Calculate above to get MPI and a recommendation for these areas.')
                : <>{tr('Chưa chọn ngành nên chưa có khuyến nghị. Vào', 'No industry selected, so no recommendation yet. Go to')} <Link to="/phan-tich">{tr('Phân tích', 'Analysis')}</Link>{tr(', chọn ngành và bấm Tính, rồi quay lại đây.', ', pick an industry and press Calculate, then come back.')}</>}
            />
          )}
          <div className="ml-route">
            <div className="ml-route-head"><CarOutlined /> {tr('Thời gian tới bưu cục gần nhất', 'Time to the nearest post office')}</div>
            {rows.map((r, i) => (
              <div key={r.ma} className="ml-route-row">
                <span className="ml-dot" style={{ background: COLORS[i] }} />
                <span><b>{r.ten}:</b> {routeInfo(r)}</span>
              </div>
            ))}
          </div>
          <Table
            style={{ marginTop: 12 }} size="small" rowKey="ma" pagination={false}
            dataSource={rows} columns={columns} scroll={{ x: 'max-content' }}
            onRow={(r) => ({ onClick: () => map && r.bbox && fitToBbox(map, r.bbox, { maxZoom: 14 }), style: { cursor: 'pointer' } })}
          />
          <div className="ml-cmp-chart">
            <div className="ml-cmp-metrics"><Segmented size="small" options={metrics.map((m) => ({ label: tr(m.t, m.en), value: m.k }))} value={current} onChange={setMetric} /></div>
            <div style={{ height: 220 }}>
              <ResponsiveContainer>
                <BarChart data={chart} margin={{ top: 22, right: 8, left: -8, bottom: 0 }}>
                  <CartesianGrid {...gridProps} />
                  <XAxis dataKey="name" interval={0} {...xAxisProps} />
                  <YAxis {...yAxisProps} tickFormatter={(v) => fmtNumber(v, 0)} width={52} />
                  <Tooltip cursor={cursorFill} content={<ChartTip title={() => null} nameOf={(k, p) => p.payload.name} format={(v) => fmt(v)} />} />
                  <Bar dataKey="value" {...BAR_V} maxBarSize={44}>
                    {chart.map((d) => <Cell key={d.name} fill={d.color} />)}
                    <LabelList dataKey="value" position="top" formatter={(v) => fmt(v)} style={LABEL_STRONG} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
}