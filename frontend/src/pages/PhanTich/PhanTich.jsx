import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Alert, Button, Card, Form, Select, Slider, Space, Table, Tag, Typography } from 'antd';
import { BulbOutlined, SwapOutlined } from '@ant-design/icons';
import { api } from '../../api/client';
import { classColors, NO_DATA } from '../../map/colors';
import { flyToArea } from '../../map/layers';
import { useMap } from '../../map/useMap';
import { PILOT_PROVINCE } from '../../map/useMapData';
import { bboxOf } from '../../utils/geo';
import { diemManhYeu, ketLuanXepHang } from '../../utils/nhanXet';
import PageHeader from '../../components/PageHeader';
import SoSanh from '../SoSanh/SoSanh';
import { clearMpiLayer, MPI_BREAKS, showMpiLayer } from './mpiLayer';
import {
  INDICATORS, contributions, initialResult, normalizeWeights, resultReducer, sliderWeights,
} from './mpiModel';
import './PhanTich.css';

const { Text, Paragraph } = Typography;
const labels = Object.fromEntries(INDICATORS);
const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
const format = (value) => (Number.isFinite(value) ? number.format(value) : '—');

function MpiLegend() {
  const colors = classColors(MPI_BREAKS.length + 1);
  return (
    <ul className="mpi-legend" aria-label="Chú giải điểm MPI trên bản đồ">
      {colors.map((color, i) => (
        <li key={color}>
          <span style={{ background: color }} />
          {i === 0 ? 'Dưới 20' : i === colors.length - 1 ? '80–100' : `${MPI_BREAKS[i - 1]}–<${MPI_BREAKS[i]}`}
        </li>
      ))}
      <li><span style={{ background: NO_DATA }} />Chưa đủ dữ liệu</li>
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
  const trongSo = data.trong_so_da_chuan_hoa;
  const k = ketLuanXepHang({ tenNganh, xepHang: data.xep_hang, trongSo });
  if (!k) return null;
  const toCompare = () => onCompare(k.top.map((r) => r.ma));
  return (
    <div className="mpi-ket-luan" role="region" aria-label="Kết luận">
      <div className="mpi-ket-luan-head"><BulbOutlined /> Kết luận nhanh</div>
      <Text strong className="mpi-ket-luan-title">{k.tieuDe}</Text>
      <ol className="mpi-top" aria-label={k.danhSach}>
        {k.top.map((r, i) => {
          const full = data.xep_hang.find((x) => x.ma === r.ma);
          const { manh } = diemManhYeu(full?.thanh_phan, trongSo);
          return (
            <li key={r.ma}>
              <span className={`mpi-rank mpi-rank-${i + 1}`}>{i + 1}</span>
              <div className="mpi-top-body">
                <div className="mpi-top-name">{r.ten}</div>
                {manh.length > 0 && (
                  <div className="mpi-top-tags">
                    {manh.slice(0, 3).map((m) => <Tag key={m.key} color="green" bordered={false}>{m.text}</Tag>)}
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
      {k.top.length >= 2 && (
        <Button type="primary" icon={<SwapOutlined />} onClick={toCompare} block>
          So sánh {k.top.length} khu vực này
        </Button>
      )}
      <Paragraph className="ml-note mpi-ket-luan-note">
        MPI dùng để chọn khu vực ưu tiên khảo sát, không dự báo doanh thu.
      </Paragraph>
    </div>
  );
}

export default function PhanTich() {
  const { map } = useMap();
  const [catalog, setCatalog] = useState(null);
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [catalogError, setCatalogError] = useState('');
  const [industry, setIndustry] = useState(null);
  const [weights, setWeights] = useState([0, 0, 0, 0, 0]);
  const [result, dispatch] = useReducer(resultReducer, initialResult);
  const sequence = useRef(0);
  const compareRef = useRef(null);
  // Khu vực đang so sánh; đổi key để dựng lại phần So sánh với danh sách mới.
  const [compare, setCompare] = useState({ key: 0, codes: [] });
  const normalized = normalizeWeights(weights);
  const data = result.data;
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
      if (active) setCatalogError(`Không tải được danh mục ngành. ${error.message}`);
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
    map.on('style.load', draw);
    if (map.isStyleLoaded()) draw();
    else map.on('idle', draw);
    return () => {
      map.off('idle', draw);
      map.off('style.load', draw);
      clearMpiLayer(map);
    };
  }, [map, geojson]);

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
        ma_tinh: PILOT_PROVINCE,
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
      dispatch({ type: 'error', id, error: `Không tính được MPI. ${error.message}` });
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
    { title: 'Hạng', dataIndex: 'hang', width: 58, align: 'center', render: format },
    { title: 'Xã/phường', dataIndex: 'ten', render: (name, row) => (
      map && boundsByCode.get(row.ma)
        ? <Button type="link" size="small" className="mpi-area" onClick={(event) => { event.stopPropagation(); focusRow(row); }}>{name}</Button>
        : name
    ) },
    { title: 'MPI', dataIndex: 'mpi', width: 59, align: 'right', render: format },
    { title: 'Thiếu dữ liệu', dataIndex: 'thieu_du_lieu', width: 80, render: (missing) => (
      missing?.length ? missing.map((key) => labels[key] ?? key).join(', ') : '—'
    ) },
  ];

  return (
    <section className="mpi-panel" aria-labelledby="mpi-title">
      <PageHeader
        id="mpi-title"
        title="Phân tích & So sánh"
        sub="Chấm điểm tiềm năng thị trường (MPI, 0–100) cho 126 xã/phường Hà Nội theo ngành bạn chọn, rồi so sánh các khu vực đứng đầu để quyết định nơi nên khảo sát mở điểm bán."
      />
      {catalogError && (
        <Alert type="error" showIcon title={catalogError} action={(
          <Button size="small" onClick={() => { setCatalogError(''); setCatalogAttempt((n) => n + 1); }}>Thử lại</Button>
        )} />
      )}
      {catalog?.length === 0 && <Alert type="warning" showIcon title="Danh mục ngành đang trống." />}
      <Step n={1}>Chọn ngành và mức quan trọng của từng tiêu chí</Step>
      <Card size="small" className="mpi-card">
        <Form layout="vertical" onFinish={calculate}>
          <Form.Item label="Chọn ngành" htmlFor="mpi-industry">
            <Select
              id="mpi-industry"
              placeholder="Chọn ngành kinh doanh"
              loading={!catalog && !catalogError}
              disabled={!catalog?.length}
              options={catalog?.map((item) => ({ value: item.ma_nganh, label: item.ten }))}
              value={industry ?? undefined}
              onChange={selectIndustry}
            />
          </Form.Item>
          <div className="mpi-weight-heading">
            <Text strong>Trọng số</Text><Text type="secondary">Tỷ lệ sau chuẩn hóa</Text>
          </div>
          {INDICATORS.map(([key, label], i) => (
            <div key={key} className="mpi-weight">
              <div className="mpi-weight-label">
                <span>{label}</span>
                <Text>{normalized ? `${format(normalized[i] * 100)}%` : '—'}</Text>
              </div>
              <Slider
                min={0}
                max={100}
                value={weights[i]}
                disabled={!industry}
                onChange={(value) => changeWeight(i, value)}
                ariaLabelForHandle={label}
              />
            </div>
          ))}
          {industry && !normalized && <Alert type="warning" showIcon title="Cần ít nhất một trọng số lớn hơn 0." />}
          <Space wrap className="mpi-actions">
            <Button type="primary" htmlType="submit" loading={result.loading} disabled={!industry || !normalized}>Tính</Button>
            <Button disabled={!industry} onClick={() => selectIndustry(industry)}>Về mặc định</Button>
          </Space>
          {!data && !result.loading && <div className="ml-note">Bấm <b>Tính</b> để xem khu vực nên ưu tiên.</div>}
        </Form>
      </Card>
      <div aria-live="polite">
        {result.error && <Alert type="error" showIcon title={result.error} />}
        {result.loading && <Text type="secondary">Đang tính xếp hạng…</Text>}
      </div>
      {data && (
        <>
          <Step n={2}>Kết luận</Step>
          <KetLuan
            data={data}
            tenNganh={catalog?.find((item) => item.ma_nganh === industry)?.ten}
            onCompare={openCompare}
          />
          <Step n={3}>Bảng xếp hạng MPI</Step>
          <Text type="secondary">{data.xep_hang.filter((row) => row.mpi != null).length}/{data.xep_hang.length} địa bàn có điểm. Mở từng dòng để xem đóng góp.</Text>
          {map && <MpiLegend />}
          {!map && <Paragraph type="secondary">Bản đồ chưa sẵn sàng; vẫn có thể xem bảng xếp hạng.</Paragraph>}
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
                        <dt>{INDICATORS[i][1]}</dt><dd>{points == null ? 'Thiếu dữ liệu' : `${format(points)} điểm`}</dd>
                      </div>
                    ))}
                  </dl>
                  <Button size="small" style={{ marginTop: 6 }} disabled={compare.codes.includes(row.ma)} onClick={() => addToCompare(row.ma)}>
                    {compare.codes.includes(row.ma) ? 'Đang so sánh' : 'Thêm vào so sánh ↓'}
                  </Button>
                </>
              ),
            }}
          />
        </>
      )}
      <div ref={compareRef} className="mpi-compare">
        <Step n={data ? 4 : 2}>So sánh 2–3 khu vực</Step>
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
