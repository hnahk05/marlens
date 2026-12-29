# MarLens — Đặc tả MPI (TV4)

**Trạng thái:** Cập nhật GĐ6 (27/12/2026): Đà Nẵng, 7 chỉ tiêu, 7 ngành. Kết quả và độ nhạy: [đánh giá MPI Đà Nẵng](../analysis/danh_gia_mpi_da_nang.md). Hợp đồng API: [api.md](api.md). Các mục ghi GĐ1, GĐ3 là phần viết ở giai đoạn đó.

## Mục đích

MPI là điểm từ 0 đến 100 dùng để xếp hạng các xã/phường Đà Nẵng cần ưu tiên khảo sát theo ngành đã chọn. Kịch bản demo: shop mỹ phẩm online chọn khu vực mở điểm giao nhận, sau đó thử đổi sang ngành Ăn uống. MPI không dự báo doanh thu hay đo trực tiếp nhu cầu khách hàng.

## Chỉ tiêu và công thức

| Mã chỉ tiêu | Ý nghĩa | Chiều | Đơn vị |
|---|---|---|---|
| `dan_so` | Tổng dân số | Cao hơn có lợi | người |
| `mat_do` | Mật độ dân số | Cao hơn có lợi | người/km² |
| `so_diem_ban` | Số điểm bán lẻ được ghi nhận | Cao hơn có lợi | điểm |
| `khoang_cach_buu_cuc` | Khoảng cách tới bưu cục gần nhất | Thấp hơn có lợi | km |
| `so_doi_thu` | Số đối thủ thuộc ngành đang chọn được ghi nhận | Thấp hơn có lợi | điểm |
| `suc_mua` | Sức mua ước lượng (GĐ6, xem mục dưới) | Cao hơn có lợi | điểm |
| `so_diem_tham_quan` | Số nơi tham quan, di tích, bảo tàng (POI `du_lich`, gộp điểm gần nhau, GĐ6) | Cao hơn có lợi | nơi |

1. Chuẩn hóa từng chỉ tiêu trong cùng tập khu vực bằng `x = (v - min) / (max - min)`. Lấy `min` và `max` từ các giá trị hữu hạn của chỉ tiêu đó, kể cả ở vùng thiếu chỉ tiêu khác. Với chỉ tiêu chiều âm, dùng `1 - x`. Nếu các giá trị hợp lệ đều bằng nhau, gán `0,5` cho các giá trị hợp lệ; giá trị thiếu vẫn thiếu.
2. Trọng số phải hữu hạn, không âm và có ít nhất một trọng số dương. Chia từng trọng số cho tổng để tổng sau chuẩn hóa bằng 1. Điểm là `MPI = 100 × Σ(wᵢ × xᵢ)`, với `xᵢ` là điểm đã xét chiều tác động.
3. Xếp hạng giảm dần trước khi làm tròn điểm hiển thị. Đồng điểm thì đồng hạng theo mẫu `1, 1, 3`.
4. Khi tích hợp chọn ngành, dùng bộ mặc định bên dưới nếu người dùng không gửi trọng số. Riêng GĐ2 chỉ tính dân số và mật độ; cần ghi rõ cấu hình này thay vì trình bày như kết quả đủ 5 chỉ tiêu.

## Trọng số mặc định theo ngành

Từ GĐ6 (27/12/2026), sau khi thêm sức mua và điểm tham quan:

| Ngành | Dân số | Mật độ | Điểm bán | Bưu cục | Đối thủ | Sức mua | Tham quan |
|---|---:|---:|---:|---:|---:|---:|---:|
| Làm đẹp – mỹ phẩm | 20% | 20% | 15% | 20% | 10% | 15% | 0% |
| Nhà cửa – Đời sống | 25% | 15% | 15% | 20% | 15% | 10% | 0% |
| Thời trang | 20% | 20% | 15% | 15% | 15% | 15% | 0% |
| Bách hóa – Thực phẩm | 35% | 30% | 0% | 5% | 25% | 5% | 0% |
| Điện thoại – Điện tử | 20% | 15% | 20% | 15% | 15% | 15% | 0% |
| Ăn uống | 15% | 25% | 20% | 0% | 20% | 10% | 10% |
| Du lịch – lưu trú | 0% | 10% | 15% | 0% | 30% | 0% | 45% |

Bách hóa không tính điểm bán để tránh dùng siêu thị và cửa hàng tiện lợi vừa làm điểm bán, vừa làm đối thủ. Kịch bản Ăn uống không tính khoảng cách bưu cục vì không dựa vào giao hàng qua bưu cục. Ăn uống có 10% điểm tham quan vì khách du lịch là một phần lớn khách ăn uống ở Đà Nẵng, Hội An.

Du lịch – lưu trú: khách là du khách nên không tính dân số và bưu cục; điểm tham quan có trọng số lớn nhất. Không tính sức mua vì khách sạn 4–5 sao vừa nằm trong sức mua, vừa là đối thủ (cùng lý do với Bách hóa).

Bộ trọng số 5 chỉ tiêu trước GĐ6 (Mỹ phẩm 25/25/15/20/15...) vẫn giữ trong `analysis/do_nhay.py` để báo cáo độ nhạy GĐ3 tái lập được.

## Sức mua ước lượng — GĐ6

Không có số liệu thu nhập hay chi tiêu theo xã/phường, nên sức mua được **ước lượng gián tiếp** từ những nơi thường mọc lên ở khu có nhiều tiền chi tiêu:

```text
suc_mua = số ngân hàng/ATM + 3 × số khách sạn 4–5 sao + 5 × số trung tâm thương mại
```

- Ba thành phần đếm trong ranh giới từng xã/phường từ POI OpenStreetMap, có sẵn trong VIEW `chi_tieu_xa` (cột `so_ngan_hang`, `so_ks_cao_cap`, `so_tttm`, `suc_mua`).
- Hệ số 3 và 5: khách sạn cao cấp và TTTM hiếm hơn nhiều so với ATM (Đà Nẵng có 510 ngân hàng/ATM, 63 khách sạn được nhận là 4–5 sao, 11 TTTM trên OSM) và cho tín hiệu mạnh hơn. Đây là lựa chọn của nhóm, không phải hệ số đo được; có thể đổi trong `backend/sql/views.sql`.
- **Khách sạn 4–5 sao** (hàm `la_ks_cao_cap` trong `views.sql`): dùng thẻ `stars` của OSM (cột `poi.sao`) nếu có; dữ liệu hiện tại hầu như không có thẻ này, nên dùng thêm quy tắc theo tên: khu nghỉ dưỡng ("resort") và thương hiệu cao cấp có ở Đà Nẵng, Hội An (Marriott, Hyatt, InterContinental, Sheraton, Novotel, Pullman, Hilton Da Nang, Meliá, Radisson, Furama, Vinpearl, Crowne Plaza, Mường Thanh Luxury, Wyndham, Four Seasons...). Bỏ tên có motel, hostel, homestay, nhà nghỉ và Tru by Hilton. Quy tắc này bỏ sót khách sạn 4–5 sao mang tên thường và có thể tính nhầm vài resort nhỏ.
- Sức mua là **chỉ báo thay thế** (proxy): nó đo mức độ có ngân hàng, khách sạn cao cấp, TTTM, gần với khu thương mại – du lịch, chứ không đo thu nhập của dân cư. 66/94 xã/phường có sức mua 0 vì OSM chưa ghi ngân hàng/ATM, khách sạn cao cấp hay TTTM nào ở đó, 58 trong số đó là xã (không phải phường). Cần khảo sát thực tế trước khi kết luận.

## Số nơi tham quan — GĐ6

`so_diem_tham_quan` không đếm thẳng POI `du_lich`. Trong từng xã/phường, các điểm nối nhau dưới 50 m được gộp thành một nơi (`ST_ClusterDBSCAN`, `minpoints = 1`, tọa độ mét UTM 49N).

- Lý do: OSM vẽ từng ngôi tháp Mỹ Sơn thành một điểm, nên Thu Bồn có 91 điểm và đứng đầu ngành Du lịch. Sau khi gộp còn 16 nơi, hạng 7.
- Vì sao 50 m: đủ để gộp tháp Mỹ Sơn mà phố cổ Hội An vẫn còn 37 nơi; ở 100 m Hội An chỉ còn 15. Top 3 ngành Du lịch không đổi khi thử từ 30 đến 150 m.
- Hạn chế: chưa phân biệt nơi nổi tiếng với điểm ngắm cảnh nhỏ, và 230/664 điểm không có tên. Lớp điểm trên bản đồ và màn hình Vùng phục vụ vẫn hiện từng điểm gốc.

## Khi số đối thủ bằng 0

`so_doi_thu = 0` nghĩa là OSM chưa ghi nhận điểm nào, có thể do thiếu dữ liệu (ngành Mỹ phẩm: 88/93 khu vực bằng 0). Điểm MPI vẫn tính theo số đã ghi nhận, nhưng phần kết luận không coi đây là điểm mạnh mà ghi "chưa ghi nhận đối thủ trên bản đồ (có thể thiếu dữ liệu)".

## Ví dụ tính tay — số liệu mô phỏng

Dùng bộ trọng số Mỹ phẩm 5 chỉ tiêu trước GĐ6 (25/25/15/20/15). Các vùng A, B, C không đại diện cho xã/phường thật.

| Vùng | Dân số | Mật độ | Điểm bán | Bưu cục (km) | Đối thủ | Điểm thành phần theo thứ tự bảng trên | MPI | Hạng |
|---|---:|---:|---:|---:|---:|---|---:|---:|
| A | 60.000 | 20.000 | 20 | 3 | 8 | 1 / 1 / 1 / 0 / 0 | 65 | 1 |
| B | 40.000 | 15.000 | 15 | 2 | 5 | 0,5 / 0,5 / 0,5 / 0,5 / 0,5 | 50 | 2 |
| C | 20.000 | 10.000 | 10 | 1 | 2 | 0 / 0 / 0 / 1 / 1 | 35 | 3 |

Ví dụ: A đạt `100 × (0,25 × 1 + 0,25 × 1 + 0,15 × 1 + 0,20 × 0 + 0,15 × 0) = 65`. Bộ kiểm thử đối chiếu điểm và hạng với bảng này trên dữ liệu mô phỏng.

## Bộ tính GĐ1 và cách chạy kiểm thử

- [Danh mục 7 ngành](../backend/app/mpi/nganh.json) lưu tên ngành, mã POI đối thủ, thẻ OSM và trọng số mặc định. GĐ1 chưa tải POI hay gọi API theo ngành.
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

ket_qua = tinh_mpi_theo_nganh("48", "my_pham")
```

- Bỏ `trong_so` hoặc truyền `None` để dùng mặc định từ `nganh.json`. Bộ trọng số tùy chỉnh thay thế toàn bộ bộ mặc định; chỉ tiêu không truyền có trọng số `0`. Mã ngành hoặc trọng số không hợp lệ gây `ValueError`.
- Kết quả gồm `trong_so_da_chuan_hoa` và `xep_hang`. Mỗi dòng xếp hạng có `ma`, `ten`, `mpi`, `hang`, `thanh_phan` (điểm chuẩn hóa của các chỉ tiêu đang dùng) và `thieu_du_lieu`. Giá trị thiếu là `None` trong Python, `null` trong JSON. Router TV2 chịu trách nhiệm xác thực tỉnh, chuyển lỗi thành mã HTTP và ghép `geojson`.
- Dân số và diện tích lấy từ `xa_phuong`. Bộ tính đọc `chi_tieu_xa(ma_xa, so_diem_ban, khoang_cach_buu_cuc, suc_mua, so_diem_tham_quan)` và `poi_dem(ma_xa, loai, so_luong)` khi cần chỉ tiêu tương ứng. Khoảng cách trong view tính bằng km. Bách hóa chỉ có tổng đối thủ khi có số liệu cho cả `tien_loi` và `sieu_thi` ở xã đó.
- Nếu view chưa có hoặc thiếu dòng dữ liệu, chỉ tiêu tương ứng để `null`. Để phân biệt **không có POI được ghi nhận** với **chưa nạp dữ liệu**, view cần trả `0` tường minh cho trường hợp đã có dữ liệu nhưng không ghi nhận điểm nào. Bộ tính không tự suy ra `0` từ dòng vắng mặt.

Độ nhạy với dữ liệu hiện tại: [đánh giá MPI Đà Nẵng](../analysis/danh_gia_mpi_da_nang.md). Kết quả cũ của ba bộ trọng số trên POI Hà Nội và cách chạy lại với PostGIS được ghi trong [báo cáo độ nhạy GĐ3](../analysis/do_nhay.md).

## Quy tắc xử lý dữ liệu thiếu — Nhóm đã thống nhất

Chỉ bắt buộc có dữ liệu ở **chỉ tiêu có trọng số lớn hơn `0`**. Ví dụ, nếu khoảng cách bưu cục có trọng số `0` (mặc định ngành Ăn uống), việc thiếu khoảng cách không chặn tính MPI khi các chỉ tiêu có trọng số dương đều đủ dữ liệu. Nếu thiếu giá trị của chỉ tiêu có trọng số dương, không tính điểm hoặc xếp hạng cho vùng đó (`mpi: null`, `hang: null`) và liệt kê mã chỉ tiêu đang thiếu trong `thieu_du_lieu`. Không điền dữ liệu thiếu bằng `0` và không tự phân bổ lại trọng số để bỏ qua chỉ tiêu dương bị thiếu.

## Các điểm cần thống nhất

1. **Đề xuất — Tính điểm trên tập tham chiếu cấp tỉnh trước, lọc hiển thị sau.** Nếu chỉ ẩn C khỏi bảng, B vẫn giữ 50 điểm trong ví dụ trên. Nếu chọn một tập phân tích khác và chuẩn hóa lại, phải ghi rõ tập mới; không so trực tiếp điểm của hai tập.
2. **Cần TV1/TV2 xác nhận — Dữ liệu đầu vào.** Dùng mã tỉnh/xã dạng chuỗi 2/5 ký tự, giữ số 0 đầu; thống nhất kỳ số liệu và phiên bản địa giới; xác định điểm đại diện để đo tới bưu cục. `0` POI chỉ có nghĩa là không ghi nhận điểm nào trong bộ dữ liệu đã nạp cho loại và phạm vi đó. Nếu chưa có dữ liệu, giữ `null`.
3. **Cần TV2 xác nhận — Ranh giới module và API.** GĐ1 dùng `chuan_hoa_min_max(s)` và `tinh_mpi(df, trong_so, chieu)` chạy độc lập bằng pandas. TV2 phụ trách router và hợp đồng `POST /api/mpi`; khi tích hợp, dùng các trường của PDF (`trong_so_da_chuan_hoa`, `xep_hang`, `geojson`) và chuyển dữ liệu thiếu thành `null` trong JSON. GĐ1 chưa nối database, router hay bản đồ.

**Nguồn:** *MarLens_Nhóm 5.pdf* (bản 26 trang, mục 6, 7, 8.4, 10) cho đặc tả triển khai 5 chỉ tiêu; *Ý tưởng MarLens.docx* (mục 7.3, 8) cho bối cảnh sản phẩm. Không dùng công thức 6 thành phần trong Word làm công thức của GĐ1.
