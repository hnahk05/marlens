import {
  useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState,
} from 'react';
import wemapgl from 'wemap-gl-js';
import { useMap } from './useMap';
import { CITY, MapDataCtx, METRICS } from './useMapData';
import { api } from '../api/client';
import {
  IDS, initLayers, setProvinces, setWards, clearWards, setPois, setPoiTypes, setPoiVisible,
  setHover, setMatch, setLayerVisible, applyChoropleth, resetFill, fitToBbox,
} from './layers';
import {
  COMPANIES, COMPANY_GROUPS, ROAD_GROUPS, ROADS, roadTypeName, setCompanies, setRoadMatch, setRoadsVisible,
} from './overlays';
import { bboxOf, computeBreaks, mainBboxOf } from '../utils/geo';
import { POI_LABEL, POI_MIN_ZOOM, POI_TYPES } from './poi';
import { clearHeat, showHeat } from './heat';
import { escapeHtml, fmtNumber } from '../utils/format';
import { useLang } from '../i18n/useLang';
import { term } from '../i18n/terms';

// Trạng thái và thao tác chung của bản đồ, dùng cho mọi màn hình (Bản đồ, Tìm kiếm...).
// Nhờ vậy lớp, màu, điểm POI và vùng đang chọn giữ nguyên khi chuyển màn hình.
// Hook useMapData() và hằng số METRICS, CITY nằm ở ./useMapData.js.

// Các lớp điểm và đường nằm trên lớp xã/phường: bấm trúng chúng thì không tính là bấm vào xã
const ABOVE_AREAS = [IDS.pois.circle, COMPANIES.cluster, COMPANIES.point, ...ROADS.layers];
// Lớp nhiệt của điểm POI (chế độ "Bản đồ nhiệt" trong bảng lớp)
const POI_HEAT = 'pois-heat';
const poiFilter = (types) => ['match', ['get', 'loai'], types.length ? types : ['__none__'], true, false];
const ROAD_KIND = Object.fromEntries(ROAD_GROUPS.map((g) => [g.code, [g.label, g.en]]));
const COMPANY_KIND = Object.fromEntries(COMPANY_GROUPS.map((g) => [g.code, [g.label, g.en]]));

// Dựng popup dạng thẻ: dòng đầu là tiêu đề, các dòng "Nhãn: giá trị" thành hai cột.
// Đầu vào là HTML đã escape, các dòng cách nhau bằng <br/>.
function popupLayout(html) {
  const [title, ...lines] = html.split(/<br\s*\/?>/);
  const rows = lines.map((line) => {
    const i = line.indexOf(': ');
    if (i > 0 && !line.slice(0, i).includes('<')) {
      return `<div><dt>${line.slice(0, i)}</dt><dd>${line.slice(i + 2)}</dd></div>`;
    }
    return `<div class="ml-pop-line">${line}</div>`;
  }).join('');
  return `<div class="ml-pop"><div class="ml-pop-title">${title}</div>${rows ? `<dl>${rows}</dl>` : ''}</div>`;
}

export function MapDataProvider({ children }) {
  const { map } = useMap();
  // Thông báo lưu cả hai bản [vi, en]; màn hình hiện theo ngôn ngữ đang chọn (tx).
  // Popup trên bản đồ là HTML dựng lúc bấm nên đọc ngôn ngữ qua ref.
  const { lang } = useLang();
  const langRef = useRef(lang);
  useLayoutEffect(() => { langRef.current = lang; });
  const [provinceFc, setProvinceFc] = useState(null);
  const [wardFc, setWardFc] = useState(null);
  const [selected, setSelected] = useState(null); // { ma, cap, ten }
  // Thống kê của vùng đang chọn, gắn với mã đã tải: { ma, data }
  const [statsOf, setStatsOf] = useState({ ma: null, data: null });
  const [error, setError] = useState('');
  const [layers, setLayers] = useState({ provinces: true, wards: true, roads: true, poi: false, companies: false });
  const [metricChoice, setMetric] = useState('dan_so'); // lớp dân số: 'none' (tắt) | 'dan_so' | 'mat_do'
  // Bản đồ đang hiện điểm MPI thì tạm ẩn lớp dân số, tránh hai lớp tô màu chồng lên nhau
  const [fillHeld, holdFill] = useState(false);
  const metric = fillHeld ? 'none' : metricChoice;
  const [poiTypes, setPoiTypesState] = useState(POI_TYPES.map((t) => t.code));
  const [poiInfo, setPoiInfo] = useState({ count: 0, hint: '' });
  // 'diem': chấm tròn trong khung nhìn (từ mức zoom POI_MIN_ZOOM); 'nhiet': bản đồ nhiệt toàn thành phố
  const [poiMode, setPoiMode] = useState('diem');
  const [poiAll, setPoiAll] = useState(null); // toàn bộ POI, tải một lần khi bật bản đồ nhiệt
  const [poiAllMsg, setPoiAllMsg] = useState('');
  const [roadGroups, setRoadGroups] = useState(ROAD_GROUPS.map((g) => g.code));
  const [companyGroups, setCompanyGroups] = useState(COMPANY_GROUPS.map((g) => g.code));
  const [companyFc, setCompanyFc] = useState(null);
  const [companyMsg, setCompanyMsg] = useState('');
  const [cityStats, setCityStats] = useState({}); // { so_poi, so_cong_ty, km_duong } của cả thành phố

  const provinceRef = useRef(null);
  const wardRef = useRef(null);
  const wardsOfRef = useRef(null); // mã tỉnh của lớp xã/phường đang nạp
  const layersRef = useRef(layers);
  const metricRef = useRef(metric);
  const poiTypesRef = useRef(poiTypes);
  const roadGroupsRef = useRef(roadGroups);
  const companyGroupsRef = useRef(companyGroups);
  const companyFcRef = useRef(companyFc);
  const roadMatchRef = useRef(null);
  const heatRef = useRef({ on: false, fc: null, types: [] });
  const poiFcRef = useRef(null);
  const popupRef = useRef(null);
  const pendingProvinceRef = useRef(null); // mã tỉnh chọn lúc bản đồ chưa sẵn sàng
  // Chế độ chọn điểm (màn Vùng phục vụ): bấm bản đồ chỉ gọi hàm này, không mở popup hay chọn xã
  const pickerRef = useRef(null);

  // Điểm chia bậc màu của lớp dân số theo xã/phường
  const breaks = useMemo(() => (metric === 'none' || !wardFc
    ? null
    : computeBreaks(wardFc.features.map((f) => f.properties[metric]), 5)), [metric, wardFc]);
  const breaksRef = useRef(breaks);

  // Đồng bộ ref sau mỗi lần render (handler của bản đồ đọc giá trị mới nhất qua ref).
  // Chạy trước các useEffect bên dưới nên effect luôn thấy giá trị mới.
  useLayoutEffect(() => {
    provinceRef.current = provinceFc;
    wardRef.current = wardFc;
    layersRef.current = layers;
    metricRef.current = metric;
    poiTypesRef.current = poiTypes;
    roadGroupsRef.current = roadGroups;
    companyGroupsRef.current = companyGroups;
    companyFcRef.current = companyFc;
    breaksRef.current = breaks;
  });

  const legend = useMemo(() => {
    if (metric === 'none') return null;
    if (!breaks) return null;
    return { metric, breaks, title: METRICS[metric].label, unit: METRICS[metric].unit };
  }, [metric, breaks]);

  const wardOptions = useMemo(() => (wardFc?.features ?? [])
    .map((f) => ({ value: f.properties.ma_xa, label: `${f.properties.ten} (${f.properties.loai})`, ten: f.properties.ten }))
    .sort((x, y) => x.ten.localeCompare(y.ten, 'vi')), [wardFc]);

  const stats = selected && statsOf.ma === selected.ma ? statsOf.data : null;
  const statsLoading = !!selected && statsOf.ma !== selected.ma;

  const closePopup = useCallback(() => {
    popupRef.current?.remove();
    popupRef.current = null;
  }, []);

  const applyFillStyle = useCallback((m) => {
    const b = breaksRef.current;
    if (metricRef.current === 'none' || !b) resetFill(m, 'wards');
    else applyChoropleth(m, 'wards', metricRef.current, b);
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
        return fc;
      }
    } catch (e) {
      console.warn(e.message);
    }
    wardsOfRef.current = null;
    clearWards(map);
    setWardFc(null);
    return null;
  }, [map]);

  // Chọn tỉnh: zoom theo khung bao, hiện thông tin, nạp xã/phường
  const selectProvince = useCallback(async (maTinh) => {
    const f = provinceRef.current?.features.find((x) => x.properties.ma_tinh === maTinh);
    setSelected({ ma: maTinh, cap: 'tinh', ten: f?.properties.ten });
    if (!map || !f) {
      // Bản đồ/ranh giới chưa sẵn sàng (WeMap đang tải): nhớ lại, áp dụng khi sẵn sàng (BUG-G3-10)
      pendingProvinceRef.current = maTinh;
      return null;
    }
    pendingProvinceRef.current = null;
    const bb = mainBboxOf(f.geometry);
    if (bb) fitToBbox(map, bb);
    return ensureWards(maTinh);
  }, [map, ensureWards]);

  // Tỉnh được chọn trước khi bản đồ sẵn sàng: zoom và nạp xã/phường khi đã có bản đồ + ranh giới
  useEffect(() => {
    const maTinh = pendingProvinceRef.current;
    if (!maTinh || !map || !provinceFc) return;
    pendingProvinceRef.current = null;
    const f = provinceFc.features.find((x) => x.properties.ma_tinh === maTinh);
    const bb = f ? mainBboxOf(f.geometry) : null;
    if (bb) fitToBbox(map, bb);
    ensureWards(maTinh);
  }, [map, provinceFc, ensureWards]);

  // Bay tới một xã/phường (từ kết quả lọc) và viền cam
  const focusWard = useCallback(async (maXa, maTinh) => {
    if (!map) return;
    const fc = await ensureWards(maTinh ?? CITY);
    const f = fc?.features.find((x) => x.properties.ma_xa === maXa);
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
    const fc = await ensureWards(item.ma_tinh ?? CITY);
    if (fc?.features.some((x) => x.properties.ma_xa === item.ma)) setMatch(map, [item.ma]);
  }, [map, selectProvince, ensureWards]);

  // Viền cam cho danh sách xã/phường (kết quả lọc); maTinh để nạp lớp và zoom
  const highlightWards = useCallback(async (maTinh, codes) => {
    if (!map) return;
    if (maTinh && codes.length) {
      const f = provinceRef.current?.features.find((x) => x.properties.ma_tinh === maTinh);
      const bb = f ? mainBboxOf(f.geometry) : null;
      if (bb) fitToBbox(map, bb);
      await ensureWards(maTinh);
    }
    setMatch(map, codes);
  }, [map, ensureWards]);

  const showPopup = useCallback((lngLat, html) => {
    if (!map || !wemapgl.Popup) return;
    closePopup();
    popupRef.current = new wemapgl.Popup({ closeButton: true, maxWidth: '320px', className: 'ml-popup' })
      .setLngLat(lngLat).setHTML(popupLayout(html)).addTo(map);
  }, [map, closePopup]);

  // Bỏ chọn: quay về toàn thành phố
  const clearSelection = useCallback(() => {
    if (map) {
      setMatch(map, []);
      setRoadMatch(map, null);
    }
    roadMatchRef.current = null;
    closePopup();
    selectProvince(CITY);
  }, [map, closePopup, selectProvince]);

  // Bay tới một kết quả của /api/search/places (đường, POI, công ty)
  const focusPlace = useCallback((item) => {
    if (!map) return;
    const en = langRef.current === 'en';
    fitToBbox(map, item.bbox, { maxZoom: 16 });
    const isRoad = item.cap === 'duong';
    roadMatchRef.current = isRoad ? item.ten : null;
    setRoadMatch(map, roadMatchRef.current);
    closePopup();
    if (isRoad) {
      setLayers((s) => ({ ...s, roads: true }));
      return;
    }
    const dong = [item.dia_chi, item.ten_xa && `${en ? 'In' : 'Thuộc'}: ${item.ten_xa}`].filter(Boolean);
    showPopup([item.bbox[0], item.bbox[1]], [`<strong>${escapeHtml(item.ten)}</strong>`, ...dong.map(escapeHtml)].join('<br/>'));
  }, [map, closePopup, showPopup]);

  // fn(lngLat) khi bấm bản đồ; null để tắt. Con trỏ chuột đổi thành dấu chữ thập khi đang chọn.
  const setMapPicker = useCallback((fn) => {
    pickerRef.current = fn;
    if (map) map.getCanvas().style.cursor = fn ? 'crosshair' : '';
  }, [map]);

  const setLayer = useCallback((key, value) => {
    // Bật lại lớp điểm POI: xóa số liệu cũ, chờ lần tải mới
    if (key === 'poi') setPoiInfo({ count: 0, hint: value ? ['Đang tải điểm POI...', 'Loading POIs...'] : '' });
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

    const areaHtml = (p, code) => {
      const en = langRef.current === 'en';
      return `<strong>${escapeHtml(p.ten)}</strong><br/>`
        + `${en ? 'Code' : 'Mã'}: ${escapeHtml(code)}<br/>`
        + `${en ? 'Population' : 'Dân số'}: ${escapeHtml(fmtNumber(p.dan_so))}<br/>`
        + `${en ? 'Density' : 'Mật độ'}: ${escapeHtml(fmtNumber(p.mat_do, 1))}${p.mat_do != null ? (en ? ' people/km²' : ' người/km²') : ''}`;
    };

    const onProvinceClick = (e) => {
      if (pickerRef.current) return;
      if (under(e, [IDS.wards.fill, ...ABOVE_AREAS])) return;
      const f = e.features?.[0];
      if (!f) return;
      showPopup(e.lngLat, areaHtml(f.properties, f.properties.ma_tinh));
      selectProvince(f.properties.ma_tinh);
    };
    const onWardClick = (e) => {
      if (pickerRef.current) return;
      if (under(e, ABOVE_AREAS)) return;
      const f = e.features?.[0];
      if (!f) return;
      showPopup(e.lngLat, areaHtml(f.properties, f.properties.ma_xa));
      setSelected({ ma: f.properties.ma_xa, cap: 'xa', ten: f.properties.ten });
    };
    // Dòng phụ trong popup: địa chỉ, nguồn (nguồn chữ xám)
    const extraHtml = (p, en) => [
      p.dia_chi && `${en ? 'Address' : 'Địa chỉ'}: ${escapeHtml(p.dia_chi)}`,
      p.tin_cay != null && `${en ? 'Source confidence' : 'Độ tin cậy của nguồn'}: ${escapeHtml(fmtNumber(p.tin_cay * 100))}%`,
      p.nguon && `<span class="ml-pop-src">${en ? 'Source' : 'Nguồn'}: ${escapeHtml(p.nguon)}</span>`,
    ].filter(Boolean).map((x) => `<br/>${x}`).join('');
    const onCompanyClick = (e) => {
      if (pickerRef.current) return;
      const p = e.features?.[0]?.properties;
      if (!p) return;
      const en = langRef.current === 'en';
      const kind = COMPANY_KIND[p.nhom] ?? ['', ''];
      showPopup(e.lngLat, `<strong>${escapeHtml(p.ten)}</strong><br/>${en ? 'Sector' : 'Nhóm ngành'}: ${kind[en ? 1 : 0]}${extraHtml(p, en)}`);
    };
    const onClusterClick = (e) => {
      if (pickerRef.current) return;
      const f = e.features?.[0];
      if (!f) return;
      map.getSource(COMPANIES.source).getClusterExpansionZoom(f.properties.cluster_id, (err, zoom) => {
        if (!err) map.easeTo({ center: f.geometry.coordinates, zoom });
      });
    };
    const onRoadClick = (e) => {
      if (pickerRef.current) return;
      if (under(e, [IDS.pois.circle, COMPANIES.cluster, COMPANIES.point])) return;
      const p = e.features?.[0]?.properties;
      if (!p) return;
      const en = langRef.current === 'en';
      const kind = ROAD_KIND[p.nhom] ?? ['', ''];
      showPopup(e.lngLat, `<strong>${escapeHtml(p.ten || (en ? 'Unnamed road' : 'Đường chưa có tên'))}</strong><br/>`
        + `${escapeHtml(roadTypeName(p.loai, en))} · ${kind[en ? 1 : 0]}`
        + extraHtml({ nguon: `OpenStreetMap (highway=${p.loai})` }, en));
    };
    const onPoiClick = (e) => {
      if (pickerRef.current) return;
      if (under(e, [COMPANIES.cluster, COMPANIES.point])) return;
      const f = e.features?.[0];
      if (!f) return;
      const loai = f.properties.loai;
      const en = langRef.current === 'en';
      showPopup(e.lngLat, `<strong>${escapeHtml(f.properties.ten || (en ? 'Unnamed' : 'Chưa có tên'))}</strong><br/>`
        + `${en ? 'Type' : 'Loại'}: ${escapeHtml(term(langRef.current, 'poi', loai, POI_LABEL[loai] ?? loai ?? ''))}${extraHtml(f.properties, en)}`);
    };

    const onProvinceMove = (e) => {
      if (pickerRef.current) return;
      if (under(e, [IDS.wards.fill, ...ABOVE_AREAS])) { setHover(map, 'provinces', null); return; }
      map.getCanvas().style.cursor = 'pointer';
      const p = e.features?.[0]?.properties;
      if (p) setHover(map, 'provinces', p.ma_tinh);
    };
    const onWardMove = (e) => {
      if (pickerRef.current) return;
      if (under(e, ABOVE_AREAS)) { setHover(map, 'wards', null); return; }
      map.getCanvas().style.cursor = 'pointer';
      const p = e.features?.[0]?.properties;
      if (p) setHover(map, 'wards', p.ma_xa);
    };
    const idleCursor = () => (pickerRef.current ? 'crosshair' : '');
    const onPoiMove = () => { map.getCanvas().style.cursor = pickerRef.current ? 'crosshair' : 'pointer'; };
    const onProvinceLeave = () => { map.getCanvas().style.cursor = idleCursor(); setHover(map, 'provinces', null); };
    const onWardLeave = () => { map.getCanvas().style.cursor = idleCursor(); setHover(map, 'wards', null); };
    const onPoiLeave = () => { map.getCanvas().style.cursor = idleCursor(); };
    const onPick = (e) => { pickerRef.current?.(e.lngLat); };

    // Đổi kiểu bản đồ (WeStyleSelector) xóa lớp tự thêm -> dựng lại đầy đủ
    const restore = () => {
      initLayers(map);
      if (provinceRef.current) setProvinces(map, provinceRef.current);
      if (wardRef.current) setWards(map, wardRef.current);
      if (poiFcRef.current) setPois(map, poiFcRef.current);
      setPoiTypes(map, poiTypesRef.current);
      setLayerVisible(map, 'provinces', layersRef.current.provinces);
      setLayerVisible(map, 'wards', layersRef.current.wards, layersRef.current.wards || metricRef.current !== 'none');
      setPoiVisible(map, layersRef.current.poi);
      setRoadsVisible(map, layersRef.current.roads, roadGroupsRef.current);
      setRoadMatch(map, roadMatchRef.current);
      setCompanies(map, companyFcRef.current, layersRef.current.companies, companyGroupsRef.current);
      if (heatRef.current.on) showHeat(map, POI_HEAT, heatRef.current.fc, { filter: poiFilter(heatRef.current.types), before: IDS.pois.circle });
      applyFillStyle(map);
    };
    const pointer = [COMPANIES.cluster, COMPANIES.point, ...ROADS.layers];

    map.on('click', onPick);
    map.on('click', IDS.provinces.fill, onProvinceClick);
    map.on('click', IDS.wards.fill, onWardClick);
    map.on('click', IDS.pois.circle, onPoiClick);
    map.on('mousemove', IDS.provinces.fill, onProvinceMove);
    map.on('mousemove', IDS.wards.fill, onWardMove);
    map.on('mousemove', IDS.pois.circle, onPoiMove);
    map.on('mouseleave', IDS.provinces.fill, onProvinceLeave);
    map.on('mouseleave', IDS.wards.fill, onWardLeave);
    map.on('mouseleave', IDS.pois.circle, onPoiLeave);
    map.on('click', COMPANIES.point, onCompanyClick);
    map.on('click', COMPANIES.cluster, onClusterClick);
    ROADS.layers.forEach((id) => map.on('click', id, onRoadClick));
    pointer.forEach((id) => { map.on('mousemove', id, onPoiMove); map.on('mouseleave', id, onPoiLeave); });
    map.on('style.load', restore);

    return () => {
      map.off('click', onPick);
      map.off('click', IDS.provinces.fill, onProvinceClick);
      map.off('click', IDS.wards.fill, onWardClick);
      map.off('click', IDS.pois.circle, onPoiClick);
      map.off('mousemove', IDS.provinces.fill, onProvinceMove);
      map.off('mousemove', IDS.wards.fill, onWardMove);
      map.off('mousemove', IDS.pois.circle, onPoiMove);
      map.off('mouseleave', IDS.provinces.fill, onProvinceLeave);
      map.off('mouseleave', IDS.wards.fill, onWardLeave);
      map.off('mouseleave', IDS.pois.circle, onPoiLeave);
      map.off('click', COMPANIES.point, onCompanyClick);
      map.off('click', COMPANIES.cluster, onClusterClick);
      ROADS.layers.forEach((id) => map.off('click', id, onRoadClick));
      pointer.forEach((id) => { map.off('mousemove', id, onPoiMove); map.off('mouseleave', id, onPoiLeave); });
      map.off('style.load', restore);
      map.getCanvas().style.cursor = '';
      closePopup();
    };
  }, [map, selectProvince, closePopup, showPopup, applyFillStyle]);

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

  // Mở ứng dụng: chọn sẵn Đà Nẵng ngay khi có ranh giới
  const openedRef = useRef(false);
  useEffect(() => {
    if (!map || !provinceFc || openedRef.current) return;
    openedRef.current = true;
    selectProvince(CITY);
  }, [map, provinceFc, selectProvince]);

  // Số lượng từng lớp của cả thành phố, hiện ở bảng lớp
  useEffect(() => {
    let cancelled = false;
    api.statistics(CITY)
      .then((d) => { if (!cancelled) setCityStats(Object.fromEntries(d.chi_tieu.map((c) => [c.ma_chi_tieu, c.gia_tri]))); })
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
    setLayerVisible(map, 'wards', layers.wards, layers.wards || metric !== 'none');
    setPoiVisible(map, layers.poi && poiMode === 'diem');
  }, [map, layers, metric, poiMode]);

  useEffect(() => {
    if (map) setRoadsVisible(map, layers.roads, roadGroups);
  }, [map, layers.roads, roadGroups]);

  useEffect(() => {
    if (map) setCompanies(map, companyFc, layers.companies, companyGroups);
  }, [map, companyFc, layers.companies, companyGroups]);

  // Công ty: tải một lần khi bật lớp lần đầu (~1 MB, nén còn ~0,2 MB)
  useEffect(() => {
    if (!layers.companies || companyFc) return undefined;
    let cancelled = false;
    api.companies()
      .then((fc) => { if (!cancelled) { setCompanyFc(fc); setCompanyMsg(''); } })
      .catch((e) => {
        if (!cancelled) setCompanyMsg([`Không tải được công ty (${e.message})`, `Could not load companies (${e.message})`]);
      });
    return () => { cancelled = true; };
  }, [layers.companies, companyFc]);

  // Tô màu theo chỉ tiêu
  useEffect(() => {
    if (map) applyFillStyle(map);
  }, [map, breaks, applyFillStyle]);

  // Lọc điểm POI theo loại
  useEffect(() => {
    if (map) setPoiTypes(map, poiTypes);
  }, [map, poiTypes]);

  // Tải điểm POI theo khung nhìn khi bật lớp (sau mỗi lần kéo/zoom)
  useEffect(() => {
    if (!map) return undefined;
    if (!layers.poi || poiMode !== 'diem') {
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
        setPoiInfo({ count: 0, hint: [`Phóng to (mức zoom từ ${POI_MIN_ZOOM}) để xem điểm POI`, `Zoom in (level ${POI_MIN_ZOOM}+) to see POIs`] });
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
        setPoiInfo({ count: 0, hint: [`Không tải được điểm POI (${e.message})`, `Could not load POIs (${e.message})`] });
      }
    };
    load();
    map.on('moveend', load);
    return () => {
      seq += 1;
      map.off('moveend', load);
    };
  }, [map, layers.poi, poiMode]);

  // Bản đồ nhiệt POI: tải toàn bộ ~10 nghìn điểm một lần (nén còn ~0,4 MB), lọc theo loại trên bản đồ
  const heatOn = layers.poi && poiMode === 'nhiet';
  useEffect(() => {
    if (!heatOn || poiAll) return undefined;
    let cancelled = false;
    api.poisAll()
      .then((fc) => { if (!cancelled) { setPoiAll(fc); setPoiAllMsg(''); } })
      .catch((e) => {
        if (!cancelled) setPoiAllMsg([`Không tải được điểm POI (${e.message})`, `Could not load POIs (${e.message})`]);
      });
    return () => { cancelled = true; };
  }, [heatOn, poiAll]);

  useEffect(() => {
    heatRef.current = { on: heatOn && !!poiAll, fc: poiAll, types: poiTypes };
    if (!map) return;
    if (heatOn && poiAll) showHeat(map, POI_HEAT, poiAll, { filter: poiFilter(poiTypes), before: IDS.pois.circle });
    else clearHeat(map, POI_HEAT);
  }, [map, heatOn, poiAll, poiTypes]);

  // Số điểm và lời nhắc ở bảng lớp: chế độ nhiệt đếm cả thành phố theo loại đang chọn
  const heatInfo = useMemo(() => {
    if (poiAllMsg) return { count: 0, hint: poiAllMsg };
    if (!poiAll) return { count: 0, hint: ['Đang tải toàn bộ điểm POI...', 'Loading all POIs...'] };
    const chosen = new Set(poiTypes);
    return { count: poiAll.features.filter((f) => chosen.has(f.properties.loai)).length, hint: '', all: true };
  }, [poiAll, poiAllMsg, poiTypes]);

  const value = {
    map, wardFc, wardOptions, selected, stats, statsLoading,
    error, layers, setLayer, metric, setMetric, poiTypes, setPoiTypes: setPoiTypesState,
    poiInfo: heatOn ? heatInfo : poiInfo, poiMode, setPoiMode, legend, cityStats, roadGroups, setRoadGroups, companyGroups, setCompanyGroups, companyMsg,
    holdFill, focusArea, focusPlace, focusWard, highlightWards, clearSelection, setMapPicker,
  };
  return <MapDataCtx.Provider value={value}>{children}</MapDataCtx.Provider>;
}