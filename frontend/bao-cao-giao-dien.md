# Thiết kế giao diện, bản đồ, trực quan hóa và tìm kiếm

Người phụ trách: Nguyễn Anh Thư

## 1. Tổng quan

Giao diện MarLens là web app chạy trên trình duyệt, xây dựng bằng React và Vite, hiển thị bản đồ bằng WeMap. Frontend lấy dữ liệu từ backend FastAPI qua REST API. Mọi lời gọi API đi qua một tệp chung là `src/api/client.js`.

## 2. Bố cục và các màn hình

Giao diện gồm thanh điều hướng bên trái, bảng điều khiển và vùng bản đồ.

| Màn hình | Đường dẫn | Chức năng chính |
|---|---|---|
| Bản đồ | `/ban-do` | Bật/tắt lớp, tô màu theo dân số hoặc mật độ, xem thông tin khu vực |
| Tìm kiếm | `/tim-kiem` | Tìm tỉnh, xã (có dấu hoặc không dấu) và địa chỉ, lọc, bay tới kết quả |
| Phân tích | `/phan-tich` | Chọn ngành, chỉnh trọng số MPI, xem bảng xếp hạng |
| So sánh | `/so-sanh` | So sánh 2–3 khu vực bằng bảng và biểu đồ |
| Nguồn dữ liệu | `/nguon-du-lieu` | Xem nguồn, kỳ số liệu và ghi chú độ tin cậy |

Màn hình Phân tích do TV4 phụ trách chính, TV3 hỗ trợ. Màn hình Nguồn dữ liệu do TV5 phụ trách.

## 3. Bản đồ dùng chung

Bản đồ chỉ được tạo một lần và giữ nguyên khi chuyển màn hình. Các màn hình không tự tạo bản đồ mà dùng chung đối tượng bản đồ qua `useMap()`. Cách này tránh tải lại bản đồ và giữ được vị trí đang xem.

Các lớp bản đồ gồm ranh giới tỉnh, xã/phường và điểm bán (OpenStreetMap). Phạm vi ranh giới là 34 tỉnh, thành; dữ liệu cấp xã làm thí điểm tại Hà Nội.

## 4. Trực quan hóa

- Dân số và mật độ được tô theo thang 5 bậc màu, từ vàng nhạt (thấp) đến đỏ đậm (cao).
- Khu vực thiếu dữ liệu được tô xám và ghi "Chưa có dữ liệu", không tự điền số 0.
- Số liệu mô phỏng có nhãn "Mô phỏng".
- Số được viết theo kiểu Việt Nam, ví dụ 48.200 và 12,5.

## 5. Tìm kiếm

Người dùng tìm tên tỉnh, xã có dấu hoặc không dấu, tìm địa chỉ qua WeGeocoder, lọc theo dân số và mật độ. Bấm vào một kết quả thì bản đồ bay tới vị trí đó.

## 6. Kiểm thử giao diện

| Nội dung | Kết quả |
|---|---|
| Chrome | [Điền] |
| Edge | [Điền] |
| Chế độ điện thoại (DevTools) | [Điền] |
| `npm run build` và `npm run preview` | [Điền] |
| Lỗi trong Console | [Điền] |

Lỗi đã gặp: bản preview (cổng 4173) không tải được dữ liệu do backend chưa cho phép origin này (CORS). [Điền cách đã khắc phục]

## 7. Hạn chế

- Dữ liệu cấp xã mới có cho Hà Nội.
- Bản đồ nền và tìm địa chỉ phụ thuộc dịch vụ WeMap và kết nối mạng.
- [Điền hạn chế khác nhận thấy khi kiểm thử]

## 8. Hình ảnh giao diện

[Chèn ảnh các màn hình final]
