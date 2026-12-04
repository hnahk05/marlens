import { useCallback, useEffect, useRef, useState } from 'react';
import wemapgl from 'wemap-gl-js';
import { Select, Typography } from 'antd';
import { useMap } from '../../map/MapContext';
import { api } from '../../api/client';
import {
  IDS, initLayers, setProvinces, setWards, clearWards, setHover, setLayerVisible,
  bboxOf, fitToBbox,
} from '../../map/layers';
import InfoPanel from '../../components/InfoPanel';
import LayerPanel from '../../components/LayerPanel';
import { escapeHtml, fmtNumber, normalizeText } from '../../utils/format';

export default function BanDo() {
  const { map } = useMap();
  const [provinceOptions, setProvinceOptions] = useState([]);
  const [selectedProvince, setSelectedProvince] = useState(null);
  const [selected, setSelected] = useState(null); // { ma, cap, ten }
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [error, setError] = useState('');
  const [wardMsg, setWardMsg] = useState('');
  const [visible, setVisible] = useState({ provinces: true, wards: true });

  const dataRef = useRef({ provinces: null, wards: null });
  const visibleRef = useRef(visible);
  const popupRef = useRef(null);

  const closePopup = () => {
    popupRef.current?.remove();
    popupRef.current = null;
  };

  // Tải lớp xã/phường của một tỉnh (hiện chỉ Hà Nội có dữ liệu cấp xã)
  const loadWards = useCallback(async (maTinh) => {
    if (!map) return;
    try {
      const fc = await api.geoWards(maTinh);
      const n = fc?.features?.length ?? 0;
      dataRef.current.wards = n ? fc : null;
      if (n) {
        setWards(map, fc);
        setWardMsg(`${n} xã/phường`);
      } else {
        clearWards(map);
        setWardMsg('Chưa có dữ liệu cấp xã cho tỉnh này');
      }
    } catch (e) {
      console.warn(e.message);
      dataRef.current.wards = null;
      clearWards(map);
      setWardMsg('Chưa có dữ liệu cấp xã cho tỉnh này');
    }
  }, [map]);

  // Chọn tỉnh: zoom theo khung bao, hiện thông tin, tải xã/phường
  const selectProvince = useCallback((maTinh) => {
    const f = dataRef.current.provinces?.features.find((x) => x.properties.ma_tinh === maTinh);
    setSelectedProvince(maTinh);
    setSelected({ ma: maTinh, cap: 'tinh', ten: f?.properties.ten });
    if (f && map) {
      const bb = bboxOf(f.geometry);
      if (bb) fitToBbox(map, bb);
    }
    loadWards(maTinh);
  }, [map, loadWards]);

  const clearSelection = () => {
    setSelectedProvince(null);
    setSelected(null);
    setWardMsg('');
    dataRef.current.wards = null;
    if (map) clearWards(map);
    closePopup();
  };

  // Sự kiện trên bản đồ: bấm (popup + thông tin), di chuột (viền đậm)
  useEffect(() => {
    if (!map) return undefined;
    initLayers(map);
    clearWards(map);

    const wardUnder = (e) => map.queryRenderedFeatures(e.point, { layers: [IDS.wards.fill] }).length > 0;

    const showPopup = (lngLat, p, cap) => {
      if (!wemapgl.Popup) return;
      closePopup();
      const code = cap === 'xa' ? p.ma_xa : p.ma_tinh;
      const html = `<strong>${escapeHtml(p.ten)}</strong><br/>`
        + `Mã: ${escapeHtml(code)}<br/>`
        + `Dân số: ${escapeHtml(fmtNumber(p.dan_so))}<br/>`
        + `Mật độ: ${escapeHtml(fmtNumber(p.mat_do, 1))}${p.mat_do != null ? ' người/km²' : ''}`;
      popupRef.current = new wemapgl.Popup({ closeButton: true }).setLngLat(lngLat).setHTML(html).addTo(map);
    };

    const onProvinceClick = (e) => {
      if (wardUnder(e)) return; // vùng xã/phường nằm trên, để lớp xã xử lý
      const f = e.features?.[0];
      if (!f) return;
      showPopup(e.lngLat, f.properties, 'tinh');
      selectProvince(f.properties.ma_tinh);
    };
    const onWardClick = (e) => {
      const f = e.features?.[0];
      if (!f) return;
      showPopup(e.lngLat, f.properties, 'xa');
      setSelected({ ma: f.properties.ma_xa, cap: 'xa', ten: f.properties.ten });
    };

    const onProvinceMove = (e) => {
      if (wardUnder(e)) { setHover(map, 'provinces', null); return; }
      map.getCanvas().style.cursor = 'pointer';
      const p = e.features?.[0]?.properties;
      if (p) setHover(map, 'provinces', p.ma_tinh);
    };
    const onWardMove = (e) => {
      map.getCanvas().style.cursor = 'pointer';
      const p = e.features?.[0]?.properties;
      if (p) setHover(map, 'wards', p.ma_xa);
    };
    const onProvinceLeave = () => { map.getCanvas().style.cursor = ''; setHover(map, 'provinces', null); };
    const onWardLeave = () => { map.getCanvas().style.cursor = ''; setHover(map, 'wards', null); };

    // Khi đổi kiểu bản đồ (WeStyleSelector), lớp tự thêm bị xóa -> dựng lại
    const restore = () => {
      initLayers(map);
      if (dataRef.current.provinces) setProvinces(map, dataRef.current.provinces);
      if (dataRef.current.wards) setWards(map, dataRef.current.wards);
      setLayerVisible(map, 'provinces', visibleRef.current.provinces);
      setLayerVisible(map, 'wards', visibleRef.current.wards);
    };

    map.on('click', IDS.provinces.fill, onProvinceClick);
    map.on('click', IDS.wards.fill, onWardClick);
    map.on('mousemove', IDS.provinces.fill, onProvinceMove);
    map.on('mousemove', IDS.wards.fill, onWardMove);
    map.on('mouseleave', IDS.provinces.fill, onProvinceLeave);
    map.on('mouseleave', IDS.wards.fill, onWardLeave);
    map.on('style.load', restore);

    return () => {
      map.off('click', IDS.provinces.fill, onProvinceClick);
      map.off('click', IDS.wards.fill, onWardClick);
      map.off('mousemove', IDS.provinces.fill, onProvinceMove);
      map.off('mousemove', IDS.wards.fill, onWardMove);
      map.off('mouseleave', IDS.provinces.fill, onProvinceLeave);
      map.off('mouseleave', IDS.wards.fill, onWardLeave);
      map.off('style.load', restore);
      map.getCanvas().style.cursor = '';
      closePopup();
    };
  }, [map, selectProvince]);

  // Tải ranh giới tỉnh từ API
  useEffect(() => {
    if (!map) return undefined;
    let cancelled = false;
    api.geoProvinces()
      .then((fc) => {
        if (cancelled) return;
        dataRef.current.provinces = fc;
        setProvinces(map, fc);
        setProvinceOptions(
          fc.features
            .map((f) => ({ value: f.properties.ma_tinh, label: f.properties.ten }))
            .sort((a, b) => a.label.localeCompare(b.label, 'vi')),
        );
        setError('');
      })
      .catch((e) => {
        if (cancelled) return;
        setError(`Không tải được ranh giới tỉnh (${e.message}). Kiểm tra backend đang chạy ở cổng 8000, hoặc đặt VITE_USE_MOCK=true trong frontend/.env để dùng dữ liệu giả.`);
      });
    return () => { cancelled = true; };
  }, [map]);

  // Tải thông tin thống kê khi chọn vùng
  useEffect(() => {
    if (!selected) { setStats(null); return undefined; }
    let cancelled = false;
    setStatsLoading(true);
    api.statistics(selected.ma)
      .then((d) => { if (!cancelled) setStats(d); })
      .catch((e) => {
        console.warn(e.message);
        if (!cancelled) setStats(null);
      })
      .finally(() => { if (!cancelled) setStatsLoading(false); });
    return () => { cancelled = true; };
  }, [selected]);

  // Bật/tắt lớp
  useEffect(() => {
    visibleRef.current = visible;
    if (!map) return;
    setLayerVisible(map, 'provinces', visible.provinces);
    setLayerVisible(map, 'wards', visible.wards);
  }, [map, visible]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Typography.Title level={4} style={{ margin: 0 }}>Bản đồ</Typography.Title>

      {!map && <Typography.Text type="secondary">Đang chờ bản đồ WeMap...</Typography.Text>}
      {error && (
        <div style={{ padding: 8, background: '#fff1f0', border: '1px solid #ffa39e', borderRadius: 6, fontSize: 13 }}>
          {error}
        </div>
      )}

      <Select
        showSearch
        allowClear
        placeholder="Chọn tỉnh/thành phố"
        style={{ width: '100%' }}
        options={provinceOptions}
        value={selectedProvince}
        onChange={selectProvince}
        onClear={clearSelection}
        filterOption={(input, option) => normalizeText(option.label).includes(normalizeText(input))}
      />
      {wardMsg && <Typography.Text type="secondary">{wardMsg}</Typography.Text>}

      <LayerPanel visible={visible} onChange={(key, v) => setVisible((s) => ({ ...s, [key]: v }))} />
      <InfoPanel selected={selected} stats={stats} loading={statsLoading} />
    </div>
  );
}