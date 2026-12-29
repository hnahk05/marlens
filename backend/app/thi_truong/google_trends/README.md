# Dữ liệu Google Trends cho màn Nhu cầu khách hàng online

Backend đọc các file ở thư mục này mỗi lần gọi `GET /api/nhu-cau-online/xu-huong` và vẽ thẻ "Xu hướng".
Chưa có file nào thì thẻ "Xu hướng" tự ẩn. Không cần nạp lại cơ sở dữ liệu.

- Tên file = mã ngành: `my_pham.csv`, `thoi_trang.csv`, `nha_cua.csv`, `bach_hoa.csv`,
  `dien_tu.csv`, `an_uong.csv`, `du_lich_luu_tru.csv`. Thêm `so_sanh_nganh.csv` nếu muốn so các ngành trên cùng một thang.
- Mỗi file là file "Mức độ quan tâm theo thời gian" tải nguyên từ trang Google Trends (nút tải xuống),
  không sửa số. Chỉ số 0–100 giữ nguyên như Google công bố; ô "<1" được ghi là 0.
- Sau khi tải, sửa `ngay_tai` trong `nguon.json` thành ngày tải (ví dụ `"2026-12-30"`).
- Bảng "12 tháng gần nhất so với 12 tháng trước" chỉ hiện khi file phủ đủ 24 tháng (chọn khoảng "5 năm qua").

Từ khóa đề xuất (chọn khu vực Đà Nẵng; nếu đường gần như toàn 0 thì chọn Việt Nam, màn hình sẽ ghi khu vực theo file):

| File | Từ khóa |
|---|---|
| my_pham.csv | mỹ phẩm, son môi, kem chống nắng |
| thoi_trang.csv | quần áo, giày, túi xách |
| nha_cua.csv | nội thất, đồ gia dụng |
| bach_hoa.csv | siêu thị, cửa hàng tiện lợi |
| dien_tu.csv | điện thoại, laptop |
| an_uong.csv | quán ăn, cà phê, đặt đồ ăn |
| du_lich_luu_tru.csv | khách sạn, homestay, resort |
| so_sanh_nganh.csv | mỹ phẩm, quần áo, nội thất, điện thoại, khách sạn |
