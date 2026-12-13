# Báo cáo chất lượng dữ liệu – MarLens

## 1. Dữ liệu ranh giới hành chính (Giai đoạn 1)
- **Cấp tỉnh (`data/processed/provinces.geojson`):**
  - Tổng số đơn vị: **34/34** tỉnh/thành phố (đạt 100%).
  - Hệ tọa độ: `EPSG:4326` (WGS 84), đã bao gồm quần đảo Hoàng Sa (thuộc Đà Nẵng `48`) và quần đảo Trường Sa (thuộc Khánh Hòa `56`).
  - Dung lượng: `2,19 MB` (`< 5 MB`).
- **Cấp xã/phường Hà Nội (`data/processed/wards_hanoi.geojson`):**
  - Tổng số đơn vị: **126/126** xã/phường thuộc Hà Nội (`ma_tinh = "01"`), gồm 51 phường và 75 xã.
  - Hệ tọa độ: `EPSG:4326`, dung lượng `3,16 MB`.

## 2. Dữ liệu dân số và diện tích (Giai đoạn 2)

### 2.1. Cấp tỉnh (`data/processed/population_tinh.csv`)
- **Số dòng hợp lệ:** **34/34** tỉnh/TP, khớp 100% theo `ma_tinh` (chuỗi 2 ký tự, giữ số `0` đầu).
- **Giá trị thiếu / NULL:** `0` dòng thiếu `dien_tich_km2` hoặc `dan_so`.
- **Ghi chú chênh lệch tổng dân số 34 tỉnh (113,6 triệu vs 102,3 triệu):**
  - Tổng cộng dân số 34 tỉnh trong `population_tinh.csv` là **`113.571.926` người** (~113,6 triệu), cao hơn mức **`102,3` triệu** trong thông cáo năm 2025 của Cục Thống kê.
  - **Lý do:** Số liệu trong Nghị quyết 202/2025/QH15 (và các đề án sắp xếp ĐVHC năm 2025) dùng **quy mô dân số quản lý hành chính tại từng địa phương** (bao gồm cả dân số thường trú và tạm trú đang sinh sống, làm việc tại tỉnh/thành phố), trong khi số liệu 102,3 triệu của Cục Thống kê là **dân số trung bình thường trú toàn quốc** (không tính trùng người tạm trú giữa các tỉnh). Vì vậy đây là khác biệt về phương pháp thống kê nguồn, không phải lỗi nhập liệu.
- **Khác biệt tên gọi giữa nguồn thống kê và GeoJSON (đã đối chiếu và gắn đúng `ma_tinh`):**
  - `38`: `Thanh Hóa` (văn bản) ↔ `Thanh Hoá` (GeoJSON).
  - `79`: `TP. Hồ Chí Minh` (văn bản) ↔ `Hồ Chí Minh` (GeoJSON).

### 2.2. Cấp xã/phường Hà Nội (`data/processed/population_hanoi.csv`)
- **Số dòng hợp lệ:** **126/126** xã/phường, khớp 100% theo `ma_xa` (chuỗi 5 ký tự, giữ số `0` đầu).
- **Giá trị thiếu / NULL:** `0` dòng thiếu `dien_tich_km2` hoặc `dan_so`.
- **Kiểm tra chéo tổng hợp:** Tổng dân số của 126 xã/phường Hà Nội bằng **`8.807.523` người**, khớp chính xác 100% với quy mô dân số TP Hà Nội (`ma_tinh = "01"`) trong `population_tinh.csv`.
- **Khác biệt tên gọi giữa nguồn thống kê và GeoJSON (đã đối chiếu theo `loai` + `ma_xa`):**
  - `00226`: `Văn Miếu – Quốc Tử Giám` (dấu gạch nối dài `–`) ↔ `Văn Miếu - Quốc Tử Giám` (dấu `-`).
- **Lưu ý kỹ thuật:** Cả 2 file CSV lưu ở chuẩn `UTF-8 with BOM` (`utf-8-sig`) để tương thích cả Python (`pandas`) và Excel trên Windows; luôn đọc `ma_tinh`, `ma_xa` dưới dạng chuỗi (`str`) để không mất số `0` ở đầu.

## 3. Dữ liệu điểm bán, bưu cục và đối thủ – POI Hà Nội (Giai đoạn 3)
- **Tệp dữ liệu:** `data/processed/pois.geojson` (`1,09 MB`, `EPSG:4326`, 100% hình học `Point`).
- **Tổng số điểm:** **6.998** điểm (trùng lặp `@id` đã loại bỏ: `0`; không khớp mã: `0`).
- **Thiếu tên (`ten = null`):** **1.121** điểm (do dữ liệu cộng đồng OpenStreetMap không có thẻ `name`; giữ nguyên `null`, không tự đặt tên).
- **Thống kê số lượng theo mã `loai`:**
  - `an_uong` (nhà hàng, cà phê, đồ ăn nhanh): **3.919**
  - `tien_loi` (cửa hàng tiện lợi): **1.256**
  - `thoi_trang` (quần áo, giày dép, túi xách): **770**
  - `sieu_thi` (siêu thị): **264**
  - `dien_tu` (điện thoại, điện tử, máy tính): **247**
  - `cho` (chợ): **194**
  - `buu_cuc` (bưu cục): **108**
  - `nha_cua` (đồ gia dụng, nội thất): **104**
  - `my_pham` (mỹ phẩm, nước hoa): **85**
  - `tttm` (trung tâm thương mại): **51**
- **Hạn chế dữ liệu:** Dữ liệu lấy từ OpenStreetMap mang tính cộng đồng nên độ phủ không đồng đều giữa nội thành và ngoại thành (một số cửa hàng/bưu cục thực tế có thể chưa được gắn thẻ trên OSM).

## 4. Kiểm tra độ phủ đối thủ 6 ngành & bưu cục gần nhất (Giai đoạn 4)
Kết quả chạy kiểm tra chéo `scripts/check_gd4.py` giữa `pois.geojson` và `wards_hanoi.geojson`:
- **Phạm vi không gian:** `6.998 / 6.998` điểm POI nằm hoàn toàn trong ranh giới 126 xã/phường Hà Nội (`0` điểm nằm ngoài).
- **Độ phủ điểm đối thủ theo 6 ngành trên 126 xã/phường:**

| Mã ngành | Tên ngành | Số điểm trong HN | Số xã/phường có điểm | Số xã/phường = 0 điểm | Đánh giá độ phủ OSM |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `my_pham` | Làm đẹp – mỹ phẩm | 85 | 21 / 126 | 105 | **Ít điểm** (tập trung nội thành; ngoại thành thiếu thẻ OSM) |
| `nha_cua` | Nhà cửa – Đời sống | 104 | 28 / 126 | 98 | **Ít điểm** (thiếu thẻ OSM ở khu vực ngoại thành) |
| `thoi_trang` | Thời trang | 770 | 39 / 126 | 87 | Trung bình (tập trung rất dày ở nội đô) |
| `dien_tu` | Điện thoại – Điện tử | 247 | 51 / 126 | 75 | Trung bình |
| `an_uong` | Ăn uống | 3.919 | 88 / 126 | 38 | Tốt |
| `bach_hoa` | Bách hóa – Thực phẩm | 1.520 | 104 / 126 | 22 | Rộng nhất (dùng `tien_loi`, `sieu_thi`) |

- **Lưu ý khi phân tích MPI:** Với các ngành ít điểm trên OSM (`my_pham`, `nha_cua`), giá trị `0` ở các xã ngoại thành phản ánh **chưa có dữ liệu gắn thẻ trên OSM** chứ không đồng nghĩa ngoài thực tế không có cửa hàng cạnh tranh; cần kết hợp khảo sát thực địa khi ra quyết định.
- **Bưu cục gần nhất (`data/processed/nearest_post_office.csv`):** Đã tính sẵn tọa độ tâm xã và bưu cục gần nhất cho đủ **126/126** xã/phường (`min = 0,106 km`, `trung vị = 3,251 km`, `max = 13,716 km`) để phục vụ và đối chiếu với WeRouting.

## 5. Đối chiếu ngẫu nhiên 10 khu vực giữa ứng dụng và nguồn gốc (Giai đoạn 5)
Thực hiện kiểm tra chéo ngày 12/12/2026 trên giao diện web (`localhost:5173`) và API Backend (`localhost:8000`) với dữ liệu nguồn gốc (`population_tinh.csv`, `population_hanoi.csv`, NQ 202/2025/QH15, NQ 1656/NQ-UBTVQH15):

| STT | Mã | Tên khu vực | Cấp | Diện tích (km²) | Dân số (người) | Kết quả đối chiếu App ↔ Nguồn |
| :-: | :-: | :--- | :---: | :---: | :---: | :---: |
| 1 | `01` | Hà Nội | Tỉnh/TP | 3.359,84 | 8.807.523 | Khớp 100% |
| 2 | `48` | Đà Nẵng | Tỉnh/TP | 11.859,59 | 3.065.628 | Khớp 100% |
| 3 | `79` | Hồ Chí Minh | Tỉnh/TP | 6.772,59 | 14.002.598 | Khớp 100% |
| 4 | `00292` | Bạch Mai | Phường (HN) | 2,95 | 129.571 | Khớp 100% |
| 5 | `00070` | Hoàn Kiếm | Phường (HN) | 1,91 | 105.301 | Khớp 100% |
| 6 | `00004` | Ba Đình | Phường (HN) | 2,97 | 65.023 | Khớp 100% |
| 7 | `00226` | Văn Miếu - Quốc Tử Giám | Phường (HN) | 1,92 | 105.604 | Khớp 100% |
| 8 | `00454` | Đông Anh | Xã (HN) | 48,68 | 118.183 | Khớp 100% |
| 9 | `00385` | Trung Giã | Xã (HN) | 77,52 | 61.315 | Khớp 100% |
| 10 | `09661` | Minh Châu | Xã (HN) | 10,36 | 6.646 | Khớp 100% |

- **Kết luận:** `10/10` khu vực khớp chính xác giữa ứng dụng và nguồn gốc, không phát hiện sai lệch.


