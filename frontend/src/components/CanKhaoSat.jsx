import { CheckSquareOutlined } from '@ant-design/icons';
import { CAN_KHAO_SAT } from '../utils/danhGia';
import { useLang } from '../i18n/useLang';

// "Trước khi mở cửa hàng, cần khảo sát thêm": những yếu tố quyết định lời lỗ mà hệ thống
// không có dữ liệu. Nói rõ để nhà đầu tư dùng kết quả đúng mục đích (chọn nơi đi khảo sát).
export default function CanKhaoSat({ open = false }) {
  const { tr, tx } = useLang();
  return (
    <details className="ml-khao-sat" open={open}>
      <summary><CheckSquareOutlined /> {tr('Trước khi mở cửa hàng, cần khảo sát thêm', 'Before opening a store, check on site')}</summary>
      <ul>
        {CAN_KHAO_SAT.map((pair) => <li key={pair[0]}>{tx(pair)}</li>)}
      </ul>
      <p className="ml-note">
        {tr(
          'Hệ thống chưa có các dữ liệu này, nên kết quả dùng để chọn nơi đi khảo sát, không thay cho khảo sát.',
          'The system has none of this data, so its results pick where to survey; they do not replace a survey.',
        )}
      </p>
    </details>
  );
}
