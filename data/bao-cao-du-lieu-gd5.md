# Phần Dữ liệu trong Báo cáo MarLens (TV1 – Giai đoạn 5)

*(Tài liệu bổ sung cho Chương 4 trong `docs/bao-cao-gd4.md`, tập trung bổ sung mục **Mô hình dữ liệu địa lý** và kết quả kiểm chứng **10 khu vực GĐ5** để TV5 tổng hợp vào báo cáo final).*

---

## 1. Nguồn dữ liệu và Tiền xử lý
- **Ranh giới hành chính (2 cấp từ 1/7/2025 theo QĐ 19/2025/QĐ-TTg):**
  - Nguồn: *Vietnamese Provinces Database v5.2.0* (tham chiếu `sapnhap.bando.com.vn` – Bộ NN&MT, giấy phép MIT), đối chiếu hình học hải đảo với `Free-GIS-Data`.
  - Tiền xử lý (`scripts/prepare_boundaries.py`): gộp 34 tỉnh/TP (`data/processed/provinces.geojson`, `2,19 MB`, bao gồm Hoàng Sa thuộc Đà Nẵng `48` và Trường Sa thuộc Khánh Hòa `56`) và tách 126 xã/phường Hà Nội (`data/processed/wards_hanoi.geojson`, `3,16 MB`). Chuẩn hóa hệ quy chiếu `EPSG:4326` và bộ thuộc tính `ma_tinh`, `ma_xa`, `ten`, `loai`.
- **Dân số và diện tích:**
  - Nguồn cấp tỉnh: Nghị quyết `202/2025/QH15` (`data/processed/population_tinh.csv`, 34/34 tỉnh).
  - Nguồn cấp xã Hà Nội: Nghị quyết `1656/NQ-UBTVQH15` và Đề án `369/ĐA-CP` (`data/processed/population_hanoi.csv`, 126/126 xã/phường, tổng `8.807.523` người).
  - Tiền xử lý: lưu chuẩn `UTF-8 with BOM` (`utf-8-sig`), **ghép theo mã** (`ma_tinh` 2 ký tự, `ma_xa` 5 ký tự giữ số `0` đầu), không ghép theo tên.
- **Điểm bán lẻ, bưu cục và đối thủ (POI Hà Nội):**
  - Nguồn: OpenStreetMap trích xuất qua Overpass Turbo (`05/12/2026`, giấy phép ODbL).
  - Tiền xử lý (`scripts/prepare_pois.py`): ép 100% về hình học `Point`, giữ 3 thuộc tính `id`, `ten`, `loai`, ánh xạ sang 10 mã loại chuẩn khớp `backend/app/mpi/nganh.json` (`6.998` điểm, `1,09 MB`).

---

## 2. Mô hình dữ liệu địa lý (PostgreSQL 16 + PostGIS 3.4)

Hệ thống tổ chức kho dữ liệu không gian xoay quanh **khóa chính là mã đơn vị hành chính dạng chuỗi** (giữ số `0` ở đầu) và hệ quy chiếu thống nhất **WGS 84 (`EPSG:4326`)**:

| Bảng / VIEW | Kiểu hình học (`SRID 4326`) | Khóa & Liên kết | Nội dung chính |
| :--- | :---: | :--- | :--- |
| `tinh` | `MultiPolygon` | `ma_tinh CHAR(2) PK` | 34 tỉnh/TP: tên, loại, diện tích (`km²`), dân số, kỳ, nguồn, ranh giới |
| `xa_phuong` | `MultiPolygon` | `ma_xa CHAR(5) PK`, `ma_tinh FK → tinh` | 126 xã/phường Hà Nội: tên, loại, diện tích, dân số, kỳ, nguồn, ranh giới |
| `poi` | `Point` | `id SERIAL PK`, `ma_xa CHAR(5)` | 6.998 điểm POI: tên (`NULL` nếu thiếu), loại (10 mã), `ma_xa` gán qua `ST_Within` |
| `nguon_du_lieu` | *(thuộc tính)* | — | Bảng metadata nguồn, kỳ và ghi chú độ tin cậy cho từng lớp dữ liệu |
| `poi_dem` *(VIEW)* | — | `ma_xa, loai` | Đếm sẵn số POI theo từng xã và loại để tính nhanh số đối thủ theo ngành |
| `chi_tieu_xa` *(VIEW)* | — | `ma_xa` | Tính sẵn `so_diem_ban` và `khoang_cach_buu_cuc` (km, `ST_Distance` trên `geography`) |

- **Chỉ mục không gian (Spatial Index):** Cả 3 bảng `tinh`, `xa_phuong`, `poi` đều được đánh chỉ mục **`GIST (geom)`** để tăng tốc các truy vấn `ST_Within`, `ST_Distance`, `ST_MakeEnvelope` và toán tử `<->` tìm bưu cục gần nhất.
- **Đóng gói bộ dữ liệu demo:** Toàn bộ 4 bảng được xuất tự động thành `backend/sql/seed.sql` (`backend/tools/tao_seed.py`) với hình học EWKT 6 chữ số thập phân, đảm bảo dựng mới container Docker tự nạp đủ `34` tỉnh, `126` xã/phường và `6.998` POI.

---

## 3. Hạn chế dữ liệu và Kiểm chứng Giai đoạn 5
- **Chênh lệch thống kê dân số cấp tỉnh:** Tổng dân số 34 tỉnh theo Nghị quyết sắp xếp ĐVHC là `113.571.926` (~113,6 triệu) do tính theo dân số quản lý hành chính (gồm thường trú + tạm trú tại địa phương), cao hơn số liệu dân số trung bình toàn quốc `102,3` triệu của Cục Thống kê.
- **Độ phủ OpenStreetMap (OSM) không đồng đều:** Nội thành dày hơn ngoại thành; `1.121/6.998` điểm thiếu tên (giữ `null`). Hai ngành ít điểm là `my_pham` (`21/126` xã có điểm) và `nha_cua` (`28/126` xã); giá trị `0` ở ngoại thành phản ánh thiếu dữ liệu gắn thẻ trên OSM chứ không đồng nghĩa thực tế không có cửa hàng.
- **Kiểm chứng đối chiếu 10 khu vực ngẫu nhiên (12/12/2026):** Đã kiểm tra `3` tỉnh (`01` Hà Nội, `48` Đà Nẵng, `79` TP.HCM) và `7` xã/phường Hà Nội (`00292` Bạch Mai, `00070` Hoàn Kiếm, `00004` Ba Đình, `00226` Văn Miếu - Quốc Tử Giám, `00454` Đông Anh, `00385` Trung Giã, `09661` Minh Châu) giữa ứng dụng và nguồn gốc — **10/10 khớp chính xác, không có sai lệch** (chi tiết ở `data/data_quality.md` mục 5).
