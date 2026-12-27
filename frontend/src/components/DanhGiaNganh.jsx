import { useEffect, useState } from 'react';
import { Select, Spin } from 'antd';
import {
  CheckCircleFilled, ExclamationCircleFilled, MinusCircleFilled, QuestionCircleFilled,
} from '@ant-design/icons';
import { layMpiMacDinh, layNganh, layThieuCung } from '../api/boNhoDem';
import { NGANH_NHOM, ketLuanKhuVuc } from '../utils/danhGia';
import { fmtNumber } from '../utils/format';
import { useLang } from '../i18n/useLang';
import { term } from '../i18n/terms';
import { MUC } from '../pages/ThiTruong/nhuCau';
import CanKhaoSat from './CanKhaoSat';

// "Đánh giá cho ngành" trong thẻ khu vực: chọn ngành, xem hạng MPI (trọng số mặc định),
// mức thiếu cung của nhóm nhu cầu tương ứng, và một câu kết luận ghép hai thông tin đó.
const KHOA = 'marlens:nganh';
const ICON = {
  nen: <CheckCircleFilled style={{ color: '#2f9e44' }} />,
  can_nhac: <ExclamationCircleFilled style={{ color: '#f08c00' }} />,
  thap: <MinusCircleFilled style={{ color: '#8592a6' }} />,
  khong_ro: <QuestionCircleFilled style={{ color: '#8592a6' }} />,
};

function docNganh() {
  try { return localStorage.getItem(KHOA) || 'my_pham'; } catch { return 'my_pham'; }
}

export default function DanhGiaNganh({ ma }) {
  const { lang, tr } = useLang();
  const [nganh, setNganhState] = useState(docNganh);
  const [catalog, setCatalog] = useState(null);
  const [kq, setKq] = useState({ key: null, mpi: null, tc: null, error: null });
  const key = `${nganh}|${ma}`;

  useEffect(() => {
    let active = true;
    layNganh().then((c) => { if (active) setCatalog(c); }, () => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const nhom = NGANH_NHOM[nganh];
    Promise.all([layMpiMacDinh(nganh), nhom ? layThieuCung(nhom).catch(() => null) : null]).then(
      ([mpi, tc]) => { if (active) setKq({ key, mpi, tc, error: null }); },
      (error) => { if (active) setKq({ key, mpi: null, tc: null, error }); },
    );
    return () => { active = false; };
  }, [key, nganh]);

  const setNganh = (v) => {
    setNganhState(v);
    try { localStorage.setItem(KHOA, v); } catch { /* trình duyệt chặn lưu: bỏ qua */ }
  };

  const ready = kq.key === key;
  const dong = ready ? kq.mpi?.theoMa.get(ma) : null;
  const tc = ready ? kq.tc?.theoMa.get(ma) : null;
  const ket = ready && kq.mpi ? ketLuanKhuVuc({ hang: dong?.hang ?? null, tong: kq.mpi.tong, muc: tc?.muc ?? null, lang }) : null;
  const tenNganh = (code) => term(lang, 'nganh', code, catalog?.find((c) => c.ma_nganh === code)?.ten ?? code);

  let cung = null;
  if (tc) {
    const m = MUC[tc.muc];
    let chiTiet = '';
    if (tc.muc === 'thieu') chiTiet = tr(` · thiếu ~${fmtNumber(tc.khoang_trong, 0)} điểm`, ` · ~${fmtNumber(tc.khoang_trong, 0)} short`);
    else if (tc.muc === 'du') chiTiet = tr(` · dư ~${fmtNumber(-tc.khoang_trong, 0)} điểm`, ` · ~${fmtNumber(-tc.khoang_trong, 0)} extra`);
    cung = (
      <span>
        <i className="ml-dg-dot" style={{ background: m?.color }} />
        {lang === 'en' ? m?.en : m?.vi}{chiTiet}
        {kq.tc.itDuLieu && tc.muc !== 'it_du_lieu' && <span className="ml-note"> ({tr('OSM ghi nhận ít điểm của ngành này', 'OSM lists few shops of this kind')})</span>}
      </span>
    );
  }

  return (
    <section className="ml-dg" aria-label={tr('Đánh giá cho ngành', 'Industry assessment')}>
      <div className="ml-dg-head">
        <span>{tr('Đánh giá cho ngành', 'Assessment for')}</span>
        <Select
          size="small"
          value={nganh}
          onChange={setNganh}
          style={{ minWidth: 170 }}
          popupMatchSelectWidth={false}
          options={(catalog ?? [{ ma_nganh: nganh }]).map((c) => ({ value: c.ma_nganh, label: tenNganh(c.ma_nganh) }))}
        />
      </div>
      {!ready && <div className="tt-center" style={{ padding: 12 }}><Spin size="small" /></div>}
      {ready && kq.error && <div className="ml-note">{tr('Không tải được đánh giá.', 'Could not load the assessment.')} {kq.error.message}</div>}
      {ready && kq.mpi && (
        <>
          <dl className="ml-dg-rows">
            <div>
              <dt>{tr('Điểm MPI', 'MPI score')}</dt>
              <dd className="ml-num">
                {dong?.mpi == null ? '—' : fmtNumber(dong.mpi, 1)}
                {dong?.hang != null && <span className="ml-area-rank"> #{dong.hang}/{kq.mpi.tong}</span>}
              </dd>
            </div>
            <div>
              <dt>{tr('Mức cung so với khu vực cùng kiểu', 'Supply vs similar areas')}</dt>
              <dd>{cung ?? '—'}</dd>
            </div>
          </dl>
          {ket && (
            <div className={`ml-dg-ket is-${ket.muc}`}>
              {ICON[ket.muc]}
              <span>{ket.text}</span>
            </div>
          )}
          <p className="ml-note" style={{ margin: '6px 0 0' }}>
            {tr('MPI tính với trọng số mặc định của ngành; chỉnh trọng số ở màn Phân tích & So sánh.', 'MPI uses the industry\'s default weights; adjust them on the Analysis & Compare screen.')}
          </p>
          <CanKhaoSat />
        </>
      )}
    </section>
  );
}
