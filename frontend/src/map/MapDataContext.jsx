import {
  useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState,
} from 'react';
import wemapgl from 'wemap-gl-js';
import { useMap } from './useMap';
import { MapDataCtx, METRICS, PILOT_PROVINCE } from './useMapData';
import { api } from '../api/client';
import {
  IDS, initLayers, setProvinces, setWards, clearWards, setPois, setPoiTypes, setPoiVisible,
  setHover, setMatch, setLayerVisible, applyChoropleth, resetFill, fitToBbox,
} from './layers';
import { bboxOf, computeBreaks } from '../utils/geo';
import { POI_LABEL, POI_MIN_ZOOM, POI_TYPES } from './poi';
import { escapeHtml, fmtNumber } from '../utils/format';
import { useLang } from '../i18n/useLang';
import { term } from '../i18n/terms';

// Trạng thái và thao tác chung của bản đồ, dùng cho mọi màn hình (Bản đồ, Tìm kiếm...).
// Nhờ vậy lớp, màu, điểm bán và vùng đang chọn giữ nguyên khi chuyển màn hình.
// Hook useMapData() và hằng số METRICS, PILOT_PROVINCE nằm ở ./useMapData.js.

export function MapDataProvider({ children }) {
  const { map } = useMap();
  // Thông báo lưu cả hai bản [vi, en]; màn hình hiện theo ngôn ngữ đang chọn (tx).
  // Popup trên bản đồ là HTML dựng lúc bấm nên đọc ngôn ngữ qua ref.
  const { lang } = useLang();
  const langRef = useRef(lang);
  useLayoutEffect(() => { langRef.current = lang; });
  const [provinceFc, setProvinceFc] = useState(null);
  const [wardFc, setWardFc] = useState(null);
  const [selectedProvince, setSelectedProvince] = useState(null);
  const [selected, setSelected] = useState(null); // { ma, cap, ten }
  // Thống kê của vùng đang chọn, gắn với mã đã tải: { ma, data }
  const [statsOf, setStatsOf] = useState({ ma: null, data: null });
  // Danh sách tỉnh cho ô chọn, tải độc lập với bản đồ (BUG-G3-08)
  const [provinceList, setProvinceList] = useState([]);
  const [error, setError] = useState('');
  const [wardMsg, setWardMsg] = useState('');
  const [layers, setLayers] = useState({ provinces: true, wards: true, poi: false });
  const [metric, setMetric] = useState('none'); // 'none' | 'dan_so' | 'mat_do'
  const [poiTypes, setPoiTypesState] = useState(POI_TYPES.map((t) => t.code));
  const [poiInfo, setPoiInfo] = useState({ count: 0, hint: '' });

  const provinceRef = useRef(null);
  const wardRef = useRef(null);
  const wardsOfRef = useRef(null); // mã tỉnh của lớp xã/phường đang nạp
  const layersRef = useRef(layers);
  const metricRef = useRef(metric);
  const poiTypesRef = useRef(poiTypes);
  const poiFcRef = useRef(null);
  const popupRef = useRef(null);
  const pendingProvinceRef = useRef(null); // mã tỉnh chọn lúc bản đồ chưa sẵn sàng

  // Điểm chia bậc màu cho từng cấp
  const breaks = useMemo(() => {
    const calc = (fc) => (metric === 'none' || !fc
      ? null
      : computeBreaks(fc.features.map((f) => f.properties[metric]), 5));
    return { provinces: calc(provinceFc), wards: calc(wardFc) };
  }, [metric, provinceFc, wardFc]);
  const breaksRef = useRef(breaks);

  // Đồng bộ ref sau mỗi lần render (handler của bản đồ đọc giá trị mới nhất qua ref).
  // Chạy trước các useEffect bên dưới nên effect luôn thấy giá trị mới.
  useLayoutEffect(() => {
    provinceRef.current = provinceFc;
    wardRef.current = wardFc;
    layersRef.current = layers;
    metricRef.current = metric;
    poiTypesRef.current = poiTypes;
    breaksRef.current = breaks;
  });

  const legend = useMemo(() => {
    if (metric === 'none') return null;
    const level = layers.wards && wardFc ? 'wards' : 'provinces';
    const b = breaks[level];
    if (!b) return null;
    return { metric, level, breaks: b, title: METRICS[metric].label, unit: METRICS[metric].unit };
  }, [metric, layers.wards, wardFc, breaks]);

  // Ô chọn tỉnh: ưu tiên ranh giới đã nạp lên bản đồ; chưa có bản đồ (thiếu token, WeMap lỗi)
  // thì dùng danh sách /api/provinces để Tìm kiếm & Lọc vẫn hiện đúng tên tỉnh.
  const provinceOptions = useMemo(() => {
    const rows = provinceFc
      ? provinceFc.features.map((f) => f.properties)
      : provinceList;
    return rows
      .map((p) => ({ value: p.ma_tinh, label: p.ten }))
      .sort((a, b) => a.label.localeCompare(b.label, 'vi'));
  }, [provinceFc, provinceList]);

  const stats = selected && statsOf.ma === selected.ma ? statsOf.data : null;
  const statsLoading = !!selected && statsOf.ma !== selected.ma;

  const closePopup = useCallback(() => {
    popupRef.current?.remove();
    popupRef.current = null;
  }, []);

  const applyFillStyle = useCallback((m) => {
    ['provinces', 'wards'].forEach((which) => {
      const b = breaksRef.current[which];
      if (metricRef.current === 'none' || !b) resetFill(m, which);
      else applyChoropleth(m, which, metricRef.current, b);
    });
  }, []);

  // Nạp lớp xã/phường của một tỉnh (dùng lại nếu đã nạp)
  const ensureWards = useCallback(async (maTinh) => {
    if (!map) return null;
    if (wardsOfRef.current === maTinh && wardRef.current) return wardRef.current;
    try {
      const fc = await api.geoWards(maTinh);
      const n = fc?.features?.length ?? 0;
      if (n) {
        wardsOfRef.current = maTinh;
        setWards(map, fc);
        setWardFc(fc);
        setWardMsg([`${n} xã/phường`, `${n} communes/wards`]);
        return fc;
      }
    } catch (e) {
      console.warn(e.message);
    }
    wardsOfRef.current = null;
    clearWards(map);
    setWardFc(null);
    setWardMsg(['Chưa có dữ liệu cấp xã cho tỉnh này', 'No commune-level data for this province yet']);
    return null;
  }, [map]);

  // Chọn tỉnh: zoom theo khung bao, hiện thông tin, nạp xã/phường
  const selectProvince = useCallback(async (maTinh) => {
    const f = provinceRef.current?.features.find((x) => x.properties.ma_tinh === maTinh);
    setSelectedProvince(maTinh);
    setSelected({ ma: maTinh, cap: 'tinh', ten: f?.properties.ten });
    if (!map || !f) {
      // Bản đồ/ranh giới chưa sẵn sàng (WeMap đang tải): nhớ lại, áp dụng khi sẵn sàng (BUG-G3-10)
      pendingProvinceRef.current = maTinh;
      return null;
    }
    pendingProvinceRef.current = null;
    const bb = bboxOf(f.geometry);
    if (bb) fitToBbox(map, bb);
    return ensureWards(maTinh);
  }, [map, ensureWards]);

  // Tỉnh được chọn trước khi bản đồ sẵn sàng: zoom và nạp xã/phường khi đã có bản đồ + ranh giới
  useEffect(() => {
    const maTinh = pendingProvinceRef.current;
    if (!maTinh || !map || !provinceFc) return;
    pendingProvinceRef.current = null;
    const f = provinceFc.features.find((x) => x.properties.ma_tinh === maTinh);
    const bb = f ? bboxOf(f.geometry) : null;
    if (bb) fitToBbox(map, bb);
    ensureWards(maTinh);
  }, [map, provinceFc, ensureWards]);

  // Bay tới một xã/phường (từ kết quả lọc) và viền cam
  const focusWard = useCallback(async (maXa, maTinh) => {
    if (!map) return;
    const fc = await ensureWards(maTinh ?? PILOT_PROVINCE);
    const f = fc?.features.find((x) => x.properties.ma_xa === maXa);
    if (maTinh) setSelectedProvince(maTinh);
    setSelected({ ma: maXa, cap: 'xa', ten: f?.properties.ten });
    if (f) {
      const bb = bboxOf(f.geometry);
      if (bb) fitToBbox(map, bb, { maxZoom: 14 });
      setMatch(map, [maXa]);
    }
  }, [map, ensureWards]);

  // Bay tới một kết quả của /api/search: { ma, cap, ten, ma_tinh?, bbox }
  const focusArea = useCallback(async (item) => {
    if (!map) return;
    if (item.cap === 'tinh') {
      await selectProvince(item.ma);
      return;
    }
    if (item.bbox) fitToBbox(map, item.bbox, { maxZoom: 14 });
    setSelected({ ma: item.ma, cap: 'xa', ten: item.ten });
    // /api/search chưa trả mã tỉnh: tạm dùng tỉnh thí điểm để vẽ viền
    const fc = await ensureWards(item.ma_tinh ?? PILOT_PROVINCE);
    if (fc?.features.some((x) => x.properties.ma_xa === item.ma)) setMatch(map, [item.ma]);
  }, [map, selectProvince, ensureWards]);

  // Viền cam cho danh sách xã/phường (kết quả lọc); maTinh để nạp lớp và zoom
  const highlightWards = useCallback(async (maTinh, codes) => {
    if (!map) return;
    if (maTinh && codes.length) {
      const f = provinceRef.current?.features.find((x) => x.properties.ma_tinh === maTinh);
      const bb = f ? bboxOf(f.geometry) : null;
      if (bb) fitToBbox(map, bb);
      await ensureWards(maTinh);
    }
    setMatch(map, codes);
  }, [map, ensureWards]);

  const clearSelection = useCallback(() => {
    pendingProvinceRef.current = null;
    setSelectedProvince(null);
    setSelected(null);
    setWardMsg('');
    wardsOfRef.current = null;
    setWardFc(null);
    if (map) clearWards(map);
    closePopup();
  }, [map, closePopup]);

  const setLayer = useCallback((key, value) => {
    // Bật lại lớp điểm bán: xóa số liệu cũ, chờ lần tải mới
    if (key === 'poi') setPoiInfo({ count: 0, hint: value ? ['Đang tải điểm bán...', 'Loading retail points...'] : '' });
    setLayers((s) => ({ ...s, [key]: value }));
  }, []);

  // Sự kiện trên bản đồ: bấm (popup + thông tin), di chuột (viền đậm)
  useEffect(() => {
    if (!map) return undefined;
    initLayers(map);

    const under = (e, ids) => {
      const present = ids.filter((id) => map.getLayer(id));
      return present.length > 0 && map.queryRenderedFeatures(e.point, { layers: present }).length > 0;
    };

    const showPopup = (lngLat, html) => {
      if (!wemapgl.Popup) return;
      closePopup();
      popupRef.current = new wemapgl.Popup({ closeButton: true }).setLngLat(lngLat).setHTML(html).addTo(map);
    };
    const areaHtml = (p, code) => {
      const en = langRef.current === 'en';
      return `<strong>${escapeHtml(p.ten)}</strong><br/>`
        + `${en ? 'Code' : 'Mã'}: ${escapeHtml(code)}<br/>`
        + `${en ? 'Population' : 'Dân số'}: ${escapeHtml(fmtNumber(p.dan_so))}<br/>`
        + `${en ? 'Density' : 'Mật độ'}: ${escapeHtml(fmtNumber(p.mat_do, 1))}${p.mat_do != null ? (en ? ' people/km²' : ' người/km²') : ''}`;
    };

    const onProvinceClick = (e) => {
      if (under(e, [IDS.wards.fill, IDS.pois.circle])) return;
      const f = e.features?.[0];
      if (!f) return;
      showPopup(e.lngLat, areaHtml(f.properties, f.properties.ma_tinh));
      selectProvince(f.properties.ma_tinh);
    };
    const onWardClick = (e) => {
      if (under(e, [IDS.pois.circle])) return;
      const f = e.features?.[0];
      if (!f) return;
      showPopup(e.lngLat, areaHtml(f.properties, f.properties.ma_xa));
      setSelected({ ma: f.properties.ma_xa, cap: 'xa', ten: f.properties.ten });
    };
    const onPoiClick = (e) => {
      const f = e.features?.[0];
      if (!f) return;
      const loai = f.properties.loai;
      const en = langRef.current === 'en';
      showPopup(e.lngLat, `<strong>${escapeHtml(f.properties.ten || (en ? 'Unnamed' : 'Chưa có tên'))}</strong><br/>`
        + `${en ? 'Type' : 'Loại'}: ${escapeHtml(term(langRef.current, 'poi', loai, POI_LABEL[loai] ?? loai ?? ''))}`);
    };

    const onProvinceMove = (e) => {
      if (under(e, [IDS.wards.fill, IDS.pois.circle])) { setHover(map, 'provinces', null); return; }
      map.getCanvas().style.cursor = 'pointer';
      const p = e.features?.[0]?.properties;
      if (p) setHover(map, 'provinces', p.ma_tinh);
    };
    const onWardMove = (e) => {
      if (under(e, [IDS.pois.circle])) { setHover(map, 'wards', null); return; }
      map.getCanvas().style.cursor = 'pointer';
      const p = e.features?.[0]?.properties;
      if (p) setHover(map, 'wards', p.ma_xa);
    };
    const onPoiMove = () => { map.getCanvas().style.cursor = 'pointer'; };
    const onProvinceLeave = () => { map.getCanvas().style.cursor = ''; setHover(map, 'provinces', null); };
    const onWardLeave = () => { map.getCanvas().style.cursor = ''; setHover(map, 'wards', null); };
    const onPoiLeave = () => { map.getCanvas().style.cursor = ''; };

    // Đổi kiểu bản đồ (WeStyleSelector) xóa lớp tự thêm -> dựng lại đầy đủ
    const restore = () => {
      initLayers(map);
      if (provinceRef.current) setProvinces(map, provinceRef.current);
      if (wardRef.current) setWards(map, wardRef.current);
      if (poiFcRef.current) setPois(map, poiFcRef.current);
      setPoiTypes(map, poiTypesRef.current);
      setLayerVisible(map, 'provinces', layersRef.current.provinces);
      setLayerVisible(map, 'wards', layersRef.current.wards);
      setPoiVisible(map, layersRef.current.poi);
      applyFillStyle(map);
    };

    map.on('click', IDS.provinces.fill, onProvinceClick);
    map.on('click', IDS.wards.fill, onWardClick);
    map.on('click', IDS.pois.circle, onPoiClick);
    map.on('mousemove', IDS.provinces.fill, onProvinceMove);
    map.on('mousemove', IDS.wards.fill, onWardMove);
    map.on('mousemove', IDS.pois.circle, onPoiMove);
    map.on('mouseleave', IDS.provinces.fill, onProvinceLeave);
    map.on('mouseleave', IDS.wards.fill, onWardLeave);
    map.on('mouseleave', IDS.pois.circle, onPoiLeave);
    map.on('style.load', restore);

    return () => {
      map.off('click', IDS.provinces.fill, onProvinceClick);
      map.off('click', IDS.wards.fill, onWardClick);
      map.off('click', IDS.pois.circle, onPoiClick);
      map.off('mousemove', IDS.provinces.fill, onProvinceMove);
      map.off('mousemove', IDS.wards.fill, onWardMove);
      map.off('mousemove', IDS.pois.circle, onPoiMove);
      map.off('mouseleave', IDS.provinces.fill, onProvinceLeave);
      map.off('mouseleave', IDS.wards.fill, onWardLeave);
      map.off('mouseleave', IDS.pois.circle, onPoiLeave);
      map.off('style.load', restore);
      map.getCanvas().style.cursor = '';
      closePopup();
    };
  }, [map, selectProvince, closePopup, applyFillStyle]);

  // Tải ranh giới tỉnh từ API (một lần khi có bản đồ)
  useEffect(() => {
    if (!map) return undefined;
    let cancelled = false;
    api.geoProvinces()
      .then((fc) => {
        if (cancelled) return;
        setProvinces(map, fc);
        setProvinceFc(fc);
        setError('');
      })
      .catch((e) => {
        if (cancelled) return;
        setError([
          `Không tải được ranh giới tỉnh (${e.message}). Kiểm tra backend đang chạy ở cổng 8000, hoặc đặt VITE_USE_MOCK=true trong frontend/.env để dùng dữ liệu giả.`,
          `Could not load province boundaries (${e.message}). Check that the backend is running on port 8000, or set VITE_USE_MOCK=true in frontend/.env to use mock data.`,
        ]);
      });
    return () => { cancelled = true; };
  }, [map]);

  // Danh sách tỉnh cho ô chọn (không phụ thuộc bản đồ)
  useEffect(() => {
    let cancelled = false;
    api.provinces()
      .then((rows) => { if (!cancelled) setProvinceList(Array.isArray(rows) ? rows : []); })
      .catch((e) => console.warn(e.message));
    return () => { cancelled = true; };
  }, []);

  // Thống kê của vùng đang chọn. Đang tải = mã đã tải khác mã đang chọn (tính ở trên).
  useEffect(() => {
    if (!selected) return undefined;
    let cancelled = false;
    const ma = selected.ma;
    api.statistics(ma)
      .then((d) => { if (!cancelled) setStatsOf({ ma, data: d }); })
      .catch((e) => {
        console.warn(e.message);
        if (!cancelled) setStatsOf({ ma, data: null });
      });
    return () => { cancelled = true; };
  }, [selected]);

  // Bật/tắt lớp
  useEffect(() => {
    if (!map) return;
    setLayerVisible(map, 'provinces', layers.provinces);
    setLayerVisible(map, 'wards', layers.wards);
    setPoiVisible(map, layers.poi);
  }, [map, layers]);

  // Tô màu theo chỉ tiêu
  useEffect(() => {
    if (map) applyFillStyle(map);
  }, [map, breaks, applyFillStyle]);

  // Lọc điểm bán theo loại
  useEffect(() => {
    if (map) setPoiTypes(map, poiTypes);
  }, [map, poiTypes]);

  // Tải điểm bán theo khung nhìn khi bật lớp (sau mỗi lần kéo/zoom)
  useEffect(() => {
    if (!map) return undefined;
    if (!layers.poi) {
      setPois(map, null);
      poiFcRef.current = null;
      return undefined;
    }
    let seq = 0;
    const load = async () => {
      if (map.getZoom() < POI_MIN_ZOOM) {
        seq += 1;
        setPois(map, null);
        poiFcRef.current = null;
        setPoiInfo({ count: 0, hint: [`Phóng to (mức zoom từ ${POI_MIN_ZOOM}) để xem điểm bán`, `Zoom in (level ${POI_MIN_ZOOM}+) to see retail points`] });
        return;
      }
      seq += 1;
      const mine = seq;
      const b = map.getBounds();
      try {
        const fc = await api.pois([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]);
        if (mine !== seq) return;
        poiFcRef.current = fc;
        setPois(map, fc);
        setPoiInfo({ count: fc.features.length, hint: '' });
      } catch (e) {
        if (mine !== seq) return;
        setPoiInfo({ count: 0, hint: [`Không tải được điểm bán (${e.message})`, `Could not load retail points (${e.message})`] });
      }
    };
    load();
    map.on('moveend', load);
    return () => {
      seq += 1;
      map.off('moveend', load);
    };
  }, [map, layers.poi]);

  const value = {
    map, provinceFc, wardFc, provinceOptions, selectedProvince, selected, stats, statsLoading,
    error, wardMsg, layers, setLayer, metric, setMetric, poiTypes, setPoiTypes: setPoiTypesState,
    poiInfo, legend, selectProvince, focusArea, focusWard, highlightWards, clearSelection,
  };
  return <MapDataCtx.Provider value={value}>{children}</MapDataCtx.Provider>;
}