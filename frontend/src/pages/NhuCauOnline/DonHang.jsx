import { useEffect, useMemo, useState } from 'react';
import {
  Alert, Button, Select, Table, Upload,
} from 'antd';
import { DownloadOutlined, LockOutlined, UploadOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useLang } from '../../i18n/useLang';
import { term } from '../../i18n/terms';
import { useAuth } from '../../auth/useAuth';
import { useMap } from '../../map/useMap';
import { CITY, useMapData } from '../../map/useMapData';
import { api } from '../../api/client';
import { saas } from '../../api/saas';
import { fmtNumber } from '../../utils/format';
import { parseDonHang, quantileBreaks, spearman } from '../../utils/csvNhuCau';
import { SCALE, clearOrderLayer, showOrderLayer } from './donHangLayer';

// Đơn hàng online của chính shop theo xã/phường (gói trả phí): tô bản đồ số đơn trên 1.000 dân
// và so với xếp hạng MPI của ngành. File chỉ đọc trong trình duyệt, không gửi lên máy chủ.

function Khoa() {
  const { tr } = useLang();
  const navigate = useNavigate();
  return (
    <div className="nco-card nco-lock">
      <LockOutlined className="nco-lock-icon" />
      <h3 className="nco-h3">{tr('Tính năng của gói Pro và Doanh nghiệp', 'Pro and Business feature')}</h3>
      <p>{tr(
        'Nhập file đơn hàng online của shop (số đơn theo xã/phường giao tới) để xem khách đang ở đâu trên bản đồ, so với xếp hạng MPI và tìm khu vực tiềm năng mà shop chưa có nhiều khách.',
        'Import your shop\'s online orders (order counts by delivery ward) to see where customers are, compare with the MPI ranking and find promising areas with few customers yet.',
      )}</p>
      <Button type="primary" onClick={() => navigate('/goi-dich-vu')}>{tr('Xem bảng giá', 'See pricing')}</Button>
    </div>
  );
}

export default function DonHang({ catalog }) {
  const { tr, lang } = useLang();
  const { can } = useAuth();
  const { map } = useMap();
  const { wardFc, holdFill, focusWard } = useMapData();
  const [ownWards, setOwnWards] = useState(null);
  const [parsed, setParsed] = useState(null);
  const [file, setFile] = useState('');
  const [error, setError] = useState('');
  const [nganh, setNganh] = useState('my_pham');
  const [mpi, setMpi] = useState(null);
  const allowed = can('don_hang_rieng');
  const wards = wardFc ?? ownWards;

  useEffect(() => {
    if (wardFc || !allowed) return undefined;
    let active = true;
    api.geoWards(CITY).then((fc) => { if (active) setOwnWards(fc); }, () => {});
    return () => { active = false; };
  }, [wardFc, allowed]);

  // Xếp hạng MPI của ngành đang chọn để so với đơn hàng
  useEffect(() => {
    if (!parsed) return undefined;
    let active = true;
    api.mpi({ ma_tinh: CITY, nganh }).then((r) => { if (active) setMpi({ nganh, xep_hang: r.xep_hang }); }, () => {});
    return () => { active = false; };
  }, [parsed, nganh]);

  const rows = useMemo(() => {
    if (!parsed || !wards) return null;
    const danSo = new Map(wards.features.map((f) => [f.properties.ma_xa, f.properties.dan_so]));
    return parsed.rows.map((r) => {
      const ds = danSo.get(r.ma_xa);
      return { ...r, dan_so: ds ?? null, ty_le: ds ? (r.so_don / ds) * 1000 : null };
    }).sort((a, b) => b.so_don - a.so_don);
  }, [parsed, wards]);

  const breaks = useMemo(() => (rows ? quantileBreaks(rows.map((r) => r.ty_le), 5).slice(0, 4) : []), [rows]);

  // Tô bản đồ
  useEffect(() => {
    if (!map || !rows?.length || !wards) return undefined;
    const values = new Map(rows.filter((r) => r.ty_le != null).map((r) => [r.ma_xa, r.ty_le]));
    const fc = {
      type: 'FeatureCollection',
      features: wards.features.filter((f) => values.has(f.properties.ma_xa)).map((f) => ({
        type: 'Feature', geometry: f.geometry, properties: { ma_xa: f.properties.ma_xa, v: values.get(f.properties.ma_xa) },
      })),
    };
    const draw = () => { map.off('idle', draw); showOrderLayer(map, fc, breaks); };
    holdFill(true);
    map.on('style.load', draw);
    if (map.isStyleLoaded()) draw(); else map.on('idle', draw);
    return () => { map.off('idle', draw); map.off('style.load', draw); };
  }, [map, rows, wards, breaks, holdFill]);

  useEffect(() => () => {
    if (map) clearOrderLayer(map);
    holdFill(false);
  }, [map, holdFill]);

  const read = async (f) => {
    setError('');
    if (!wards) { setError(tr('Chưa tải xong danh sách xã/phường, thử lại sau giây lát.', 'Wards are still loading, try again in a moment.')); return false; }
    try {
      const list = wards.features.map((x) => ({ ma_xa: x.properties.ma_xa, ten: x.properties.ten }));
      const p = parseDonHang(await f.text(), list);
      if (!p.rows.length) throw new Error(tr('Không dòng nào khớp với xã/phường của Đà Nẵng.', 'No row matches a Đà Nẵng ward.'));
      setParsed(p);
      setFile(f.name);
    } catch (e) {
      setParsed(null);
      setError(e.message);
    }
    return false;
  };

  if (!allowed) return <Khoa />;

  // So với MPI: tương quan hạng và khu vực MPI cao nhưng ít đơn
  const soSanh = (() => {
    if (!rows || !mpi || mpi.nganh !== nganh) return null;
    const theoMa = new Map(rows.map((r) => [r.ma_xa, r]));
    const cap = mpi.xep_hang.filter((x) => x.mpi != null && theoMa.get(x.ma)?.ty_le != null);
    const rho = spearman(cap.map((x) => x.mpi), cap.map((x) => theoMa.get(x.ma).ty_le));
    const rates = rows.map((r) => r.ty_le).filter((v) => v != null).sort((a, b) => a - b);
    const median = rates[Math.floor(rates.length / 2)] ?? 0;
    const daCo = new Set(rows.map((r) => r.ma_xa));
    const tiemNang = mpi.xep_hang.filter((x) => x.hang && x.hang <= 15)
      .filter((x) => !daCo.has(x.ma) || (theoMa.get(x.ma).ty_le ?? 0) < median)
      .slice(0, 6);
    return { rho, n: cap.length, tiemNang, theoMa };
  })();

  const tong = rows?.reduce((s, r) => s + r.so_don, 0) ?? 0;
  const coTien = rows?.some((r) => r.doanh_thu != null);

  return (
    <div className="ml-stack">
      <div className="nco-card">
        <h3 className="nco-h3">{tr('Khách online của shop đang ở đâu', 'Where your online customers are')}</h3>
        <p className="nco-p">{tr(
          'Xuất số đơn từ sàn hoặc website theo địa chỉ giao (xã/phường), điền vào file mẫu (cột so_don, doanh_thu không bắt buộc) rồi chọn file. Có thể dùng cột ma_xa hoặc ten_xa.',
          'Export order counts from your marketplace or website by delivery ward, fill the template (so_don; doanh_thu optional), then choose the file. Either ma_xa or ten_xa works.',
        )}</p>
        <div className="nco-actions">
          <Button icon={<DownloadOutlined />} onClick={() => saas.mauDonHang().catch((e) => setError(e.message))}>
            {tr('Tải file mẫu (94 xã/phường)', 'Download template (94 wards)')}
          </Button>
          <Upload accept=".csv,text/csv" showUploadList={false} beforeUpload={read} maxCount={1}>
            <Button type="primary" icon={<UploadOutlined />}>{tr('Chọn file đơn hàng', 'Choose order file')}</Button>
          </Upload>
        </div>
        {file && <span className="nco-file">{file}</span>}
        <p className="nco-note">{tr(
          'File chỉ đọc trên máy bạn, MarLens không lưu và không gửi lên máy chủ. File mẫu để trống cột số, MarLens không có sẵn số liệu đơn hàng.',
          'The file is read on your device only; MarLens neither stores nor uploads it. The template has empty number columns: MarLens ships no order data.',
        )}</p>
      </div>
      {error && <Alert type="error" showIcon title={error} />}
      {parsed && (parsed.unmatched.length > 0 || parsed.skipped > 0) && (
        <Alert
          type="warning"
          showIcon
          title={tr(
            `${parsed.unmatched.length} tên không khớp xã/phường Đà Nẵng, ${parsed.skipped} dòng thiếu số đơn đã bỏ qua.`,
            `${parsed.unmatched.length} names did not match a Đà Nẵng ward; ${parsed.skipped} rows without orders were skipped.`,
          )}
          description={parsed.unmatched.length ? parsed.unmatched.slice(0, 8).join(', ') : undefined}
        />
      )}

      {rows && (
        <>
          <div className="nco-kpis">
            <div className="nco-kpi"><div className="nco-kpi-value">{fmtNumber(tong)}</div><div className="nco-kpi-label">{tr('đơn hàng', 'orders')}</div></div>
            <div className="nco-kpi"><div className="nco-kpi-value">{rows.length}</div><div className="nco-kpi-label">{tr('xã/phường có đơn', 'wards with orders')}</div></div>
            <div className="nco-kpi"><div className="nco-kpi-value">{rows[0]?.ten ?? '—'}</div><div className="nco-kpi-label">{tr('nhiều đơn nhất', 'most orders')}</div></div>
          </div>

          <div className="nco-card">
            <h3 className="nco-h3">{tr('Số đơn trên 1.000 dân (bản đồ)', 'Orders per 1,000 residents (map)')}</h3>
            <div className="nco-legend" aria-hidden="true">
              {SCALE.slice(0, breaks.length + 1).map((c, i) => (
                <span key={c}><i style={{ background: c }} />{i === 0 ? `< ${fmtNumber(breaks[0] ?? 0, 2)}` : `≥ ${fmtNumber(breaks[i - 1], 2)}`}</span>
              ))}
            </div>
            <Table
              size="small"
              rowKey="ma_xa"
              dataSource={rows}
              pagination={{ pageSize: 8, hideOnSinglePage: true, showSizeChanger: false }}
              onRow={(r) => ({ onClick: () => focusWard(r.ma_xa, CITY), style: { cursor: 'pointer' } })}
              columns={[
                { title: tr('Xã/phường', 'Ward'), dataIndex: 'ten' },
                { title: tr('Số đơn', 'Orders'), dataIndex: 'so_don', align: 'right', render: (v) => fmtNumber(v) },
                { title: tr('/1.000 dân', '/1,000 res.'), dataIndex: 'ty_le', align: 'right', render: (v) => fmtNumber(v, 2), sorter: (a, b) => (a.ty_le ?? 0) - (b.ty_le ?? 0) },
                ...(coTien ? [{ title: tr('Doanh thu', 'Revenue'), dataIndex: 'doanh_thu', align: 'right', render: (v) => (v == null ? '—' : fmtNumber(v)) }] : []),
              ]}
            />
          </div>

          <div className="nco-card">
            <h3 className="nco-h3">{tr('So với xếp hạng MPI', 'Compared with the MPI ranking')}</h3>
            <Select
              value={nganh}
              onChange={setNganh}
              style={{ width: '100%', marginBottom: 10 }}
              aria-label={tr('Ngành để so', 'Industry to compare')}
              options={(catalog ?? []).map((n) => ({ value: n.ma_nganh, label: term(lang, 'nganh', n.ma_nganh, n.ten) }))}
            />
            {!soSanh && <p className="nco-note">{tr('Đang tính MPI…', 'Computing MPI…')}</p>}
            {soSanh && (
              <>
                <p className="nco-take">
                  {soSanh.rho == null
                    ? tr('Cần ít nhất 3 xã/phường có đơn để so.', 'At least 3 wards with orders are needed.')
                    : tr(
                      `Tương quan hạng Spearman giữa MPI và số đơn/1.000 dân: ${fmtNumber(soSanh.rho, 2)} (${soSanh.n} xã/phường). ${soSanh.rho >= 0.5 ? 'MPI khá khớp với nơi shop đang bán được.' : soSanh.rho >= 0.2 ? 'MPI khớp một phần, nên xem lại trọng số cho ngành của bạn.' : 'MPI chưa khớp với đơn hàng của shop, nên chỉnh trọng số trước khi dùng để chọn điểm.'}`,
                      `Spearman rank correlation between MPI and orders per 1,000 residents: ${fmtNumber(soSanh.rho, 2)} (${soSanh.n} wards). ${soSanh.rho >= 0.5 ? 'MPI matches where you already sell.' : soSanh.rho >= 0.2 ? 'Partial match; review the weights for your industry.' : 'MPI does not match your orders yet; adjust the weights before choosing sites.'}`,
                    )}
                </p>
                {soSanh.tiemNang.length > 0 && (
                  <>
                    <div className="nco-sub">{tr('Trong top 15 MPI nhưng chưa có đơn hoặc số đơn/1.000 dân dưới mức giữa của shop:', 'In the MPI top 15 but with no orders or orders per 1,000 residents below your median:')}</div>
                    <ul className="nco-list">
                      {soSanh.tiemNang.map((x) => (
                        <li key={x.ma}>
                          <button type="button" onClick={() => focusWard(x.ma, CITY)}>{x.ten}</button>
                          <span>{tr(`hạng ${x.hang}`, `rank ${x.hang}`)} · {soSanh.theoMa.get(x.ma) ? `${fmtNumber(soSanh.theoMa.get(x.ma).so_don)} ${tr('đơn', 'orders')}` : tr('chưa có đơn', 'no orders')}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="nco-note">{tr('Gợi ý: chạy quảng cáo nhắm theo khu vực hoặc đặt điểm nhận hàng ở đây rồi theo dõi số đơn.', 'Idea: run location-targeted ads or open a pickup point here, then track orders.')}</p>
                  </>
                )}
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
