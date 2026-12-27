# Chuyển MarLens sang TP Đà Nẵng

**Mục đích.** Bài tập: web bản đồ một tỉnh/thành (Đà Nẵng) với 6 lớp dữ liệu, hiển thị bằng WeMap SDK.

**Cách làm đã chọn.** Giữ các màn hình và logic gốc của MarLens (Bản đồ, Tìm kiếm & Lọc, Phân tích MPI, Nguồn dữ liệu, song ngữ), đổi phạm vi từ Hà Nội sang Đà Nẵng và thêm hai lớp còn thiếu: đường phố, công ty. Phương án đã loại: viết lại từ đầu (mất logic gốc, trái yêu cầu); chứa song song Hà Nội và Đà Nẵng (thừa so với đề bài).

| Lớp | Nguồn | Cách hiển thị |
| --- | --- | --- |
| Địa giới thành phố | Vietnamese Provinces Database | Viền, nền |
| 94 xã/phường/đặc khu | như trên | Viền, bấm xem số liệu |
| Đường phố, ngõ/kiệt | OpenStreetMap | Vector tile theo vùng nhìn; phóng to mới hiện ngõ |
| POI | OpenStreetMap | Điểm, lọc theo loại |
| Dân số theo xã/phường | Bảng trên Wikipedia tiếng Việt | Tô màu theo dân số hoặc mật độ |
| Công ty | OpenStreetMap + Overture Maps, ghi nguồn từng điểm | Điểm gom cụm, lọc theo nhóm |

**Ràng buộc.** Nền bản đồ vẫn là WeMap với token trong `frontend/.env`. Không lấy dữ liệu từ Google Maps. Số liệu không chắc phải ghi rõ ở trang Nguồn dữ liệu.

**Quyết định của người làm.**
- Đặc khu Hoàng Sa có trên bản đồ và thống kê, nhưng không vào xếp hạng MPI vì không có dân số thường trú; giữ lại thì khoảng cách tới bưu cục ở đảo làm lệch thang điểm của 93 xã/phường còn lại.
- "Công ty" là điểm có tên doanh nghiệp (công ty, TNHH, cổ phần...) hoặc được nguồn phân loại là văn phòng công ty/nhà sản xuất. Đây không phải danh sách đăng ký kinh doanh.
