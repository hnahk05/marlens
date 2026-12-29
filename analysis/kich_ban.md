# Kịch bản demo GĐ4 — Mỹ phẩm và Ăn uống tại Hà Nội

> **Bản cũ (Hà Nội, 5 chỉ tiêu, 6 ngành).** Giữ để đối chiếu với báo cáo các giai đoạn trước. Số liệu hiện tại: [đánh giá MPI Đà Nẵng](danh_gia_mpi_da_nang.md).

**Câu hỏi:** Shop mỹ phẩm online nên khảo sát xã/phường nào để mở điểm giao nhận? Nếu đổi sang kịch bản mở quán ăn thì các vị trí ưu tiên thay đổi thế nào?

## Các bước demo

1. Chạy backend với PostGIS đã nạp dân số, địa giới 126 xã/phường Hà Nội và 6.998 POI của TV1; áp dụng [hai view GĐ3](../backend/sql/views.sql). Chạy frontend với `VITE_API_URL` và token WeMap như hướng dẫn [README](../README.md).
2. Mở **Phân tích**. Chọn **Làm đẹp – mỹ phẩm**. Kiểm tra năm trọng số mặc định: **25 / 25 / 15 / 20 / 15%**. Bấm **Tính**.
3. Xem **Bạch Mai** đứng đầu. Mở chi tiết dòng để đọc đóng góp từng chỉ tiêu; bấm tên hoặc dòng để bay tới ranh giới tương ứng. Đối chiếu màu MPI với chú giải. Dòng không đủ dữ liệu (nếu có) không có điểm/hạng và trên bản đồ có màu xám.
4. Đổi sang **Ăn uống**. Bảng và lớp MPI của lần tính trước được xóa, trọng số mặc định đổi thành **20 / 30 / 25 / 0 / 25%**. Bấm **Tính**. So sánh hạng của Tương Mai, Văn Miếu – Quốc Tử Giám và Hoàn Kiếm.
5. Nếu thử chỉnh trọng số, bấm **Về mặc định** rồi **Tính** để quay lại kết quả trong hai bảng dưới.

## Kết quả API với trọng số mặc định

Đã gọi trực tiếp `POST /api/mpi` với `ma_tinh: "01"`, lần lượt `nganh: "my_pham"` và `nganh: "an_uong"`, không truyền `trong_so`. API trên nền `develop` commit `21f04d1` chạy với PostGIS 3.7.0 nhúng cục bộ; mỗi lần trả 126 vùng có điểm. Số trong ngoặc là **điểm đóng góp** `100 × trọng số chuẩn hóa × điểm thành phần`, không phải giá trị dân số/POI gốc. Điểm chỉ làm tròn khi hiển thị.

### Làm đẹp – mỹ phẩm

| Hạng | Xã/phường | MPI | Vì sao điểm cao theo mô hình |
|---:|---|---:|---|
| 1 | Bạch Mai (`00292`) | 80,33 | Mật độ (19,89), tiếp cận bưu cục (19,55) và điểm đối thủ (15,00) đều cao. |
| 2 | Hoàn Kiếm (`00070`) | 78,44 | Đạt tối đa ở mật độ (25,00) và điểm bán (15,00), bưu cục đóng góp 19,89. Điểm đối thủ chỉ đóng góp 4,74. |
| 3 | Tương Mai (`00322`) | 77,61 | Dân số (18,15), mật độ (17,32) và bưu cục (19,25) cùng hỗ trợ; đối thủ đóng góp tối đa 15,00. |
| 4 | Hà Đông (`09556`) | 77,45 | Dân số và bưu cục đóng góp tối đa (25,00 và 20,00); mật độ thấp hơn các phường dẫn đầu (9,24). |
| 5 | Văn Miếu – Quốc Tử Giám (`00226`) | 76,46 | Mật độ gần tối đa (24,94), bưu cục đóng góp 19,51; điểm bán chỉ 3,16. |

### Ăn uống

| Hạng | Xã/phường | MPI | Vì sao điểm cao theo mô hình |
|---:|---|---:|---|
| 1 | Bạch Mai (`00292`) | 75,96 | Mật độ (23,87) và điểm đối thủ ăn uống (23,85) cao; điểm bán đóng góp 14,47. |
| 2 | Tương Mai (`00322`) | 73,04 | Đóng góp đối thủ gần tối đa (24,58), kết hợp với mật độ (20,78) và dân số (14,52). |
| 3 | Văn Miếu – Quốc Tử Giám (`00226`) | 69,38 | Mật độ gần tối đa (29,93) và điểm đối thủ 23,10, bù cho đóng góp điểm bán thấp (5,26). |
| 4 | Hà Đông (`09556`) | 68,38 | Dân số đạt tối đa (20,00) và chỉ tiêu đối thủ đóng góp 23,60; mật độ đóng góp 11,09. |
| 5 | Hoàn Kiếm (`00070`) | 66,05 | Mật độ (30,00) và điểm bán (25,00) đều tối đa, nhưng chỉ tiêu đối thủ ăn uống đóng góp 0 điểm theo mô hình. |

Hai ngành **giữ nguyên 5 địa bàn nhưng đổi thứ tự**. Ăn uống bỏ trọng số bưu cục, tăng mật độ, điểm bán và đối thủ; đồng thời đếm đối thủ là quán ăn/cà phê/đồ ăn nhanh thay vì cửa hàng mỹ phẩm. Hoàn Kiếm mất gần 20 điểm đóng góp bưu cục và có điểm thành phần đối thủ ăn uống bằng 0. **Điểm thành phần 0 không có nghĩa là không có đối thủ**: chỉ tiêu này xét chiều nghịch. Không so chênh lệch điểm giữa hai ngành như chênh lệch tiềm năng tuyệt đối.

Kết quả dùng để chọn nơi khảo sát. OSM có thể bỏ sót điểm; khoảng cách bưu cục là khoảng cách địa lý, không phải thời gian giao nhận. Trước khi quyết định cần kiểm tra nhu cầu, chi phí và điều kiện thực tế.
