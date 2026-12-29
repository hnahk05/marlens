import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Alert, Button, Card, Form, Select, Slider, Space, Table, Tag, Typography } from 'antd';
import { BarChartOutlined, BulbOutlined, SwapOutlined } from '@ant-design/icons';
import { api } from '../../api/client';
import { classColors, NO_DATA } from '../../map/colors';
import { flyToArea } from '../../map/layers';
import { useMap } from '../../map/useMap';
import { CITY, useMapData } from '../../map/useMapData';
import { bboxOf } from '../../utils/geo';
import { diemManhYeu, ketLuanXepHang } from '../../utils/nhanXet';
import PageHeader from '../../components/PageHeader';
import XuatBaoCao from '../../components/XuatBaoCao';
import { useLang } from '../../i18n/useLang';
import { term } from '../../i18n/terms';
import { fmtNumber } from '../../utils/format';
import SoSanh from '../SoSanh/SoSanh';
import CanKhaoSat from '../../components/CanKhaoSat';
import BangBieuDo from './BangBieuDo';
import { clearMpiLayer, MPI_BREAKS, showMpiLayer } from './mpiLayer';
import {
  INDICATORS, contributions, initialResult, normalizeWeights, resultReducer, sliderWeights,
} from './mpiModel';
import './PhanTich.css';

const { Text, Paragraph } = Typography;
const labels = Object.fromEntries(INDICATORS);
// Định dạng số theo ngôn ngữ đang chọn (fmtNumber đọc VI/EN); thiếu số thì gạch ngang.
const format = (value) => (Number.isFinite(value) ? fmtNumber(value, 2) : '—');

function MpiLegend({ tr }) {
  const colors = classColors(MPI_BREAKS.length + 1);
  return (
    <ul className="mpi-legend" aria-label={tr('Chú giải điểm MPI trên bản đồ', 'MPI map legend')}>
      {colors.map((color, i) => (
        <li key={color}>
          <span style={{ background: color }} />
          {i === 0 ? tr('Dưới 20', 'Below 20') : i === colors.length - 1 ? '80–100' : `${MPI_BREAKS[i - 1]}–<${MPI_BREAKS[i]}`}
        </li>
      ))}
      <li><span style={{ background: NO_DATA }} />{tr('Chưa đủ dữ liệu', 'Not enough data')}</li>
    </ul>
  );
}

// Tiêu đề từng bước: người xem đi theo thứ tự 1 → 4 (chọn ngành → kết luận → bảng → so sánh).
function Step({ n, children }) {
  return <h5 className="mpi-step"><span>{n}</span>{children}</h5>;
}

// Thẻ kết luận phía trên bảng xếp hạng: đọc ra "nên khảo sát ở đâu, vì sao" và
// đưa 3 khu vực đứng đầu xuống phần So sánh ngay bên dưới.
function KetLuan({ data, tenNganh, onCompare }) {
  const { lang, tr } = useLang();
  const trongSo = data.trong_so_da_chuan_hoa;
  const k = ketLuanXepHang({ tenNganh, xepHang: data.xep_hang, trongSo, lang });
  if (!k) return null;
  const toCompare = () => onCompare(k.top.map((r) => r.ma));
  return (
    <div className="mpi-ket-luan" role="region" aria-label={tr('Kết luận', 'Conclusion')}>
      <div className="mpi-ket-luan-head"><BulbOutlined /> {tr('Kết luận nhanh', 'Key takeaway')}</div>
      <Text strong className="mpi-ket-luan-title">{k.tieuDe}</Text>
      <ol className="mpi-top" aria-label={k.danhSach}>
        {k.top.map((r, i) => {
          const full = data.xep_hang.find((x) => x.ma === r.ma);
          const { manh } = diemManhYeu(full?.thanh_phan, trongSo, lang, full?.gia_tri?.so_doi_thu);
          return (
            <li key={r.ma}>
              <span className={`mpi-rank mpi-rank-${i + 1}`}>{i + 1}</span>
              <div className="mpi-top-body">
                <div className="mpi-top-name">{r.ten}</div>
                {manh.length > 0 && (
                  <div className="mpi-top-tags">
                    {manh.slice(0, 3).map((m) => <Tag key={m.key} color="green" variant="filled">{m.text}</Tag>)}
                  </div>
                )}
                <div className="mpi-bar"><span style={{ width: `${Math.max(0, Math.min(100, r.mpi))}%` }} /></div>
              </div>
              <div className="mpi-top-score">
                <b>{format(r.mpi)}</b>
                <small>MPI</small>
              </div>
            </li>
          );
        })}
      </ol>
      {k.diemChung && <Paragraph className="mpi-ket-luan-good">{k.diemChung}</Paragraph>}
      {k.luuY && <Paragraph className="mpi-ket-luan-warn">{k.luuY}</Paragraph>}
      {k.chuaRo && <Paragraph className="mpi-ket-luan-warn">{k.chuaRo}</Paragraph>}
      {k.top.length >= 2 && (
        <Button type="primary" icon={<SwapOutlined />} onClick={toCompare} block>
          {tr(`So sánh ${k.top.length} khu vực này`, `Compare these ${k.top.length} areas`)}
        </Button>
      )}
      <Paragraph className="ml-note mpi-ket-luan-note">
        {tr('MPI dùng để chọn khu vực ưu tiên khảo sát, không dự báo doanh thu.', 'MPI helps pick areas to survey first; it does not forecast revenue.')}
      </Paragraph>
      <CanKhaoSat />
    </div>
  );
}

export default function PhanTich() {
  const { map } = useMap();
  const { holdFill } = useMapData();
  const { lang, tr, tx } = useLang();
  const [catalog, setCatalog] = useState(null);
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [catalogError, setCatalogError] = useState('');
  const [industry, setIndustry] = useState(null);
  const [weights, setWeights] = useState(() => INDICATORS.map(() => 0));
  const [result, dispatch] = useReducer(resultReducer, initialResult);
  const sequence = useRef(0);
  const compareRef = useRef(null);
  // Khu vực đang so sánh; đổi key để dựng lại phần So sánh với danh sách mới.
  const [compare, setCompare] = useState({ key: 0, codes: [] });
  const normalized = normalizeWeights(weights);
  const data = result.data;
  const [chartsOpen, setChartsOpen] = useState(false);
  const tenNganh = term(lang, 'nganh', industry, catalog?.find((item) => item.ma_nganh === industry)?.ten);
  const scored = data ? data.xep_hang.filter((row) => row.mpi != null).length : 0;
  const geojson = data?.geojson;
  const boundsByCode = useMemo(() => new Map(geojson?.features.map(
    (feature) => [feature.properties.ma_xa, bboxOf(feature.geometry)],
  )), [geojson]);

  useEffect(() => {
    let active = true;
    api.nganh().then((items) => {
      if (!active) return;
      const first = items.find((item) => item.ma_nganh === 'my_pham') ?? items[0];
      setCatalog(items);
      if (first) {
        setIndustry(first.ma_nganh);
        setWeights(sliderWeights(first.trong_so_mac_dinh));
      }
    }).catch((error) => {
      if (active) setCatalogError([`Không tải được danh mục ngành. ${error.message}`, `Could not load industries. ${error.message}`]);
    });
    return () => { active = false; };
  }, [catalogAttempt]);

  useEffect(() => {
    if (!map || !geojson?.features.length) return undefined;
    let shouldFit = true;
    const draw = () => {
      map.off('idle', draw);
      showMpiLayer(map, geojson);
      if (shouldFit) {
        shouldFit = false;
        const bbox = bboxOf({ coordinates: geojson.features.flatMap((f) => f.geometry ? [f.geometry.coordinates] : []) });
        if (bbox) flyToArea(map, bbox);
      }
    };
    holdFill(true);
    map.on('style.load', draw);
    if (map.isStyleLoaded()) draw();
    else map.on('idle', draw);
    return () => {
      map.off('idle', draw);
      map.off('style.load', draw);
      clearMpiLayer(map);
      holdFill(false);
    };
  }, [map, geojson, holdFill]);

  function selectIndustry(code) {
    const choice = catalog.find((item) => item.ma_nganh === code);
    setIndustry(code);
    setWeights(sliderWeights(choice.trong_so_mac_dinh));
    dispatch({ type: 'reset' });
  }

  function changeWeight(index, value) {
    setWeights((current) => current.map((weight, i) => (index === i ? value : weight)));
    dispatch({ type: 'reset' });
  }

  async function calculate() {
    if (!industry || !normalized) return;
    const id = ++sequence.current;
    dispatch({ type: 'start', id });
    try {
      const response = await api.mpi({
        ma_tinh: CITY,
        nganh: industry,
        trong_so: Object.fromEntries(INDICATORS.map(([key], i) => [key, weights[i]])),
      });
      dispatch({ type: 'success', id, data: response });
      try {
        sessionStorage.setItem('marlens:nganh', industry); // màn hình So sánh kèm MPI của ngành vừa tính
      } catch {
        /* bỏ qua */
      }
    } catch (error) {
      dispatch({ type: 'error', id, error: tr(`Không tính được MPI. ${error.message}`, `Could not compute MPI. ${error.message}`) });
    }
  }

  function openCompare(codes) {
    setCompare((c) => ({ key: c.key + 1, codes: codes.slice(0, 3) }));
    setTimeout(() => compareRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  }

  function addToCompare(ma) {
    const codes = compare.codes.includes(ma) ? compare.codes : [...compare.codes, ma].slice(-3);
    openCompare(codes);
  }

  function focusRow(row) {
    const bounds = boundsByCode.get(row.ma);
    if (map && bounds) flyToArea(map, bounds, { maxZoom: 14 });
  }

  const columns = [
    { title: tr('Hạng', 'Rank'), dataIndex: 'hang', width: 58, align: 'center', render: format },
    { title: tr('Xã/phường', 'Commune/ward'), dataIndex: 'ten', render: (name, row) => (
      map && boundsByCode.get(row.ma)
        ? <Button type="link" size="small" className="mpi-area" onClick={(event) => { event.stopPropagation(); focusRow(row); }}>{name}</Button>
        : name
    ) },
    { title: 'MPI', dataIndex: 'mpi', width: 59, align: 'right', render: format },
    { title: tr('Thiếu dữ liệu', 'Missing data'), dataIndex: 'thieu_du_lieu', width: 80, render: (missing) => (
      missing?.length ? missing.map((key) => term(lang, 'chiTieu', key, labels[key] ?? key)).join(', ') : '—'
    ) },
  ];

  return (
    <section className="mpi-panel" aria-labelledby="mpi-title">
      <PageHeader
        id="mpi-title"
        title={tr('Phân tích & So sánh', 'Analysis & Compare')}
        extra={<XuatBaoCao nganh={industry} />}
        sub={tr(
          'Chấm điểm tiềm năng thị trường (MPI, 0–100) cho 93 xã/phường Đà Nẵng (trừ đặc khu Hoàng Sa) theo ngành bạn chọn, rồi so sánh các khu vực đứng đầu để quyết định nơi nên khảo sát mở điểm bán. Sức mua là ước lượng từ số ngân hàng/ATM, khách sạn 4–5 sao và trung tâm thương mại.',
          'Scores market potential (MPI, 0–100) for 93 Đà Nẵng communes/wards (Hoàng Sa excluded) in the industry you pick, then compares the top areas so you can decide where to survey for a new store. Spending power is estimated from banks/ATMs, 4–5 star hotels and shopping malls.',
        )}
      />
      {catalogError && (
        <Alert type="error" showIcon title={tx(catalogError)} action={(
          <Button size="small" onClick={() => { setCatalogError(''); setCatalogAttempt((n) => n + 1); }}>{tr('Thử lại', 'Retry')}</Button>
        )} />
      )}
      {catalog?.length === 0 && <Alert type="warning" showIcon title={tr('Danh mục ngành đang trống.', 'The industry list is empty.')} />}
      <Step n={1}>{tr('Chọn ngành và mức quan trọng của từng tiêu chí', 'Pick an industry and how much each factor matters')}</Step>
      <Card size="small" className="mpi-card">
        <Form layout="vertical" onFinish={calculate}>
          <Form.Item label={tr('Chọn ngành', 'Industry')} htmlFor="mpi-industry">
            <Select
              id="mpi-industry"
              placeholder={tr('Chọn ngành kinh doanh', 'Choose an industry')}
              loading={!catalog && !catalogError}
              disabled={!catalog?.length}
              options={catalog?.map((item) => ({ value: item.ma_nganh, label: term(lang, 'nganh', item.ma_nganh, item.ten) }))}
              value={industry ?? undefined}
              onChange={selectIndustry}
            />
          </Form.Item>
          <div className="mpi-weight-heading">
            <Text strong>{tr('Trọng số', 'Weights')}</Text><Text type="secondary">{tr('Tỷ lệ sau chuẩn hóa', 'Normalised share')}</Text>
          </div>
          {INDICATORS.map(([key, label], i) => (
            <div key={key} className="mpi-weight">
              <div className="mpi-weight-label">
                <span>{term(lang, 'chiTieu', key, label)}</span>
                <Text>{normalized ? `${format(normalized[i] * 100)}%` : '—'}</Text>
              </div>
              <Slider
                min={0}
                max={100}
                value={weights[i]}
                disabled={!industry}
                onChange={(value) => changeWeight(i, value)}
                ariaLabelForHandle={term(lang, 'chiTieu', key, label)}
              />
            </div>
          ))}
          {industry && !normalized && <Alert type="warning" showIcon title={tr('Cần ít nhất một trọng số lớn hơn 0.', 'At least one weight must be above 0.')} />}
          <Space wrap className="mpi-actions">
            <Button type="primary" htmlType="submit" loading={result.loading} disabled={!industry || !normalized}>{tr('Tính', 'Calculate')}</Button>
            <Button disabled={!industry} onClick={() => selectIndustry(industry)}>{tr('Về mặc định', 'Reset')}</Button>
          </Space>
          {!data && !result.loading && <div className="ml-note">{tr('Bấm Tính để xem khu vực nên ưu tiên.', 'Press Calculate to see which areas to prioritise.')}</div>}
        </Form>
      </Card>
      <div aria-live="polite">
        {result.error && <Alert type="error" showIcon title={result.error} />}
        {result.loading && <Text type="secondary">{tr('Đang tính xếp hạng…', 'Calculating ranking…')}</Text>}
      </div>
      {data && (
        <>
          <Step n={2}>{tr('Kết luận', 'Conclusion')}</Step>
          <KetLuan
            data={data}
            tenNganh={tenNganh}
            onCompare={openCompare}
          />
          <Button icon={<BarChartOutlined />} block onClick={() => setChartsOpen(true)} style={{ marginTop: 8 }}>
            {tr('Mở bảng biểu đồ phân tích', 'Open the analysis dashboard')}
          </Button>
          <BangBieuDo open={chartsOpen} onClose={() => setChartsOpen(false)} data={data} tenNganh={tenNganh} />
          <Step n={3}>{tr('Bảng xếp hạng MPI', 'MPI ranking')}</Step>
          <Text type="secondary">{tr(`${scored}/${data.xep_hang.length} địa bàn có điểm. Mở từng dòng để xem đóng góp.`, `${scored}/${data.xep_hang.length} areas scored. Expand a row to see each factor's contribution.`)}</Text>
          {map && <MpiLegend tr={tr} />}
          {!map && <Paragraph type="secondary">{tr('Bản đồ chưa sẵn sàng; vẫn có thể xem bảng xếp hạng.', 'The map is not ready; you can still use the ranking.')}</Paragraph>}
          <Table
            size="small"
            rowKey="ma"
            columns={columns}
            dataSource={data.xep_hang}
            tableLayout="fixed"
            pagination={{ pageSize: 10, size: 'small', showSizeChanger: false }}
            onRow={(row) => ({ onClick: () => focusRow(row) })}
            expandable={{
              columnWidth: 34,
              expandedRowRender: (row) => (
                <>
                  <dl className="mpi-contributions">
                    {contributions(row.thanh_phan, data.trong_so_da_chuan_hoa).map((points, i) => (
                      <div key={INDICATORS[i][0]}>
                        <dt>{term(lang, 'chiTieu', INDICATORS[i][0], INDICATORS[i][1])}</dt><dd>{points == null ? tr('Thiếu dữ liệu', 'Missing data') : tr(`${format(points)} điểm`, `${format(points)} pts`)}</dd>
                      </div>
                    ))}
                  </dl>
                  <Button size="small" style={{ marginTop: 6 }} disabled={compare.codes.includes(row.ma)} onClick={() => addToCompare(row.ma)}>
                    {compare.codes.includes(row.ma) ? tr('Đang so sánh', 'In comparison') : tr('Thêm vào so sánh ↓', 'Add to comparison ↓')}
                  </Button>
                </>
              ),
            }}
          />
        </>
      )}
      <div ref={compareRef} className="mpi-compare">
        <Step n={data ? 4 : 2}>{tr('So sánh 2–3 khu vực', 'Compare 2–3 areas')}</Step>
        <SoSanh
          key={compare.key}
          embedded
          initialCodes={compare.codes}
          nganh={data ? industry : null}
          xepHang={data?.xep_hang}
        />
      </div>
    </section>
  );
}
