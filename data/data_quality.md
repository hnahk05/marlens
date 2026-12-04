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

