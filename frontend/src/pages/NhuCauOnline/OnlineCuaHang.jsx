import { useMemo, useState } from 'react';
import { Select, Spin, Table, Tag } from 'antd';
import { useLang } from '../../i18n/useLang';
import { term } from '../../i18n/terms';
import { fmtNumber, normalizeText } from '../../utils/format';
import { IT_DIEM, thongKeCuaHang } from '../../utils/goiYOnline';
import { NguonLink } from './NganhOnline';

// So sánh từng ngành: tỉ lệ người mua online thường mua nhóm hàng đó (Sách trắng TMĐT, cả nước)
// đặt cạnh số cửa hàng đếm được trên bản đồ MarLens ở Đà Nẵng hoặc ở một xã/phường.
// Hai số chỉ đặt cạnh nhau, không gộp thành chỉ số mới.
export default function OnlineCuaHang({
  data, cuaHang, nganh, setNganh,
}) {
  const { tr, lang } = useLang();
  const [maXa, setMaXa] = useState(null);

  const xaOptions = useMemo(() => (cuaHang?.theo_xa ?? [])
    .map((x) => ({ value: x[0], label: x[1] }))
    .sort((a, b) => a.label.localeCompare(b.label, 'vi')), [cuaHang]);

  if (!cuaHang) return <Spin style={{ display: 'block', margin: '32px auto' }} />;

  const rows = data.nganh.map((n) => {
    const toanTinh = thongKeCuaHang(cuaHang, n.ma_nganh);
    const t = maXa ? thongKeCuaHang(cuaHang, n.ma_nganh, maXa) : toanTinh;
    return {
      key: n.ma_nganh,
      ten: term(lang, 'nganh', n.ma_nganh, n.ten),
      mua: n.mua_online,
      so: t?.so ?? null,
      itDiem: (toanTinh?.so ?? 0) < IT_DIEM,
      danMoi: (toanTinh?.so ?? 0) < IT_DIEM ? null : (t?.danMoiCuaHang ?? null),
    };
  });
  const sachTrang = data.nganh.find((n) => n.mua_online)?.mua_online;
  const tenXa = maXa ? xaOptions.find((o) => o.value === maXa)?.label : null;

  return (
    <div className="ml-stack">
      <div className="nco-card">
        <h3 className="nco-h3">{tr('Mua online và số cửa hàng theo ngành', 'Online buying and store counts by industry')}</h3>
        <Select
          showSearch
          allowClear
          value={maXa}
          onChange={(v) => setMaXa(v ?? null)}
          placeholder={tr('Toàn Đà Nẵng (chọn xã/phường để xem riêng)', 'All of Đà Nẵng (pick a ward)')}
          options={xaOptions}
          filterOption={(q, o) => normalizeText(o.label).includes(normalizeText(q))}
          style={{ width: '100%', marginBottom: 10 }}
          aria-label={tr('Phạm vi đếm cửa hàng', 'Store count area')}
        />
        <Table
          size="small"
          pagination={false}
          dataSource={rows}
          className="nco-table-click"
          rowClassName={(r) => (r.key === nganh ? 'nco-row-on' : '')}
          onRow={(r) => ({ onClick: () => setNganh(r.key) })}
          columns={[
            { title: tr('Ngành', 'Industry'), dataIndex: 'ten' },
            {
              title: tr('Người mua online thường mua', 'Online shoppers who buy it'),
              dataIndex: 'mua',
              align: 'right',
              width: 96,
              render: (m) => (m ? <b>{m.ty_le}%</b> : <span className="nco-muted">–</span>),
            },
            {
              title: tenXa ? tr(`Cửa hàng ở ${tenXa}`, `Stores in ${tenXa}`) : tr('Cửa hàng ở Đà Nẵng', 'Stores in Đà Nẵng'),
              dataIndex: 'so',
              align: 'right',
              width: 92,
              render: (v, r) => (
                <span>
                  {fmtNumber(v)}
                  {r.itDiem && <Tag className="nco-tag-thin">{tr('ít dữ liệu', 'thin data')}</Tag>}
                </span>
              ),
            },
            {
              title: tr('Dân mỗi cửa hàng', 'Residents per store'),
              dataIndex: 'danMoi',
              align: 'right',
              width: 86,
              render: (v) => (v == null ? <span className="nco-muted">–</span> : fmtNumber(v)),
            },
          ]}
        />
        <ul className="nco-notes">
          <li>
            {tr('Cột "Người mua online thường mua": tỉ lệ người tiêu dùng trực tuyến cả nước cho biết thường mua nhóm hàng đó trên mạng', 'Share of online consumers nationwide who usually buy that group online')}
            {sachTrang && <> (<NguonLink id={sachTrang.nguon} nguon={data.nguon} />)</>}
            {tr('. Làm đẹp và Thời trang chung một nhóm "Quần áo, giày dép và mỹ phẩm". Ăn uống: không có mục tương ứng.', '. Beauty and Fashion share one group "Clothing, footwear and cosmetics". Food service: no matching group.')}
          </li>
          <li>{tr(
            'Cửa hàng: đếm điểm bán cùng ngành trên bản đồ MarLens (OpenStreetMap, Overture Maps). Dân mỗi cửa hàng = dân số ÷ số cửa hàng. Dữ liệu bản đồ mở còn thiếu nhiều cửa hàng nhỏ nên số thật cao hơn; ngành có nhãn "ít dữ liệu" (dưới 50 cửa hàng trên bản đồ) không tính dân mỗi cửa hàng.',
            'Stores: same-industry points on the MarLens map (OpenStreetMap, Overture Maps). Residents per store = population ÷ stores. Open map data still misses many small shops, so real counts are higher; rows marked "thin data" (under 50 stores on the map) get no residents-per-store figure.',
          )}</li>
          <li>{tr(
            'Cách đọc: nhóm hàng được mua online nhiều thì cửa hàng mới nên có kênh bán online đi kèm; nhóm ít người mua online thì vị trí cửa hàng quan trọng hơn. Bấm một dòng để chọn ngành, gợi ý chi tiết nằm ở thẻ Thị trường.',
            'How to read: if many people buy the group online, a new store should sell online too; if few do, location matters more. Click a row to pick the industry; detailed suggestions are in the Market tab.',
          )}</li>
        </ul>
      </div>
    </div>
  );
}
