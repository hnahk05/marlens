# Đánh giá MPI — Giai đoạn 5

> **Bản cũ (Hà Nội, 5 chỉ tiêu, 6 ngành).** Giữ để đối chiếu với báo cáo các giai đoạn trước. Số liệu hiện tại: [đánh giá MPI Đà Nẵng](danh_gia_mpi_da_nang.md).

**Nguồn kiểm chứng:** chạy lại `POST /api/mpi` của `develop` tại `4245397` trên PostGIS 3.7.0 nhúng, với bốn bảng nạp từ [seed demo](../backend/sql/seed.sql) và [hai view của app](../backend/sql/views.sql). Địa bàn: Hà Nội (`01`), 126 xã/phường; dân số và diện tích năm 2025, POI OpenStreetMap tháng 12/2026. CSDL có 6.998/6.998 POI gắn mã xã. Đây là kết quả từ cùng API mà màn hình Phân tích dùng, không phải lần chạy lại WeMap hoặc WeRouting trên trình duyệt.

## Kết quả mặc định: 6 ngành, mỗi ngành 126/126 địa bàn có điểm

Đã đối chiếu điểm và hạng giữa `xep_hang` và GeoJSON theo mã xã, cũng như tổng điểm đóng góp đối với cả 6 ngành. Điểm bên dưới làm tròn hai chữ số để trình bày; thứ hạng dùng điểm chưa làm tròn.

| Ngành | Địa bàn hạng 1 | MPI |
|---|---|---:|
| Làm đẹp – mỹ phẩm | Bạch Mai (`00292`) | 80,33 |
| Nhà cửa – Đời sống | Hoàn Kiếm (`00070`) | 85,75 |
| Thời trang | Bạch Mai (`00292`) | 78,23 |
| Bách hóa – Thực phẩm | Văn Miếu – Quốc Tử Giám (`00226`) | 77,65 |
| Điện thoại – Điện tử | Hoàn Kiếm (`00070`) | 77,62 |
| Ăn uống | Bạch Mai (`00292`) | 75,96 |

### Hai ngành trong demo

| Hạng | Mỹ phẩm | MPI | Ăn uống | MPI |
|---:|---|---:|---|---:|
| 1 | Bạch Mai | 80,33 | Bạch Mai | 75,96 |
| 2 | Hoàn Kiếm | 78,44 | Tương Mai | 73,04 |
| 3 | Tương Mai | 77,61 | Văn Miếu – Quốc Tử Giám | 69,38 |
| 4 | Hà Đông | 77,45 | Hà Đông | 68,38 |
| 5 | Văn Miếu – Quốc Tử Giám | 76,46 | Hoàn Kiếm | 66,05 |

Hai ngành có **cùng 5 địa bàn dẫn đầu, khác thứ tự**. Mỹ phẩm dùng trọng số 25/25/15/20/15%; Ăn uống dùng 20/30/25/0/25% và đổi nhóm đối thủ. Hoàn Kiếm từ hạng 2 xuống hạng 5: mất phần đóng góp bưu cục khi đổi ngành, đồng thời có 895 POI `an_uong` trong bộ dữ liệu, cho điểm thành phần đối thủ bằng 0 sau khi đảo chiều. Không gọi toàn bộ 895 POI là nhà hàng: mã này gồm nhà hàng, cà phê và đồ ăn nhanh. Chi tiết từng địa bàn: [kịch bản GĐ4](kich_ban.md).

## Độ nhạy: thay trọng số, giữ nguyên ngành Mỹ phẩm và dữ liệu

Thứ tự chỉ tiêu: dân số / mật độ / điểm bán / bưu cục / đối thủ. Số trùng là giao của hai tập mã xã trong top 10, **không phải số địa bàn giữ nguyên hạng**. Cả ba kịch bản có 126/126 địa bàn có điểm.

| Kịch bản | Trọng số (%) | Trùng top 10 mặc định | Hạng 1 | Thay đổi so với mặc định |
|---|---|---:|---|---|
| Mặc định | 25 / 25 / 15 / 20 / 15 | 10/10 | Bạch Mai (80,33) | Mốc so sánh |
| Ưu tiên dân cư | 40 / 35 / 10 / 10 / 5 | 10/10 | Hoàn Kiếm (78,63) | Cùng 10 địa bàn; đổi vị trí dẫn đầu |
| Ưu tiên bưu cục | 15 / 15 / 10 / 50 / 10 | 9/10 | Bạch Mai (86,92) | Ngọc Hà vào hạng 10 thay Giảng Võ |

Kết luận: nhóm địa bàn dẫn đầu tương đối ổn định **trong ba cấu hình đã thử**, nhưng hạng 1 và ranh giới top 10 có thể đổi. Không suy rộng sang bộ trọng số khác hay kỳ dữ liệu khác. Xem [bảng top 10 chi tiết](do_nhay.md).

## Giới hạn khi diễn giải

- Độ phủ theo số xã có ít nhất một POI được ghi nhận: Mỹ phẩm **21/126**, Nhà cửa **28/126**, Ăn uống **88/126**. Đây là độ phủ ghi nhận, không phải tỷ lệ cửa hàng thực tế được thu thập. `0` nghĩa là không ghi nhận điểm trong bộ đã nạp; `null` là thiếu đầu vào. 126/126 có điểm không chứng minh OSM đầy đủ.
- Điểm MPI dùng để ưu tiên khảo sát, không phải xác suất thành công hay dự báo doanh thu. Khoảng cách bưu cục trong MPI là khoảng cách địa lý, không phải quãng đường/thời gian WeRouting.
- Không so điểm tuyệt đối giữa hai ngành như thể cùng đo một kết quả: bộ trọng số và nhóm đối thủ khác nhau. Không so trực tiếp hai lần chuẩn hóa trên hai tập địa bàn khác nhau.

## Cách tái kiểm tra

Dựng CSDL **demo riêng** từ `schema.sql`, `seed.sql` và `views.sql` theo [README](../README.md) rồi mở Phân tích. Chọn Hà Nội, lần lượt tính Mỹ phẩm và Ăn uống với trọng số mặc định. Nhập ba tỷ lệ ở bảng độ nhạy để kiểm tra lại trong cùng ngành. Có thể gọi trực tiếp `POST /api/mpi` với `ma_tinh: "01"` và mã ngành; bỏ `trong_so` để dùng mặc định, gửi đủ các trọng số nếu muốn tái lập kịch bản tùy chỉnh. Không chạy lại `seed.sql` trên CSDL đang dùng chung vì script xóa và nạp lại dữ liệu.
