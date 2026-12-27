import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Segmented, Select, Spin, Table, Typography } from 'antd';
import { AimOutlined, CloseOutlined } from '@ant-design/icons';
import { api } from '../../api/client';
import { fitToBbox } from '../../map/layers';
import { useMapData } from '../../map/useMapData';
import { POI_LABEL } from '../../map/poi';
import PageHeader from '../../components/PageHeader';
import { useLang } from '../../i18n/useLang';
import { term } from '../../i18n/terms';
import { bboxOf } from '../../utils/geo';
import { fmtNumber } from '../../utils/format';
import { GIA_DINH_MAC_DINH } from '../../utils/giaoHang';
import GiaoHang from './GiaoHang';
import { clearVung, RIVAL_COLOR, showVung, VUNG_COLOR } from './vungLayer';

const { Text } = Typography;
const PHUT = [5, 10, 15];
// Tiện ích quanh điểm đáng xem khi mở cửa hàng (mã loại POI)
const TIEN_ICH = [
  ['diem_ban', ['cho', 'sieu_thi', 'tttm', 'tien_loi'], 'Điểm bán lẻ', 'Retail points'],
  ['ngan_hang', ['ngan_hang'], 'Ngân hàng, ATM', 'Banks, ATMs'],
  ['luu_tru', ['luu_tru'], 'Khách sạn, lưu trú', 'Hotels, lodging'],
  ['du_lich', ['du_lich'], 'Điểm tham quan', 'Attractions'],
  ['buu_cuc', ['buu_cuc'], 'Bưu cục', 'Post offices'],
];

function Tile({ label, value, unit }) {
  return (
    <div className="ml-area-tile">
      <div className="ml-area-label"><span>{label}</span></div>
      <div className="ml-area-value">{value}{unit && <span className="ml-area-unit">{unit}</span>}</div>
    </div>
  );
}

// Màn Vùng phục vụ: bấm một điểm trên bản đồ, xem vùng đi xe tới được trong 5/10/15 phút,
// số dân ước tính và đối thủ cùng ngành bên trong (GET /api/vung-phuc-vu).
export default function VungPhucVu() {
  const { map, setMapPicker, holdFill } = useMapData();
  const { lang, tr, tx } = useLang();
  const [catalog, setCatalog] = useState(null);
  const [industry, setIndustry] = useState('my_pham');
  const [phut, setPhut] = useState(10);
  const [point, setPoint] = useState(null); // [lng, lat] người dùng bấm
  const [state, setState] = useState({ key: null, data: null, error: '' });
  const [giaDinh, setGiaDinh] = useState(GIA_DINH_MAC_DINH); // giữ ở đây để không mất khi đổi điểm
  const seq = useRef(0);

  useEffect(() => {
    let active = true;
    api.nganh().then((items) => { if (active) setCatalog(items); }).catch(() => { if (active) setCatalog([]); });
    return () => { active = false; };
  }, []);

  // Bật chế độ chọn điểm khi mở màn hình, tắt khi rời đi
  useEffect(() => {
    setMapPicker((lngLat) => setPoint([Number(lngLat.lng.toFixed(6)), Number(lngLat.lat.toFixed(6))]));
    return () => setMapPicker(null);
  }, [setMapPicker]);

  const key = point ? `${point.join(',')}|${phut}|${industry}` : null;
  const loading = !!key && state.key !== key;
  const data = state.key === key ? state.data : null;
  const error = state.key === key ? state.error : '';

  useEffect(() => {
    if (!point) return;
    const mine = ++seq.current;
    const k = `${point.join(',')}|${phut}|${industry}`;
    api.vungPhucVu({ lng: point[0], lat: point[1], phut, nganh: industry })
      .then((d) => { if (mine === seq.current) setState({ key: k, data: d, error: '' }); })
      .catch((e) => {
        if (mine === seq.current) {
          // Lời giải thích của backend (tiếng Việt) dùng cho cả hai ngôn ngữ
          setState({ key: k, data: null, error: e.detail ? [e.detail, e.detail] : [`Không tính được vùng phục vụ (${e.message})`, `Could not compute the service area (${e.message})`] });
        }
      });
  }, [point, phut, industry]);

  // Vẽ lên bản đồ; dựng lại khi đổi kiểu bản đồ
  useEffect(() => {
    if (!map) return undefined;
    if (!point) { clearVung(map); return undefined; }
    const draw = () => showVung(map, data, point);
    if (map.isStyleLoaded()) draw();
    else map.once('idle', draw);
    map.on('style.load', draw);
    return () => { map.off('idle', draw); map.off('style.load', draw); };
  }, [map, data, point]);

  useEffect(() => {
    if (map && data) {
      const bb = bboxOf(data.vung);
      if (bb) fitToBbox(map, bb, { maxZoom: 14 });
    }
  }, [map, data]);

  // Tạm ẩn lớp tô màu dân số khi có vùng (tránh hai lớp màu chồng nhau); dọn lớp khi rời màn hình
  useEffect(() => {
    holdFill(!!point);
  }, [point, holdFill]);
  useEffect(() => () => {
    holdFill(false);
    if (map) clearVung(map);
  }, [map, holdFill]);

  const tenNganh = term(lang, 'nganh', industry, catalog?.find((n) => n.ma_nganh === industry)?.ten);
  const soDoiThu = data?.doi_thu.so_luong ?? 0;
  const danMoiDoiThu = data?.dan_so_uoc_tinh && soDoiThu ? data.dan_so_uoc_tinh / soDoiThu : null;
  const dem = (codes) => codes.reduce((s, c) => s + (data?.poi_theo_loai[c] ?? 0), 0);

  const columns = [
    { title: tr('Xã/phường', 'Commune/ward'), dataIndex: 'ten' },
    { title: tr('Phần nằm trong vùng', 'Share inside'), dataIndex: 'ty_le', align: 'right', width: 96, render: (v) => `${fmtNumber(v * 100, 0)}%` },
    { title: tr('Dân ước tính', 'Est. people'), dataIndex: 'dan_so_uoc_tinh', align: 'right', width: 96, render: (v) => fmtNumber(v) },
  ];

  return (
    <div className="ml-stack">
      <PageHeader
        title={tr('Vùng phục vụ', 'Service area')}
        sub={tr(
          'Bấm một điểm trên bản đồ (nơi định mở cửa hàng) để xem vùng đi xe tới được trong 5, 10 hoặc 15 phút, số dân ước tính và đối thủ cùng ngành bên trong vùng.',
          'Click a point on the map (where you plan to open a store) to see the area reachable by vehicle within 5, 10 or 15 minutes, the estimated population and same-industry competitors inside.',
        )}
      />

      <Card size="small">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <Text strong>{tr('Ngành', 'Industry')}</Text>
            <Select
              style={{ width: '100%', marginTop: 4 }}
              loading={!catalog}
              value={industry}
              onChange={(v) => { setIndustry(v); setGiaDinh((g) => ({ ...g, phiKenh: null })); }}
              options={(catalog ?? []).map((n) => ({ value: n.ma_nganh, label: term(lang, 'nganh', n.ma_nganh, n.ten) }))}
              aria-label={tr('Ngành', 'Industry')}
            />
          </div>
          <div>
            <Text strong>{tr('Thời gian đi xe', 'Driving time')}</Text>
            <Segmented
              block
              style={{ marginTop: 4 }}
              value={phut}
              onChange={setPhut}
              options={PHUT.map((p) => ({ value: p, label: tr(`${p} phút`, `${p} min`) }))}
            />
          </div>
          <div className="ml-layer-hint" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <AimOutlined style={{ color: VUNG_COLOR }} />
            <span style={{ flex: 1 }}>
              {point
                ? tr(`Điểm đã chọn: ${fmtNumber(point[1], 5)}, ${fmtNumber(point[0], 5)}. Bấm chỗ khác trên bản đồ để đổi.`, `Chosen point: ${fmtNumber(point[1], 5)}, ${fmtNumber(point[0], 5)}. Click elsewhere on the map to change it.`)
                : tr('Bấm vào bản đồ để chọn điểm.', 'Click the map to choose a point.')}
            </span>
            {point && <Button size="small" type="text" icon={<CloseOutlined />} onClick={() => setPoint(null)} aria-label={tr('Bỏ điểm đã chọn', 'Clear the point')} />}
          </div>
          {!map && <Text type="secondary">{tr('Đang chờ bản đồ WeMap...', 'Waiting for the WeMap map...')}</Text>}
        </div>
      </Card>

      {loading && <Spin size="small" tip={tr('Đang tính vùng phục vụ…', 'Computing the service area…')}><div style={{ height: 40 }} /></Spin>}
      {error && <Alert type="warning" showIcon title={tx(error)} />}

      {data && (
        <Card size="small" title={tr(`Trong ${data.phut} phút đi xe`, `Within ${data.phut} minutes by vehicle`)}>
          <p style={{ marginTop: 0 }}>
            {tr(
              `Khoảng ${fmtNumber(data.dan_so_uoc_tinh)} người sống trong vùng, có ${fmtNumber(soDoiThu)} điểm ${tenNganh} trên bản đồ`,
              `About ${fmtNumber(data.dan_so_uoc_tinh)} people live in the area, with ${fmtNumber(soDoiThu)} mapped ${tenNganh} points`,
            )}
            {danMoiDoiThu
              ? tr(` (khoảng ${fmtNumber(danMoiDoiThu)} người cho mỗi điểm).`, ` (about ${fmtNumber(danMoiDoiThu)} people per point).`)
              : tr('. Chưa ghi nhận đối thủ nào trong vùng.', '. No competitor mapped in the area.')}
          </p>
          <div className="ml-area-grid">
            <Tile label={tr('Dân số ước tính', 'Estimated population')} value={fmtNumber(data.dan_so_uoc_tinh)} unit={tr('người', 'people')} />
            <Tile label={tr('Diện tích vùng', 'Area')} value={fmtNumber(data.dien_tich_km2, 1)} unit="km²" />
            <Tile
              label={<span><span className="ml-swatch" style={{ background: RIVAL_COLOR }} />{tr('Đối thủ cùng ngành', 'Competitors')}</span>}
              value={fmtNumber(soDoiThu)}
              unit={tr('điểm', 'points')}
            />
            <Tile label={tr('Dân trên một đối thủ', 'People per competitor')} value={danMoiDoiThu ? fmtNumber(danMoiDoiThu) : '—'} unit={danMoiDoiThu ? tr('người', 'people') : ''} />
          </div>
          {Object.keys(data.doi_thu.theo_loai).length > 1 && (
            <div className="ml-layer-hint">
              {Object.entries(data.doi_thu.theo_loai).map(([loai, n]) => `${term(lang, 'poi', loai, POI_LABEL[loai] ?? loai)}: ${fmtNumber(n)}`).join(' · ')}
            </div>
          )}
          <div style={{ marginTop: 10 }}>
            <Text strong>{tr('Tiện ích trong vùng', 'Amenities inside')}</Text>
            <div className="ml-layer-hint">
              {TIEN_ICH.map(([, codes, vi, en]) => `${tr(vi, en)}: ${fmtNumber(dem(codes))}`).join(' · ')}
            </div>
          </div>
          <Table
            style={{ marginTop: 10 }}
            size="small"
            rowKey="ma"
            columns={columns}
            dataSource={data.xa_phuong}
            pagination={data.xa_phuong.length > 6 ? { pageSize: 6, size: 'small', showSizeChanger: false } : false}
          />
          <p className="ml-note" style={{ marginBottom: 0 }}>
            {tx([
              `Vùng tính trên mạng đường OpenStreetMap với tốc độ trung bình theo loại đường (trục chính 40–70 km/h, đường phố 20–35 km/h, kiệt 10–15 km/h), nới thêm ${data.gia_dinh.ban_kinh_tiep_can_m} m quanh đường. Chưa xét đường một chiều và kẹt xe giờ cao điểm. Dân số chia theo tỷ lệ diện tích xã/phường nằm trong vùng, nên chỉ là ước tính. Đối thủ chỉ gồm điểm đã có trên OpenStreetMap.`,
              `Computed on the OpenStreetMap road network with average speeds by road type (main roads 40–70 km/h, streets 20–35 km/h, alleys 10–15 km/h), widened by ${data.gia_dinh.ban_kinh_tiep_can_m} m around roads. One-way streets and rush-hour traffic are not modelled. Population is split by the share of each commune/ward's area inside, so it is an estimate. Competitors only include places mapped on OpenStreetMap.`,
            ])}
          </p>
        </Card>
      )}

      {/* Khách của ngành Du lịch là du khách, không tính được từ số dân trong vùng */}
      {data && industry !== 'du_lich_luu_tru' && (
        <GiaoHang danSo={data.dan_so_uoc_tinh} phut={data.phut} nganh={industry} giaDinh={giaDinh} onChange={setGiaDinh} />
      )}
    </div>
  );
}
