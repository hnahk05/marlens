import { useEffect, useRef, useState } from 'react';
import wemapgl from 'wemap-gl-js';
import {
  Button, Card, Checkbox, Input, InputNumber, Radio, Slider, Tag, Typography,
} from 'antd';
import { EnvironmentOutlined, FilterOutlined, SearchOutlined } from '@ant-design/icons';
import { api } from '../../api/client';
import InfoPanel from '../../components/InfoPanel';
import PageHeader from '../../components/PageHeader';
import { useLang } from '../../i18n/useLang';
import { loaiDonVi } from '../../i18n/terms';
import { CITY, useMapData } from '../../map/useMapData';
import { useDebounced } from '../../utils/hooks';
import { fmtNumber } from '../../utils/format';

const col = { display: 'flex', flexDirection: 'column', gap: 8 };
const PLACE_TAG = {
  duong: ['Đường', 'Road', 'volcano'],
  poi: ['Địa điểm', 'Place', 'purple'],
  cong_ty: ['Công ty', 'Company', 'gold'],
};
const thousand = (v) => String(v ?? '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const unthousand = (v) => Number(String(v ?? '').replace(/\./g, '')) || 0;

export default function TimKiem() {
  const {
    map, focusArea, focusPlace, focusWard, highlightWards,
  } = useMapData();
  const { lang, tr, tx } = useLang();

  // --- Tìm xã/phường, đường, POI, công ty (có dấu và không dấu), gợi ý sau 300 ms ngừng gõ
  const [q, setQ] = useState('');
  const dq = useDebounced(q, 300);
  const term = dq.trim();
  // Kết quả gắn với từ khóa đã tìm: { term, items, msg }. Đang tìm = từ khóa hiện tại chưa có kết quả.
  const [found, setFound] = useState({ term: '', items: [], msg: '' });
  const active = term.length >= 2;
  const searching = active && found.term !== term;
  const results = active && found.term === term ? found.items : [];
  const searchMsg = active && found.term === term ? found.msg : '';
  // Kết quả vừa bấm chọn: điền tên vào ô, ẩn danh sách gợi ý và hiện thông tin khu vực
  // ngay trong màn hình này (trước đây khung thông tin chỉ có ở màn hình Bản đồ nên bấm
  // vào gợi ý trông như không có gì xảy ra). Gõ tiếp thì danh sách hiện lại.
  const [chosen, setChosen] = useState(null);
  const picked = chosen && q === chosen.ten ? chosen : null;
  const pick = (r) => {
    setFPicked(null);
    setChosen(r);
    setQ(r.ten);
    if (PLACE_TAG[r.cap]) focusPlace(r);
    else focusArea(r);
  };

  useEffect(() => {
    if (term.length < 2) return undefined;
    let cancelled = false;
    Promise.all([api.search(term, 6), api.searchPlaces(term)])
      .then(([areas, places]) => {
        const r = [...areas, ...places];
        if (!cancelled) setFound({ term, items: r, msg: r.length ? '' : ['Không tìm thấy kết quả', 'No results found'] });
      })
      .catch((e) => {
        if (!cancelled) setFound({ term, items: [], msg: [`Không tìm kiếm được (${e.message})`, `Search failed (${e.message})`] });
      });
    return () => { cancelled = true; };
  }, [term]);

  // --- Tìm địa chỉ bằng WeGeocoder (thêm/bỏ control trên bản đồ)
  // Control được thêm/bỏ ngay trong thao tác bấm nút; effect chỉ dọn khi rời màn hình.
  const [addrOn, setAddrOn] = useState(false);
  const [addrErr, setAddrErr] = useState('');
  const geocoderRef = useRef(null); // { map, ctrl } đang gắn trên bản đồ

  const removeGeocoder = () => {
    const g = geocoderRef.current;
    geocoderRef.current = null;
    if (!g) return;
    try { g.map.removeControl(g.ctrl); } catch { /* control đã bị gỡ cùng bản đồ */ }
  };

  const toggleAddress = () => {
    if (addrOn) {
      removeGeocoder();
      setAddrOn(false);
      return;
    }
    if (!map) {
      setAddrErr(['Bản đồ chưa sẵn sàng (kiểm tra token WeMap).', 'The map is not ready (check the WeMap token).']);
      return;
    }
    if (!wemapgl.WeGeocoder) {
      setAddrErr(['Thư viện WeMap không có WeGeocoder (kiểm tra phiên bản wemap-gl-js).', 'WeMap library has no WeGeocoder (check the wemap-gl-js version).']);
      return;
    }
    try {
      // wemap-gl-js 0.0.4 không có provider mặc định: thiếu dòng này thì mọi lần gõ đều lỗi
      // "Cannot read properties of undefined (reading 'search')". Dùng geocode v1 vì
      // v2/geocode-2 trả 404/400 với token của nhóm (kiểm tra 14/12/2026).
      const ctrl = new wemapgl.WeGeocoder({
        placeholder: tr('Nhập địa chỉ...', 'Enter an address...'),
        provider: wemapgl.weGeoCoderProvider({ version: 1, apiKey: import.meta.env.VITE_WEMAP_TOKEN }),
        language: lang,
        limit: 8,
      });
      map.addControl(ctrl, 'top-right');
      geocoderRef.current = { map, ctrl };
      setAddrErr('');
      setAddrOn(true);
    } catch (e) {
      setAddrErr([`Không bật được WeGeocoder: ${e.message}`, `Could not enable WeGeocoder: ${e.message}`]);
    }
  };

  // Rời màn hình Tìm kiếm hoặc bản đồ bị tạo lại: gỡ ô tìm địa chỉ
  useEffect(() => () => removeGeocoder(), [map]);

  // --- Bộ lọc xã/phường
  const [loai, setLoai] = useState(''); // '' = cả phường và xã
  const [danSoMin, setDanSoMin] = useState(0);
  const [matDoMin, setMatDoMin] = useState(0);
  const [noPost, setNoPost] = useState(false);
  const [fResults, setFResults] = useState(null);
  const [fMsg, setFMsg] = useState('');
  const [fLoading, setFLoading] = useState(false);
  const [fPicked, setFPicked] = useState(null); // xã vừa bấm trong kết quả lọc: hiện thông tin ngay trên danh sách

  const runFilter = async () => {
    setFPicked(null);
    setFLoading(true);
    setFMsg('');
    try {
      const res = await api.filter({
        ma_tinh: CITY, loai, dan_so_min: danSoMin, mat_do_min: matDoMin, chua_co_buu_cuc: noPost,
      });
      const sorted = [...res].sort((a, b) => (b.dan_so ?? -1) - (a.dan_so ?? -1));
      setFResults(sorted);
      if (!sorted.length) setFMsg(['Không có xã/phường phù hợp', 'No matching communes/wards']);
      await highlightWards(CITY, sorted.map((x) => x.ma));
    } catch (e) {
      setFResults(null);
      setFMsg([`Không lọc được (${e.message})`, `Filter failed (${e.message})`]);
    } finally {
      setFLoading(false);
    }
  };

  const resetFilter = () => {
    setLoai('');
    setDanSoMin(0);
    setMatDoMin(0);
    setNoPost(false);
    setFResults(null);
    setFMsg('');
    setFPicked(null);
    highlightWards(null, []);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <PageHeader
        title={tr('Tìm kiếm & Lọc', 'Search & Filter')}
        sub={tr(
          'Tìm xã/phường, đường, địa điểm, công ty ở Đà Nẵng, hoặc lọc ra những nơi đủ đông dân, đủ mật độ để mở điểm bán.',
          'Find a commune/ward, road, place or company in Đà Nẵng, or filter for places with enough population and density to open a store.',
        )}
      />

      <Card size="small" title={<><SearchOutlined /> {tr('Tìm trên bản đồ', 'Find on the map')}</>}>
        <div style={col}>
          <Input
            allowClear
            placeholder={tr('Gõ tên, có dấu hoặc không dấu (vd: hai chau)', 'Type a name, with or without accents (e.g. hai chau)')}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onPressEnter={() => { if (!picked && !searching && results[0]) pick(results[0]); }}
          />
          {!picked && searching && <Typography.Text type="secondary">{tr('Đang tìm...', 'Searching...')}</Typography.Text>}
          {!picked && searchMsg && <Typography.Text type="secondary">{tx(searchMsg)}</Typography.Text>}
          {!picked && results.length > 0 && (
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>{tr('Bấm vào một kết quả (hoặc Enter để chọn kết quả đầu tiên)', 'Click a result (or press Enter for the first one)')}</Typography.Text>
          )}
          {!picked && results.map((r) => (
            <button key={`${r.cap}-${r.ma ?? `${r.ten}-${r.bbox.join()}`}`} type="button" className="ml-pick" onClick={() => pick(r)}>
              {PLACE_TAG[r.cap]
                ? <Tag color={PLACE_TAG[r.cap][2]}>{tr(PLACE_TAG[r.cap][0], PLACE_TAG[r.cap][1])}</Tag>
                : <Tag color={r.cap === 'tinh' ? 'blue' : 'green'}>{r.cap === 'tinh' ? tr('Thành phố', 'City') : tr('Xã/phường', 'Commune/ward')}</Tag>}
              <strong>{r.ten}</strong>
              {PLACE_TAG[r.cap] && (r.dia_chi || r.ten_xa) && (
                <div className="ml-pick-meta">{[r.dia_chi, r.ten_xa].filter(Boolean).join(', ')}</div>
              )}
            </button>
          ))}
          <Button icon={<EnvironmentOutlined />} onClick={toggleAddress}>
            {addrOn ? tr('Ẩn ô tìm địa chỉ', 'Hide address search') : tr('Tìm địa chỉ', 'Find an address')}
          </Button>
          {addrOn && <Typography.Text type="secondary">{tr('Ô tìm địa chỉ nằm ở góc trên bên phải bản đồ.', 'The address box is at the top right of the map.')}</Typography.Text>}
          {addrErr && <Typography.Text type="danger">{tx(addrErr)}</Typography.Text>}
        </div>
      </Card>

      {picked && !PLACE_TAG[picked.cap] && <InfoPanel />}

      <Card size="small" title={<><FilterOutlined /> {tr('Lọc xã/phường', 'Filter communes/wards')}</>}>
        <div style={col}>
          <div>
            <div style={{ marginBottom: 4 }}>{tr('Loại đơn vị', 'Unit type')}</div>
            <Radio.Group
              size="small"
              optionType="button"
              buttonStyle="solid"
              value={loai}
              onChange={(e) => setLoai(e.target.value)}
              options={[
                { label: tr('Tất cả', 'All'), value: '' },
                { label: tr('Phường', 'Ward'), value: 'Phường' },
                { label: tr('Xã', 'Commune'), value: 'Xã' },
              ]}
            />
          </div>
          <div>
            <div>{tr('Dân số tối thiểu', 'Minimum population')}</div>
            <InputNumber
              min={0}
              step={1000}
              style={{ width: '100%' }}
              value={danSoMin}
              formatter={thousand}
              parser={unthousand}
              onChange={(v) => setDanSoMin(v ?? 0)}
            />
            <Slider min={0} max={100000} step={1000} value={danSoMin} onChange={setDanSoMin} />
            <Button size="small" onClick={() => { setLoai('Phường'); setDanSoMin(30000); }}>
              {tr('Phường trên 30.000 dân', 'Wards over 30,000 people')}
            </Button>
          </div>
          <div>
            <div>{tr('Mật độ tối thiểu (người/km²)', 'Minimum density (people/km²)')}</div>
            <InputNumber
              min={0}
              step={500}
              style={{ width: '100%' }}
              value={matDoMin}
              formatter={thousand}
              parser={unthousand}
              onChange={(v) => setMatDoMin(v ?? 0)}
            />
            <Slider min={0} max={50000} step={500} value={matDoMin} onChange={setMatDoMin} />
          </div>
          <Checkbox checked={noPost} onChange={(e) => setNoPost(e.target.checked)}>
            {tr('Chỉ xã/phường chưa có bưu cục', 'Only communes/wards without a post office')}
          </Checkbox>
          <div style={{ display: 'flex', gap: 8 }}>
            <Button type="primary" icon={<FilterOutlined />} loading={fLoading} onClick={runFilter}>{tr('Lọc', 'Filter')}</Button>
            <Button onClick={resetFilter}>{tr('Xóa lọc', 'Clear')}</Button>
          </div>
          {fMsg && <Typography.Text type="secondary">{tx(fMsg)}</Typography.Text>}
          {fResults && fResults.length > 0 && (
            <>
              <Typography.Text strong>{tr(`${fResults.length} xã/phường phù hợp (viền cam trên bản đồ)`, `${fResults.length} matching communes/wards (orange outline on the map)`)}</Typography.Text>
              {fPicked && <InfoPanel />}
              {fResults.map((r) => (
                <button
                  key={r.ma}
                  type="button"
                  className={r.ma === fPicked ? 'ml-pick is-active' : 'ml-pick'}
                  onClick={() => { setFPicked(r.ma); setChosen(null); focusWard(r.ma); }}
                >
                  {r.loai && <Tag color={r.loai === 'Phường' ? 'geekblue' : 'green'}>{loaiDonVi(lang, r.loai)}</Tag>}
                  <strong>{r.ten}</strong>
                  <div className="ml-pick-meta">
                    {tr('Dân số', 'Population')}: {fmtNumber(r.dan_so)} · {tr('Mật độ', 'Density')}: {fmtNumber(r.mat_do, 1)}
                  </div>
                </button>
              ))}
            </>
          )}
        </div>
      </Card>
    </div>
  );
}