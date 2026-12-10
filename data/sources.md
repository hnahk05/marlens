# Nguồn dữ liệu – MarLens

## 1. Ranh giới hành chính (Giai đoạn 1)

### 1.1. Ranh giới 34 tỉnh/thành phố và 126 xã/phường Hà Nội
- **Tên bộ dữ liệu:** Vietnamese Provinces Database (GIS Dataset, phiên bản `v5.2.0`)
- **Link nguồn:** https://github.com/thanglequoc/vietnamese-provinces-database
- **Nguồn gốc tham chiếu:** Cổng thông tin sắp xếp đơn vị hành chính (`https://sapnhap.bando.com.vn` – Bộ Nông nghiệp và Môi trường), cập nhật địa giới hành chính 2 cấp theo QĐ 19/2025/QĐ-TTg (34 tỉnh/TP, 3.321 xã/phường/đặc khu).
- **Ngày tải:** 27/11/2026
- **Giấy phép:** MIT License
- **Các bước đã xử lý:**
  1. Gộp 34 file GeoJSON cấp tỉnh và 126 file GeoJSON xã/phường của Hà Nội (`ma_tinh = "01"`) bằng `scripts/prepare_boundaries.py`.
  2. Chuẩn hóa tên thuộc tính theo quy ước hệ thống:
     - `data/processed/provinces.geojson`: `ma_tinh` (chuỗi 2 ký tự), `ten`, `loai` (`Tỉnh` / `Thành phố`).
     - `data/processed/wards_hanoi.geojson`: `ma_xa` (chuỗi 5 ký tự), `ten`, `loai` (`Phường` / `Xã`), `ma_tinh`.
  3. Kiểm tra trên QGIS: hệ tọa độ `EPSG:4326` (WGS 84), đủ 34 tỉnh/TP (đã bao gồm quần đảo Hoàng Sa thuộc Đà Nẵng `48` và quần đảo Trường Sa thuộc Khánh Hòa `56`), đủ 126 xã/phường Hà Nội.
  4. Kiểm tra dung lượng: `provinces.geojson` đạt dưới 5 MB 
### 1.2. Dữ liệu đối chiếu ranh giới tỉnh và hải đảo
- **Tên bộ dữ liệu:** Vietnam Administrative Divisions (Post-2025) – `Provinces.geojson`
- **Link nguồn:** https://github.com/nguyenduy1133/Free-GIS-Data
- **Ngày tải:** 27/11/2026
- **Giấy phép:** Public / Ghi nhận trích dẫn tác giả (Nguyễn Duy Liêm, 2025)
- **Mục đích sử dụng:** Đối chiếu hình học 34 tỉnh/TP và kiểm tra vị trí quần đảo Hoàng Sa, Trường Sa trên QGIS.

## 2. Dữ liệu dân số và diện tích (Giai đoạn 2)

### 2.1. Cấp tỉnh – 34 tỉnh/thành phố (`data/processed/population_tinh.csv`)
- **Nguồn dữ liệu:**
  - Nghị quyết số **202/2025/QH15** của Quốc hội về sắp xếp đơn vị hành chính cấp tỉnh (`https://thuvienphapluat.vn/van-ban/Bo-may-hanh-chinh/Nghi-quyet-202-2025-QH15-sap-xep-don-vi-hanh-chinh-cap-tinh-648951.aspx`).
  - Quyết định số **19/2025/QĐ-TTg** ban hành Bảng danh mục và mã số các đơn vị hành chính Việt Nam (`https://thuvienphapluat.vn/van-ban/Bo-may-hanh-chinh/Quyet-dinh-19-2025-QD-TTg-Bang-danh-muc-va-ma-so-cac-don-vi-hanh-chinh-Viet-Nam-663707.aspx`).
- **Kỳ số liệu:** 2025 (diện tích `km²`, quy mô dân số `người`).
- **Ngày thu thập:** 01/12/2026.
- **Các bước đã xử lý:** Chuẩn hóa tên cột (`ma_tinh,ten,dien_tich_km2,dan_so,nguon,ky`), giữ `ma_tinh` dạng chuỗi 2 ký tự có số `0` đầu, đối chiếu khớp 34/34 mã với `provinces.geojson`, lưu chuẩn `utf-8-sig`.

### 2.2. Cấp xã/phường Hà Nội – 126 đơn vị (`data/processed/population_hanoi.csv`)
- **Nguồn dữ liệu:**
  - Nghị quyết số **1656/NQ-UBTVQH15** (cùng Đề án 369/ĐA-CP) về sắp xếp các đơn vị hành chính cấp xã của TP Hà Nội năm 2025.
  - Báo Phụ nữ Thủ đô – *Quy mô dân số, diện tích, lãnh đạo chủ chốt 126 xã, phường của Hà Nội* (`https://phunuthudo.com.vn/thoi-su-chinh-tri/quy-mo-dan-so-dien-tich-lanh-dao-chu-chot-126-xa-phuong-cua-ha-noi-n485.html`).
  - Thư viện Pháp luật – *Mã số 126 đơn vị hành chính cấp xã tại Hà Nội sau sáp nhập mới nhất 2025* (`https://thuvienphapluat.vn/phap-luat-nha-dat/ma-so-126-don-vi-hanh-chinh-cap-xa-tai-ha-noi-sau-sap-nhap-moi-nhat-2025-9802.html`).
- **Kỳ số liệu:** 2025 (diện tích `km²`, quy mô dân số `người`).
- **Ngày thu thập:** 01/12/2026.
- **Các bước đã xử lý:** Chuẩn hóa tên cột (`ma_xa,ten,dien_tich_km2,dan_so,nguon,ky`), giữ `ma_xa` dạng chuỗi 5 ký tự có số `0` đầu, đối chiếu khớp 126/126 mã với `wards_hanoi.geojson`, kiểm tra khớp tổng dân số `8.807.523` người, lưu chuẩn `utf-8-sig`.

## 3. Dữ liệu điểm bán, bưu cục và đối thủ – POI Hà Nội (Giai đoạn 3)
- **Nguồn dữ liệu:** OpenStreetMap (trích xuất qua [Overpass Turbo](https://overpass-turbo.eu/)).
- **Kỳ số liệu / Ngày tải:** 05/12/2026.
- **Giấy phép:** Open Database License (ODbL).
- **Các bước đã xử lý:**
  1. Truy vấn các đối tượng `node`, `way`, `relation` trong địa giới Thành phố Hà Nội theo bộ thẻ `amenity` (`marketplace`, `post_office`, `restaurant`, `cafe`, `fast_food`) và `shop` (`supermarket`, `mall`, `convenience`, `cosmetics`, `perfumery`, `houseware`, `furniture`, `interior_decoration`, `clothes`, `shoes`, `bag`, `mobile_phone`, `electronics`, `computer`) với `out center;`.
  2. Chuẩn hóa bằng `scripts/prepare_pois.py`: ép 100% về `Point`, giữ 3 thuộc tính (`id`, `ten`, `loai`), ánh xạ sang 10 mã `loai` chuẩn của `backend/app/mpi/nganh.json`, xuất ra `data/processed/pois.geojson` (6.998 điểm, `1,09 MB`).
  3. Cập nhật `scripts/load_data.py` để nạp vào bảng `poi`, gán `ma_xa` bằng PostGIS `ST_Within` và điền bảng `nguon_du_lieu`.

## 4. Tổng hợp nguồn, kỳ số liệu và độ tin cậy từng lớp (Giai đoạn 4)

| Lớp dữ liệu | Nguồn chính thức | Kỳ số liệu | Độ tin cậy & Ghi chú |
| :--- | :--- | :---: | :--- |
| Ranh giới 34 tỉnh/TP | Vietnamese Provinces Database v5.2.0 (`sapnhap.bando.com.vn` – Bộ NN&MT) | 2025 | **Cao** (chuẩn QĐ 19/2025/QĐ-TTg, `EPSG:4326`, có Hoàng Sa & Trường Sa) |
| Ranh giới 126 xã/phường Hà Nội | Vietnamese Provinces Database v5.2.0 (`sapnhap.bando.com.vn` – Bộ NN&MT) | 2025 | **Cao** (đủ 126/126 đơn vị Hà Nội, `EPSG:4326`) |
| Dân số & diện tích (34 tỉnh) | Nghị quyết 202/2025/QH15; QĐ 19/2025/QĐ-TTg | 2025 | **Cao** (tổng 113,6 triệu gồm dân số quản lý hành chính/tạm trú tại địa phương) |
| Dân số & diện tích (126 xã HN) | Nghị quyết 1656/NQ-UBTVQH15; Đề án 369/ĐA-CP | 2025 | **Cao** (khớp 126/126 đơn vị và tổng 8.807.523 người TP Hà Nội) |
| Điểm bán lẻ & bưu cục (POI) | OpenStreetMap (Overpass Turbo) | 12/2026 | **Trung bình** (dữ liệu cộng đồng; bưu cục 108 điểm, `bach_hoa` phủ 104/126 xã) |
| Đối thủ 6 ngành (POI) | OpenStreetMap (Overpass Turbo) | 12/2026 | **Trung bình – Thấp ở ngoại thành** (`my_pham` chỉ phủ 21/126 xã, `nha_cua` 28/126 xã; `an_uong` phủ tốt 88/126 xã) |
