# MarLens — Đặc tả MPI (TV4)

**Trạng thái:** Tài liệu GĐ1. Nhóm đã thống nhất quy tắc xử lý dữ liệu thiếu bên dưới; không cần xác nhận lại trước khi triển khai bộ tính MPI. Tài liệu này chưa phải hợp đồng API chính thức.

## Mục đích

MPI là điểm từ 0 đến 100 dùng để xếp hạng các xã/phường Hà Nội cần ưu tiên khảo sát theo ngành đã chọn. Kịch bản demo: shop mỹ phẩm online chọn khu vực mở điểm giao nhận, sau đó thử đổi sang ngành Ăn uống. MPI không dự báo doanh thu hay đo trực tiếp nhu cầu khách hàng.

## Chỉ tiêu và công thức

| Mã chỉ tiêu | Ý nghĩa | Chiều | Đơn vị |
|---|---|---|---|
| `dan_so` | Tổng dân số | Cao hơn có lợi | người |
| `mat_do` | Mật độ dân số | Cao hơn có lợi | người/km² |
| `so_diem_ban` | Số điểm bán lẻ được ghi nhận | Cao hơn có lợi | điểm |
| `khoang_cach_buu_cuc` | Khoảng cách tới bưu cục gần nhất | Thấp hơn có lợi | km |
| `so_doi_thu` | Số đối thủ thuộc ngành đang chọn được ghi nhận | Thấp hơn có lợi | điểm |

1. Chuẩn hóa từng chỉ tiêu trong cùng tập khu vực bằng `x = (v - min) / (max - min)`. Lấy `min` và `max` từ các giá trị hữu hạn của chỉ tiêu đó, kể cả ở vùng thiếu chỉ tiêu khác. Với chỉ tiêu chiều âm, dùng `1 - x`. Nếu các giá trị hợp lệ đều bằng nhau, gán `0,5` cho các giá trị hợp lệ; giá trị thiếu vẫn thiếu.
2. Trọng số phải hữu hạn, không âm và có ít nhất một trọng số dương. Chia từng trọng số cho tổng để tổng sau chuẩn hóa bằng 1. Điểm là `MPI = 100 × Σ(wᵢ × xᵢ)`, với `xᵢ` là điểm đã xét chiều tác động.
3. Xếp hạng giảm dần trước khi làm tròn điểm hiển thị. Đồng điểm thì đồng hạng theo mẫu `1, 1, 3`.
4. Khi tích hợp chọn ngành, dùng bộ mặc định bên dưới nếu người dùng không gửi trọng số. Riêng GĐ2 chỉ tính dân số và mật độ; cần ghi rõ cấu hình này thay vì trình bày như kết quả đủ 5 chỉ tiêu.

## Trọng số mặc định theo ngành

| Ngành | Dân số | Mật độ | Điểm bán | Bưu cục | Đối thủ |
|---|---:|---:|---:|---:|---:|
| Làm đẹp – mỹ phẩm | 25% | 25% | 15% | 20% | 15% |
| Nhà cửa – Đời sống | 30% | 20% | 15% | 20% | 15% |
| Thời trang | 25% | 25% | 20% | 15% | 15% |
| Bách hóa – Thực phẩm | 35% | 30% | 0% | 5% | 30% |
| Điện thoại – Điện tử | 25% | 20% | 25% | 15% | 15% |
| Ăn uống | 20% | 30% | 25% | 0% | 25% |

Bách hóa không tính điểm bán để tránh dùng siêu thị và cửa hàng tiện lợi vừa làm điểm bán, vừa làm đối thủ. Kịch bản Ăn uống không tính khoảng cách bưu cục vì không dựa vào giao hàng qua bưu cục.

## Ví dụ tính tay — số liệu mô phỏng

Dùng trọng số mặc định Mỹ phẩm. Các vùng A, B, C không đại diện cho xã/phường thật.

| Vùng | Dân số | Mật độ | Điểm bán | Bưu cục (km) | Đối thủ | Điểm thành phần theo thứ tự bảng trên | MPI | Hạng |
|---|---:|---:|---:|---:|---:|---|---:|---:|
| A | 60.000 | 20.000 | 20 | 3 | 8 | 1 / 1 / 1 / 0 / 0 | 65 | 1 |
| B | 40.000 | 15.000 | 15 | 2 | 5 | 0,5 / 0,5 / 0,5 / 0,5 / 0,5 | 50 | 2 |
| C | 20.000 | 10.000 | 10 | 1 | 2 | 0 / 0 / 0 / 1 / 1 | 35 | 3 |

Ví dụ: A đạt `100 × (0,25 × 1 + 0,25 × 1 + 0,15 × 1 + 0,20 × 0 + 0,15 × 0) = 65`. Bộ kiểm thử đối chiếu điểm và hạng với bảng này trên dữ liệu mô phỏng.

## Bộ tính GĐ1 và cách chạy kiểm thử

- [Danh mục 6 ngành](../backend/app/mpi/nganh.json) lưu tên ngành, mã POI đối thủ, thẻ OSM và trọng số mặc định. GĐ1 chưa tải POI hay gọi API theo ngành.
- [`tinh_mpi(df, trong_so, chieu)`](../backend/app/mpi/mpi.py) nhận bảng chỉ tiêu đã chuẩn bị, trọng số và chiều `1` hoặc `-1`. Hàm trả bảng xếp hạng, giữ nguyên dữ liệu đầu vào và thêm các cột `tp_<mã_chỉ_tiêu_đang_dùng>`, `mpi`, `hang`, `thieu_du_lieu`. Điểm/hạng thiếu ở dạng giá trị thiếu của pandas; khi làm API cần chuyển thành JSON `null`.
- Từ gốc repo, dùng môi trường đã có `pandas` và `pytest` (phiên bản Python theo quy ước nhóm: 3.12):

  ```text
  pytest backend/tests -q
  ```

  Bộ kiểm thử MPI không cần database, dữ liệu thật hay WeMap.

## Gọi bộ tính theo ngành — GĐ3

TV2 có thể gọi hàm Python sau trong router, không cần tự tính lại trọng số hoặc điểm thành phần:

```python
from app.mpi.mpi import tinh_mpi_theo_nganh

ket_qua = tinh_mpi_theo_nganh("01", "my_pham")
```

- Bỏ `trong_so` hoặc truyền `None` để dùng mặc định từ `nganh.json`. Bộ trọng số tùy chỉnh thay thế toàn bộ bộ mặc định; chỉ tiêu không truyền có trọng số `0`. Mã ngành hoặc trọng số không hợp lệ gây `ValueError`.
- Kết quả gồm `trong_so_da_chuan_hoa` và `xep_hang`. Mỗi dòng xếp hạng có `ma`, `ten`, `mpi`, `hang`, `thanh_phan` (điểm chuẩn hóa của các chỉ tiêu đang dùng) và `thieu_du_lieu`. Giá trị thiếu là `None` trong Python, `null` trong JSON. Router TV2 chịu trách nhiệm xác thực tỉnh, chuyển lỗi thành mã HTTP và ghép `geojson`.
- Dân số và diện tích lấy từ `xa_phuong`. Bộ tính đọc `chi_tieu_xa(ma_xa, so_diem_ban, khoang_cach_buu_cuc)` và `poi_dem(ma_xa, loai, so_luong)` khi cần chỉ tiêu tương ứng. Khoảng cách trong view tính bằng km. Bách hóa chỉ có tổng đối thủ khi có số liệu cho cả `tien_loi` và `sieu_thi` ở xã đó.
- Nếu view chưa có hoặc thiếu dòng dữ liệu, chỉ tiêu tương ứng để `null`. Để phân biệt **không có POI được ghi nhận** với **chưa nạp dữ liệu**, view cần trả `0` tường minh cho trường hợp đã có dữ liệu nhưng không ghi nhận điểm nào. Bộ tính không tự suy ra `0` từ dòng vắng mặt.

Kết quả kiểm tra ba bộ trọng số trên POI Hà Nội của TV1 và cách chạy lại với PostGIS được ghi trong [báo cáo độ nhạy GĐ3](../analysis/do_nhay.md).

## Quy tắc xử lý dữ liệu thiếu — Nhóm đã thống nhất

Chỉ bắt buộc có dữ liệu ở **chỉ tiêu có trọng số lớn hơn `0`**. Ví dụ, nếu khoảng cách bưu cục có trọng số `0` (mặc định ngành Ăn uống), việc thiếu khoảng cách không chặn tính MPI khi các chỉ tiêu có trọng số dương đều đủ dữ liệu. Nếu thiếu giá trị của chỉ tiêu có trọng số dương, không tính điểm hoặc xếp hạng cho vùng đó (`mpi: null`, `hang: null`) và liệt kê mã chỉ tiêu đang thiếu trong `thieu_du_lieu`. Không điền dữ liệu thiếu bằng `0` và không tự phân bổ lại trọng số để bỏ qua chỉ tiêu dương bị thiếu.

## Các điểm cần thống nhất

1. **Đề xuất — Tính điểm trên tập tham chiếu cấp tỉnh trước, lọc hiển thị sau.** Nếu chỉ ẩn C khỏi bảng, B vẫn giữ 50 điểm trong ví dụ trên. Nếu chọn một tập phân tích khác và chuẩn hóa lại, phải ghi rõ tập mới; không so trực tiếp điểm của hai tập.
2. **Cần TV1/TV2 xác nhận — Dữ liệu đầu vào.** Dùng mã tỉnh/xã dạng chuỗi 2/5 ký tự, giữ số 0 đầu; thống nhất kỳ số liệu và phiên bản địa giới; xác định điểm đại diện để đo tới bưu cục. `0` POI chỉ có nghĩa là không ghi nhận điểm nào trong bộ dữ liệu đã nạp cho loại và phạm vi đó. Nếu chưa có dữ liệu, giữ `null`.
3. **Cần TV2 xác nhận — Ranh giới module và API.** GĐ1 dùng `chuan_hoa_min_max(s)` và `tinh_mpi(df, trong_so, chieu)` chạy độc lập bằng pandas. TV2 phụ trách router và hợp đồng `POST /api/mpi`; khi tích hợp, dùng các trường của PDF (`trong_so_da_chuan_hoa`, `xep_hang`, `geojson`) và chuyển dữ liệu thiếu thành `null` trong JSON. GĐ1 chưa nối database, router hay bản đồ.

**Nguồn:** *MarLens_Nhóm 5.pdf* (bản 26 trang, mục 6, 7, 8.4, 10) cho đặc tả triển khai 5 chỉ tiêu; *Ý tưởng MarLens.docx* (mục 7.3, 8) cho bối cảnh sản phẩm. Không dùng công thức 6 thành phần trong Word làm công thức của GĐ1.
