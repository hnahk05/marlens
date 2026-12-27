import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Card, Checkbox, Segmented, Select, Spin, Table, Typography } from 'antd';
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../../api/client';
import { fitToBbox } from '../../map/layers';
import { COMPANY_GROUPS, DN_DANG_HOAT_DONG, NGUON_DN } from '../../map/overlays';
import { useMapData } from '../../map/useMapData';
import { clearHeat, showHeat } from '../../map/heat';
import PageHeader from '../../components/PageHeader';
import { ChartTip } from '../../charts/ChartTip';
import {
  AXIS_DARK, BAR_H, cursorFill, LABEL, OTHER,
} from '../../charts/chartTheme';
import { useLang } from '../../i18n/useLang';
import { bboxOf } from '../../utils/geo';
import { fmtNumber } from '../../utils/format';
import { clearClusters, DN_HEAT, showClusters } from './dnLayer';

const { Text } = Typography;
const ALL = COMPANY_GROUPS.map((g) => g.code);
const GROUP = Object.fromEntries(COMPANY_GROUPS.map((g) => [g.code, g]));
const BAN_KINH = [150, 200, 300, 500];
const TOI_THIEU = [0, 4, 8, 15, 30]; // 0: tự chọn
const TOP_CUM = 8;

// Lớp công ty (~1 MB) chỉ tải một lần cho cả phiên
let companyCache = null;
const loadCompanies = () => {
  if (!companyCache) companyCache = api.companies().catch((e) => { companyCache = null; throw e; });
  return companyCache;
};

// Màn Doanh nghiệp: lọc công ty theo nhóm ngành, xem cụm tập trung (DBSCAN), bản đồ nhiệt
// hoặc từng công ty, và xã/phường có nhiều công ty nhất (GET /api/doanh-nghiep).
export default function DoanhNghiep() {
  const { map, layers, setLayer, companyGroups, setCompanyGroups, holdFill } = useMapData();
  const { lang, tr, tx } = useLang();
  const en = lang === 'en';
  const [groups, setGroups] = useState(ALL);
  const [mode, setMode] = useState('cum'); // cum | nhiet | diem
  const [banKinh, setBanKinh] = useState(200);
  const [toiThieu, setToiThieu] = useState(0);
  const [state, setState] = useState({ key: null, data: null, error: '' });
  const [focus, setFocus] = useState(null);
  const [companies, setCompanies] = useState(null);
  const seq = useRef(0);
  const groupName = (code) => (en ? GROUP[code]?.en : GROUP[code]?.label) ?? code;

  const key = groups.length ? `${groups.join(',')}|${banKinh}|${toiThieu}` : null;
  const data = state.key === key ? state.data : null;
  const error = state.key === key ? state.error : '';
  const loading = !!key && state.key !== key;

  useEffect(() => {
    if (!groups.length) return;
    const mine = ++seq.current;
    const k = `${groups.join(',')}|${banKinh}|${toiThieu}`;
    api.doanhNghiep({ nhom: groups, banKinh, toiThieu: toiThieu || null })
      .then((d) => { if (mine === seq.current) setState({ key: k, data: d, error: '' }); })
      .catch((e) => {
        if (mine === seq.current) {
          setState({ key: k, data: null, error: e.detail ? [e.detail, e.detail] : [`Không tải được dữ liệu công ty (${e.message})`, `Could not load company data (${e.message})`] });
        }
      });
  }, [groups, banKinh, toiThieu]);

  // Chế độ "Từng công ty" dùng lớp công ty chung của bản đồ; trả lại trạng thái cũ khi rời màn hình
  const saved = useRef(null);
  useEffect(() => {
    if (!saved.current) saved.current = { on: layers.companies, groups: companyGroups };
  }, [layers.companies, companyGroups]);
  useEffect(() => {
    setLayer('companies', mode === 'diem');
    if (mode === 'diem') setCompanyGroups(groups);
  }, [mode, groups, setLayer, setCompanyGroups]);
  useEffect(() => () => {
    if (saved.current) {
      setLayer('companies', saved.current.on);
      setCompanyGroups(saved.current.groups);
    }
  }, [setLayer, setCompanyGroups]);

  useEffect(() => {
    if (mode !== 'nhiet' || companies) return undefined;
    let active = true;
    loadCompanies().then((fc) => { if (active) setCompanies(fc); }).catch(() => {});
    return () => { active = false; };
  }, [mode, companies]);

  // Vẽ cụm hoặc bản đồ nhiệt; dựng lại khi đổi kiểu bản đồ
  useEffect(() => {
    if (!map) return undefined;
    const draw = () => {
      if (mode === 'cum' && data) showClusters(map, data.cum, focus);
      else clearClusters(map);
      if (mode === 'nhiet' && companies) {
        showHeat(map, DN_HEAT, companies, { filter: ['match', ['get', 'nhom'], groups.length ? groups : ['__none__'], true, false] });
      } else clearHeat(map, DN_HEAT);
    };
    if (map.isStyleLoaded()) draw();
    else map.once('idle', draw);
    map.on('style.load', draw);
    return () => { map.off('idle', draw); map.off('style.load', draw); };
  }, [map, mode, data, focus, companies, groups]);

  useEffect(() => {
    holdFill(true);
    return () => {
      holdFill(false);
      if (map) { clearClusters(map); clearHeat(map, DN_HEAT); }
    };
  }, [map, holdFill]);

  const cum = useMemo(() => data?.cum.features ?? [], [data]);
  const chart = useMemo(() => (data
    ? Object.entries(data.theo_nhom).map(([code, n]) => ({ code, name: groupName(code), n, color: GROUP[code]?.color ?? OTHER })).sort((a, b) => b.n - a.n)
    : []), [data, en]); // eslint-disable-line react-hooks/exhaustive-deps

  function focusCluster(f) {
    setFocus(f.properties.hang);
    const bb = bboxOf(f.geometry);
    if (map && bb) fitToBbox(map, bb, { maxZoom: 15 });
  }

  const columns = [
    { title: tr('Xã/phường', 'Commune/ward'), dataIndex: 'ten' },
    { title: tr('Công ty', 'Companies'), dataIndex: 'so_cong_ty', align: 'right', width: 80, render: (v) => fmtNumber(v) },
    { title: tr('Trên 10 nghìn dân', 'Per 10k people'), dataIndex: 'tren_10k_dan', align: 'right', width: 96, render: (v) => fmtNumber(v, 1) },
  ];
  const all = groups.length === ALL.length;

  return (
    <div className="ml-stack">
      <PageHeader
        title={tr('Doanh nghiệp', 'Businesses')}
        sub={tr(
          'Lọc công ty theo nhóm ngành để xem chúng tập trung ở đâu: các cụm tập trung, bản đồ nhiệt và xã/phường có nhiều công ty nhất.',
          'Filter companies by sector to see where they concentrate: dense clusters, a heatmap and the communes/wards with the most companies.',
        )}
      />

      <Card size="small" title={tr('Nhóm ngành', 'Sectors')}>
        <Checkbox checked={all} indeterminate={!all && groups.length > 0} onChange={() => setGroups(all ? [] : ALL)}>
          {tr('Tất cả', 'All')}
        </Checkbox>
        <Checkbox.Group
          className="ml-layer-groups"
          value={groups}
          onChange={(v) => setGroups(ALL.filter((c) => v.includes(c)))}
          options={COMPANY_GROUPS.map((g) => ({
            value: g.code,
            label: <span><span className="ml-swatch" style={{ background: g.color }} />{en ? g.en : g.label}</span>,
          }))}
        />
      </Card>

      <Card size="small" title={tr('Cách xem trên bản đồ', 'Map view')}>
        <Segmented
          block
          value={mode}
          onChange={setMode}
          options={[
            { value: 'cum', label: tr('Cụm tập trung', 'Clusters') },
            { value: 'nhiet', label: tr('Bản đồ nhiệt', 'Heatmap') },
            { value: 'diem', label: tr('Từng công ty', 'Each company') },
          ]}
        />
        {mode === 'cum' && (
          <div className="ml-field-row">
            <label className="ml-field">
              <Text type="secondary">{tr('Bán kính gom cụm', 'Cluster radius')}</Text>
              <Select size="small" style={{ width: '100%' }} value={banKinh} onChange={setBanKinh} options={BAN_KINH.map((v) => ({ value: v, label: `${v} m` }))} />
            </label>
            <label className="ml-field">
              <Text type="secondary">{tr('Số công ty tối thiểu', 'Minimum companies')}</Text>
              <Select
                size="small"
                style={{ width: '100%' }}
                value={toiThieu}
                onChange={setToiThieu}
                options={TOI_THIEU.map((v) => ({ value: v, label: v ? String(v) : tr(`Tự chọn${data ? ` (${data.toi_thieu})` : ''}`, `Auto${data ? ` (${data.toi_thieu})` : ''}`) }))}
              />
            </label>
          </div>
        )}
        <div className="ml-layer-hint">
          {mode === 'cum' && tr(
            'Cụm: nơi mỗi công ty có đủ số công ty tối thiểu trong bán kính đã chọn (thuật toán DBSCAN). Màu theo nhóm ngành chiếm nhiều nhất trong cụm.',
            'A cluster is where each company has at least the minimum number of companies within the radius (DBSCAN). Colour shows the cluster\'s main sector.',
          )}
          {mode === 'nhiet' && (companies
            ? tr('Màu càng đậm là càng nhiều công ty, cam là dày nhất.', 'Darker means more companies; orange is densest.')
            : tr('Đang tải lớp công ty...', 'Loading companies...'))}
          {mode === 'diem' && tr('Bấm vào cụm số để phóng to, bấm vào điểm để xem tên và nguồn.', 'Click a numbered cluster to zoom in, or a point to see its name and source.')}
        </div>
      </Card>

      {!groups.length && <Alert type="info" showIcon title={tr('Chọn ít nhất một nhóm ngành.', 'Pick at least one sector.')} />}
      {loading && <Spin size="small"><div style={{ height: 40 }} /></Spin>}
      {error && <Alert type="error" showIcon title={tx(error)} />}

      {data && (
        <>
          <div className="ml-area-grid">
            <div className="ml-area-tile">
              <div className="ml-area-label"><span>{tr('Công ty đang lọc', 'Companies shown')}</span></div>
              <div className="ml-area-value">{fmtNumber(data.tong)}</div>
            </div>
            <div className="ml-area-tile">
              <div className="ml-area-label"><span>{tr('Nằm trong cụm', 'Inside clusters')}</span></div>
              <div className="ml-area-value">
                {data.tong ? `${fmtNumber((100 * data.trong_cum) / data.tong)}%` : '—'}
                <span className="ml-area-unit">{tr(`${fmtNumber(cum.length)} cụm`, `${fmtNumber(cum.length)} clusters`)}</span>
              </div>
            </div>
          </div>

          {chart.length > 1 && (
            <Card size="small" title={tr('Số công ty theo nhóm ngành', 'Companies by sector')}>
              <ResponsiveContainer width="100%" height={chart.length * 30 + 10}>
                <BarChart data={chart} layout="vertical" margin={{ left: 0, right: 40, top: 0, bottom: 0 }} barCategoryGap={7}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" width={168} tick={{ ...AXIS_DARK, fontSize: 12 }} axisLine={false} tickLine={false} interval={0} />
                  <Tooltip cursor={cursorFill} content={<ChartTip title={() => null} nameOf={(k, p) => p.payload.name} format={(v) => tr(`${fmtNumber(v)} công ty`, `${fmtNumber(v)} companies`)} />} />
                  <Bar dataKey="n" {...BAR_H}>
                    {chart.map((d) => <Cell key={d.code} fill={GROUP[d.code]?.color ?? OTHER} />)}
                    <LabelList dataKey="n" position="right" formatter={(v) => fmtNumber(v)} style={LABEL} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              {groups.includes('khac') && (
                <p className="ml-note" style={{ marginBottom: 0 }}>
                  {tr('Nhóm "Khác": cả tên lẫn phân loại của nguồn đều không cho biết ngành.', '"Other": neither the name nor the source category reveals the sector.')}
                </p>
              )}
            </Card>
          )}

          <Card size="small" title={tr('Cụm tập trung lớn nhất', 'Largest clusters')}>
            {!cum.length && <Text type="secondary">{tr('Không có cụm nào với bán kính và ngưỡng này. Thử tăng bán kính hoặc giảm số công ty tối thiểu.', 'No cluster with this radius and threshold. Try a larger radius or a lower minimum.')}</Text>}
            {cum.slice(0, TOP_CUM).map((f) => {
              const p = f.properties;
              return (
                <button
                  key={p.hang}
                  type="button"
                  className={focus === p.hang ? 'ml-pick is-active' : 'ml-pick'}
                  onClick={() => focusCluster(f)}
                >
                  <div>
                    <b>{tr(`Cụm ${p.hang}`, `Cluster ${p.hang}`)}</b> · {tr(`${fmtNumber(p.so_cong_ty)} công ty`, `${fmtNumber(p.so_cong_ty)} companies`)}
                    {p.ten_xa && ` · ${p.ten_xa}`}
                  </div>
                  <div className="ml-pick-meta">
                    <span className="ml-swatch" style={{ background: GROUP[p.nhom_chinh]?.color }} />
                    {tr(
                      `Nhiều nhất: ${groupName(p.nhom_chinh)} (${fmtNumber(p.ty_le_nhom_chinh * 100)}%) · rộng ${fmtNumber(p.dien_tich_km2, 2)} km²`,
                      `Main sector: ${groupName(p.nhom_chinh)} (${fmtNumber(p.ty_le_nhom_chinh * 100)}%) · ${fmtNumber(p.dien_tich_km2, 2)} km²`,
                    )}
                  </div>
                </button>
              );
            })}
            {mode !== 'cum' && cum.length > 0 && <p className="ml-note" style={{ marginBottom: 0 }}>{tr('Chọn "Cụm tập trung" để thấy đường bao các cụm trên bản đồ.', 'Choose "Clusters" to see cluster outlines on the map.')}</p>}
          </Card>

          <Card size="small" title={tr('Xã/phường có nhiều công ty nhất', 'Communes/wards with the most companies')}>
            <Table
              size="small"
              rowKey="ma"
              columns={columns}
              dataSource={data.theo_xa}
              pagination={{ pageSize: 8, size: 'small', showSizeChanger: false }}
            />
          </Card>

          <p className="ml-note">
            {tr(
              `Lớp có ${fmtNumber(data.tong_tat_ca)} công ty có tọa độ, lấy từ OpenStreetMap và Overture Maps, bằng khoảng ${fmtNumber((100 * data.tong_tat_ca) / DN_DANG_HOAT_DONG, 1)}% trong hơn ${fmtNumber(DN_DANG_HOAT_DONG)} doanh nghiệp đang hoạt động ở Đà Nẵng (${NGUON_DN[0]}). Nhóm ngành suy từ tên và phân loại của nguồn. Đây không phải danh sách đăng ký kinh doanh, nên số liệu cho biết nơi tập trung chứ không phải tổng số doanh nghiệp.`,
              `The layer has ${fmtNumber(data.tong_tat_ca)} companies with coordinates from OpenStreetMap and Overture Maps, about ${fmtNumber((100 * data.tong_tat_ca) / DN_DANG_HOAT_DONG, 1)}% of the more than ${fmtNumber(DN_DANG_HOAT_DONG)} active businesses in Đà Nẵng (${NGUON_DN[1]}). Sectors come from names and source categories. This is not a business registry, so it shows where companies concentrate, not the total number of businesses.`,
            )}
          </p>
        </>
      )}
    </div>
  );
}
