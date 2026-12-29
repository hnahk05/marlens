# Đánh giá MPI — Đà Nẵng, GĐ6

**Nguồn:** gọi `POST /api/mpi` với `ma_tinh: "48"` ngày 27/12/2026, dữ liệu từ `backend/sql/seed.sql.gz` và hai view trong [views.sql](../backend/sql/views.sql), chạy trên PostGIS nhúng cục bộ. Địa bàn: 94 xã/phường của Đà Nẵng (gồm Quảng Nam cũ), **93 có điểm và hạng**, đặc khu Hoàng Sa không xếp hạng. Mô hình 7 chỉ tiêu, 7 ngành, trọng số mặc định trong [mpi.md](../docs/mpi.md).

Bản Hà Nội 5 chỉ tiêu của các giai đoạn trước giữ ở [đánh giá GĐ5](danh_gia_mpi_gd5.md) để đối chiếu, không dùng để thuyết trình bản hiện tại.

## Top 5 của 7 ngành

| Ngành | Hạng 1 | Hạng 2 | Hạng 3 | Hạng 4 | Hạng 5 |
|---|---|---|---|---|---|
| Làm đẹp – mỹ phẩm | Thanh Khê 80,28 | Hải Châu 77,37 | An Hải 61,88 | Ngũ Hành Sơn 57,89 | Hoà Cường 55,78 |
| Nhà cửa – Đời sống | Hải Châu 77,20 | Thanh Khê 67,80 | Hoà Cường 60,43 | An Hải 59,37 | Ngũ Hành Sơn 55,36 |
| Thời trang | Thanh Khê 77,34 | Hải Châu 69,41 | An Hải 64,48 | Ngũ Hành Sơn 58,48 | Hoà Cường 54,24 |
| Bách hóa – Thực phẩm | Thanh Khê 93,43 | Hải Châu 70,08 | Hoà Cường 56,93 | An Khê 50,92 | Hoà Khánh 49,23 |
| Điện thoại – Điện tử | Hải Châu 71,98 | An Hải 61,50 | Thanh Khê 61,47 | Ngũ Hành Sơn 60,06 | Hoà Cường 53,44 |
| Ăn uống | Thanh Khê 62,95 | Hải Châu 51,73 | An Hải 51,15 | Ngũ Hành Sơn 43,83 | Hoà Cường 41,79 |
| Du lịch – lưu trú | Sơn Trà 75,67 | Hải Vân 69,69 | Bà Nà 57,61 | Hải Châu 53,74 | Hoà Cường 51,57 |

Không so điểm tuyệt đối giữa hai ngành: trọng số và nhóm đối thủ khác nhau.

## Vì sao các khu vực này đứng đầu

Số trong ngoặc là điểm đóng góp vào MPI.

- **Mỹ phẩm, Thanh Khê:** dân số (20,00) và mật độ (20,00) đều cao nhất thành phố, gần bưu cục (19,58). Điểm bán chỉ góp 3,24. Phần đối thủ góp trọn 10 điểm vì OSM **chưa ghi nhận** cửa hàng mỹ phẩm nào ở đây, nên phải khảo sát lại.
- **Mỹ phẩm, Hải Châu:** sức mua ước lượng cao nhất thành phố (15,00), gần bưu cục (19,97). Cũng chưa ghi nhận đối thủ.
- **Ăn uống:** cùng 5 phường và cùng thứ tự với Mỹ phẩm, nhưng khoảng cách hẹp lại: Hải Châu chỉ hơn An Hải 0,58 điểm vì có 499 điểm ăn uống được ghi nhận, phần đối thủ chỉ còn 2,55/20.
- **Du lịch, Sơn Trà:** nhiều nơi tham quan nhất (47 nơi, góp 45,00), 27 cơ sở lưu trú. Ngũ Hành Sơn có nhiều cơ sở lưu trú nhất (272), phần đối thủ bằng 0.

## Độ nhạy trọng số — Mỹ phẩm

Thứ tự: dân số / mật độ / điểm bán / bưu cục / đối thủ / sức mua / tham quan. Số trùng là số khu vực chung với top 10 mặc định, không phải số khu vực giữ nguyên hạng. Trọng số được chia lại cho tổng bằng 1.

| Kịch bản | Trọng số | Trùng top 10 | Hạng 1 | Thay đổi |
|---|---|---:|---|---|
| Mặc định | 20/20/15/20/10/15/0 | 10/10 | Thanh Khê 80,28 | Mốc so sánh |
| Ưu tiên dân cư | 35/30/10/10/5/10/0 | 9/10 | Thanh Khê 86,93 | Hoà Xuân vào, Hội An Tây ra |
| Ưu tiên bưu cục | 10/10/10/50/10/10/0 | 10/10 | Hải Châu 87,09 | Đổi vị trí dẫn đầu |
| Ưu tiên sức mua | 10/10/15/15/10/40/0 | 8/10 | Hải Châu 84,07 | Hội An, Hội An Đông vào; An Khê, Hoà Khánh ra |
| Bỏ đối thủ | 20/20/15/20/0/15/0 | 9/10 | Thanh Khê 78,09 | Hội An vào, Hội An Tây ra |
| Bỏ sức mua | 20/20/15/20/10/0/0 | 9/10 | Thanh Khê 85,67 | Hoà Xuân vào, Hội An Tây ra |
| Bỏ dân số | 0/20/15/20/10/15/0 | 9/10 | Hải Châu 80,49 | Hội An Đông vào, Hoà Khánh ra |
| Bỏ mật độ | 20/0/15/20/10/15/0 | 10/10 | Hải Châu 79,66 | Đổi vị trí dẫn đầu |

Top 10 mặc định: Thanh Khê, Hải Châu, An Hải, Ngũ Hành Sơn, Hoà Cường, An Khê, Hoà Khánh, Cẩm Lệ, Sơn Trà, Hội An Tây.

Trong 8 cấu hình đã thử, Thanh Khê và Hải Châu luôn chiếm hai hạng đầu; nhóm top 10 giữ từ 8 đến 10 khu vực. Hạng 1 đổi giữa hai phường này, nên khảo sát cả hai. Không suy rộng sang bộ trọng số khác.

Dân số và mật độ tương quan cao (Spearman 0,90 trên 93 khu vực), nên cộng cả hai làm yếu tố dân cư nặng hơn. Bỏ một trong hai thì top 10 vẫn giữ 9–10 khu vực, nhưng hạng 1 chuyển sang Hải Châu.

## Gộp điểm tham quan

OSM vẽ từng ngôi tháp Mỹ Sơn thành một điểm riêng, nên khi đếm thẳng, Thu Bồn có 91 điểm tham quan và đứng đầu ngành Du lịch (75,02), dù chỉ có 1 cơ sở lưu trú được ghi nhận. Hiện các điểm nối nhau dưới 50 m tính là một nơi.

| Cách đếm | Thu Bồn (nơi) | Hội An (nơi) | Sơn Trà (nơi) | Top 3 Du lịch | Hạng Thu Bồn |
|---|---:|---:|---:|---|---:|
| Đếm thẳng | 91 | 77 | 88 | Thu Bồn, Sơn Trà, Hải Châu | 1 |
| 30 m | 18 | 48 | 52 | Sơn Trà, Hải Vân, Bà Nà | 7 |
| **50 m (đang dùng)** | **16** | **37** | **47** | **Sơn Trà, Hải Vân, Bà Nà** | **7** |
| 75 m | 14 | 23 | 44 | Sơn Trà, Hải Vân, Bà Nà | 7 |
| 100 m | 10 | 15 | 42 | Sơn Trà, Hải Vân, Bà Nà | 9 |
| 150 m | 8 | 9 | 41 | Sơn Trà, Hải Vân, Bà Nà | 9 |

Top 3 giống nhau ở mọi khoảng cách từ 30 đến 150 m. Chọn 50 m vì đủ để gộp tháp Mỹ Sơn mà chưa nối phần lớn phố cổ Hội An thành một nơi. Đây là lựa chọn của nhóm, không phải ngưỡng đo được.

## Giới hạn

- **Đối thủ bằng 0 thường là thiếu dữ liệu.** Số khu vực có ít nhất một đối thủ được ghi nhận, trên 93: Mỹ phẩm **5**, Nhà cửa **9**, Thời trang **17**, Điện tử **17**, Bách hóa **33**, Du lịch **48**, Ăn uống **51**. Cả thành phố chỉ có 10 điểm mỹ phẩm và 17 điểm nhà cửa trên OSM. App ghi "chưa ghi nhận đối thủ", không coi là điểm mạnh; điểm MPI vẫn tính theo số đã ghi nhận.
- **Điểm tham quan chưa lọc theo chất lượng.** 230/664 điểm không có tên. Nhiều điểm ở Hải Vân và Sơn Trà là điểm ngắm cảnh hoặc ghi chú dọc đường ("Great View of the Bay", "Rào chắn"). Hải Vân hạng 2 chủ yếu nhờ các điểm này, nên không kết luận đây là nơi hút khách thứ hai thành phố.
- **Sức mua là ước lượng gián tiếp**; 66/94 xã/phường bằng 0. Hệ số 3 và 5 do nhóm chọn.
- MPI chọn nơi khảo sát trước, không dự báo doanh thu.

## Cách tái kiểm tra

Khởi động app theo [README](../README.md), mở **Phân tích**, chọn ngành, bấm **Tính**. Nhập các bộ trọng số ở bảng trên để kiểm tra độ nhạy. CSDL cũ phải chạy lại `backend/sql/views.sql`.
