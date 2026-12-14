import { useEffect, useRef, useState } from 'react';
import wemapgl from 'wemap-gl-js';
import {
  Button, Card, Checkbox, Input, InputNumber, Radio, Select, Slider, Tag, Typography,
} from 'antd';
import { EnvironmentOutlined, FilterOutlined, SearchOutlined } from '@ant-design/icons';
import { api } from '../../api/client';
import InfoPanel from '../../components/InfoPanel';
import PageHeader from '../../components/PageHeader';
import { useMapData } from '../../map/useMapData';
import { useDebounced } from '../../utils/hooks';
import { fmtNumber, normalizeText } from '../../utils/format';

const col = { display: 'flex', flexDirection: 'column', gap: 8 };
const thousand = (v) => String(v ?? '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const unthousand = (v) => Number(String(v ?? '').replace(/\./g, '')) || 0;

export default function TimKiem() {
  const {
    map, provinceOptions, focusArea, focusWard, highlightWards,
  } = useMapData();

  // --- Tìm tên tỉnh/xã (có dấu và không dấu), gợi ý sau 300 ms ngừng gõ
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
    focusArea(r);
  };

  useEffect(() => {
    if (term.length < 2) return undefined;
    let cancelled = false;
    api.search(term)
      .then((r) => {
        if (!cancelled) setFound({ term, items: r, msg: r.length ? '' : 'Không tìm thấy kết quả' });
      })
      .catch((e) => {
        if (!cancelled) setFound({ term, items: [], msg: `Không tìm kiếm được (${e.message})` });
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
      setAddrErr('Bản đồ chưa sẵn sàng (kiểm tra token WeMap).');
      return;
    }
    if (!wemapgl.WeGeocoder) {
      setAddrErr('Thư viện WeMap không có WeGeocoder (kiểm tra phiên bản wemap-gl-js).');
      return;
    }
    try {
      // wemap-gl-js 0.0.4 không có provider mặc định: thiếu dòng này thì mọi lần gõ đều lỗi
      // "Cannot read properties of undefined (reading 'search')". Dùng geocode v1 vì
      // v2/geocode-2 trả 404/400 với token của nhóm (kiểm tra 14/12/2026).
      const ctrl = new wemapgl.WeGeocoder({
        placeholder: 'Nhập địa chỉ...',
        provider: wemapgl.weGeoCoderProvider({ version: 1, apiKey: import.meta.env.VITE_WEMAP_TOKEN }),
        language: 'vi',
        limit: 8,
      });
      map.addControl(ctrl, 'top-right');
      geocoderRef.current = { map, ctrl };
      setAddrErr('');
      setAddrOn(true);
    } catch (e) {
      setAddrErr(`Không bật được WeGeocoder: ${e.message}`);
    }
  };

  // Rời màn hình Tìm kiếm hoặc bản đồ bị tạo lại: gỡ ô tìm địa chỉ
  useEffect(() => () => removeGeocoder(), [map]);

  // --- Bộ lọc xã/phường
  const [maTinh, setMaTinh] = useState('01');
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
        ma_tinh: maTinh, loai, dan_so_min: danSoMin, mat_do_min: matDoMin, chua_co_buu_cuc: noPost,
      });
      const sorted = [...res].sort((a, b) => (b.dan_so ?? -1) - (a.dan_so ?? -1));
      setFResults(sorted);
      if (!sorted.length) setFMsg('Không có xã/phường phù hợp');
      await highlightWards(maTinh, sorted.map((x) => x.ma));
    } catch (e) {
      setFResults(null);
      setFMsg(`Không lọc được (${e.message})`);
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
        title="Tìm kiếm & Lọc"
        sub="Tìm nhanh một tỉnh, xã/phường, hoặc lọc ra những nơi đủ đông dân, đủ mật độ để mở điểm bán."
      />

      <Card size="small" title={<><SearchOutlined /> Tìm tỉnh, xã/phường</>}>
        <div style={col}>
          <Input
            allowClear
            placeholder="Gõ tên, có dấu hoặc không dấu (vd: ba dinh)"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onPressEnter={() => { if (!picked && !searching && results[0]) pick(results[0]); }}
          />
          {!picked && searching && <Typography.Text type="secondary">Đang tìm...</Typography.Text>}
          {!picked && searchMsg && <Typography.Text type="secondary">{searchMsg}</Typography.Text>}
          {!picked && results.length > 0 && (
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>Bấm vào một kết quả (hoặc Enter để chọn kết quả đầu tiên)</Typography.Text>
          )}
          {!picked && results.map((r) => (
            <button key={`${r.cap}-${r.ma}`} type="button" className="ml-pick" onClick={() => pick(r)}>
              <Tag color={r.cap === 'tinh' ? 'blue' : 'green'}>{r.cap === 'tinh' ? 'Tỉnh' : 'Xã/phường'}</Tag>
              <strong>{r.ten}</strong>
              {r.cap === 'xa' && r.ten_tinh && <span style={{ color: '#8c8c8c' }}>, {r.ten_tinh}</span>}
            </button>
          ))}
          <Button icon={<EnvironmentOutlined />} onClick={toggleAddress}>
            {addrOn ? 'Ẩn ô tìm địa chỉ' : 'Tìm địa chỉ'}
          </Button>
          {addrOn && <Typography.Text type="secondary">Ô tìm địa chỉ nằm ở góc trên bên phải bản đồ.</Typography.Text>}
          {addrErr && <Typography.Text type="danger">{addrErr}</Typography.Text>}
        </div>
      </Card>

      {picked && <InfoPanel />}

      <Card size="small" title={<><FilterOutlined /> Lọc xã/phường</>}>
        <div style={col}>
          <Select
            showSearch
            options={provinceOptions}
            value={maTinh}
            onChange={setMaTinh}
            placeholder="Chọn tỉnh"
            filterOption={(input, option) => normalizeText(option.label).includes(normalizeText(input))}
          />
          <div>
            <div style={{ marginBottom: 4 }}>Loại đơn vị</div>
            <Radio.Group
              size="small"
              optionType="button"
              buttonStyle="solid"
              value={loai}
              onChange={(e) => setLoai(e.target.value)}
              options={[
                { label: 'Tất cả', value: '' },
                { label: 'Phường', value: 'Phường' },
                { label: 'Xã', value: 'Xã' },
              ]}
            />
          </div>
          <div>
            <div>Dân số tối thiểu</div>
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
              Phường trên 30.000 dân
            </Button>
          </div>
          <div>
            <div>Mật độ tối thiểu (người/km²)</div>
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
            Chỉ xã/phường chưa có bưu cục
          </Checkbox>
          <div style={{ display: 'flex', gap: 8 }}>
            <Button type="primary" icon={<FilterOutlined />} loading={fLoading} onClick={runFilter}>Lọc</Button>
            <Button onClick={resetFilter}>Xóa lọc</Button>
          </div>
          {fMsg && <Typography.Text type="secondary">{fMsg}</Typography.Text>}
          {fResults && fResults.length > 0 && (
            <>
              <Typography.Text strong>{fResults.length} xã/phường phù hợp (viền cam trên bản đồ)</Typography.Text>
              {fPicked && <InfoPanel />}
              {fResults.map((r) => (
                <button
                  key={r.ma}
                  type="button"
                  className={r.ma === fPicked ? 'ml-pick is-active' : 'ml-pick'}
                  onClick={() => { setFPicked(r.ma); setChosen(null); focusWard(r.ma, maTinh); }}
                >
                  {r.loai && <Tag color={r.loai === 'Phường' ? 'geekblue' : 'green'}>{r.loai}</Tag>}
                  <strong>{r.ten}</strong>
                  <div className="ml-pick-meta">
                    Dân số: {fmtNumber(r.dan_so)} · Mật độ: {fmtNumber(r.mat_do, 1)}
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