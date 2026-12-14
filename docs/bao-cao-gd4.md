# Báo cáo MarLens — bản Giai đoạn 4 (~70%)

**Nhóm 5 · Phiên bản 0.4 · Cập nhật 10/12/2026 · Người tổng hợp: TV5 (QA/Slide); mục Dữ liệu viết cùng TV1, mục 7.1 Hỗ trợ quyết định do TV4 viết**

> Bản này kế thừa [báo cáo GĐ3](bao-cao-gd3.md) (~50%). GĐ4 cập nhật Chương 3 (Thiết kế: màn hình Phân tích, So sánh, `/api/compare`, WeRouting, `seed.sql`), viết lại Chương 5 (Cài đặt từ máy trống), cập nhật Chương 6 (Kiểm thử GĐ4) và thêm Chương 7 (Kết quả: mục 7.1 của TV4, mục 7.2 đánh giá). Chương 8 hoàn thiện ở GĐ5.
>
> MPI dùng để chọn khu vực ưu tiên khảo sát, không dự báo doanh thu.

---

## Chương 1. Giới thiệu

### 1.1 Bối cảnh

Doanh nghiệp nhỏ và các shop bán hàng online cần chọn nơi đặt điểm giao nhận, cửa hàng hoặc kho đệm theo ngành hàng và đặc điểm dân cư từng khu vực. Việc này hiện chủ yếu dựa vào kinh nghiệm và khảo sát thủ công.

Sau sắp xếp đơn vị hành chính năm 2025 (Nghị quyết 202/2025/QH15 cấp tỉnh; Nghị quyết 1656/NQ-UBTVQH15 cấp xã của Hà Nội), Việt Nam có **34 tỉnh/thành phố**, Hà Nội có **126 xã/phường** (51 phường, 75 xã). Đây là bộ địa giới ổn định để thí điểm.

### 1.2 Mục tiêu

**MarLens** là web app bản đồ thị trường đa ngành trên nền bản đồ số **WeMap**. Người dùng chọn ngành, xem các lớp dân số, mật độ, điểm bán, đối thủ, rồi dùng chỉ số tiềm năng thị trường (MPI) để xếp hạng xã/phường nên ưu tiên khảo sát. Kịch bản demo chính: **shop mỹ phẩm online chọn nơi mở điểm giao nhận ở Hà Nội**, sau đó đổi sang ngành Ăn uống để so sánh.

### 1.3 Phạm vi và tiến độ

| Giai đoạn | Nội dung | Trạng thái |
|---|---|---|
| GĐ1 (25–28/11) | Repo, khung app 5 mục, bản đồ WeMap 34 tỉnh, `/api/health`, `docs/api.md`, `docs/mpi.md` | Xong |
| GĐ2 (29/11–02/12) | Dữ liệu thật 34 tỉnh + 126 xã/phường HN, popup từ API, MPI 2 chỉ tiêu | Xong (tag `v0.2` chưa gắn) |
| GĐ3 (03–06/12) | POI OSM, tô màu dân số/mật độ, tìm kiếm không dấu, lọc, lớp điểm bán, màn hình Nguồn dữ liệu, MPI 5 chỉ tiêu × 6 ngành | Xong |
| **GĐ4 (07–10/12)** | **Màn hình Phân tích (trọng số, bảng xếp hạng, lớp MPI), So sánh, `/api/compare`, WeRouting, WeStyleSelector, `seed.sql`** | **Đã tích hợp vào `develop`, kịch bản demo đạt 6/6 tiêu chí (Chương 6)** |
| GĐ5 | Hoàn thiện báo cáo, slide, sửa tồn tại GĐ4 | Chưa làm |

---

## Chương 2. Yêu cầu hệ thống

### 2.1 Yêu cầu chức năng (5 mục điều hướng)

| Route | Phân hệ | Yêu cầu | Có từ |
|---|---|---|---|
| `/ban-do` | Bản đồ | Ranh giới 34 tỉnh; chọn tỉnh → zoom + nạp xã/phường; bấm vùng → popup tên, mã, dân số, mật độ và bảng thông tin (nguồn, kỳ từng chỉ tiêu); bật/tắt lớp; tô màu dân số/mật độ có chú giải, xám cho vùng thiếu dữ liệu; lớp điểm bán theo loại; biểu đồ dân số xã so với trung bình tỉnh | GĐ2–GĐ3 |
| `/tim-kiem` | Tìm kiếm & Lọc | Gợi ý tên tỉnh/xã có dấu hoặc không dấu (chờ 300 ms); tìm địa chỉ bằng WeGeocoder; lọc xã/phường theo dân số, mật độ, chưa có bưu cục; bấm kết quả thì bay tới | GĐ3 |
| `/phan-tich` | Phân tích MPI | Chọn ngành (nạp trọng số mặc định), 5 thanh trượt kèm tỷ lệ sau chuẩn hóa, nút Tính; bảng xếp hạng có đóng góp từng chỉ tiêu và cột Thiếu dữ liệu; bấm dòng thì bay tới; lớp màu MPI có chú giải | GĐ4 |
| `/so-sanh` | So sánh | Chọn 2–3 xã/phường, bảng và biểu đồ cột theo chỉ tiêu, MPI của ngành vừa tính; tuyến ô tô từ tâm xã tới bưu cục gần nhất bằng WeRouting (quãng đường, thời gian) | GĐ4 |
| `/nguon-du-lieu` | Nguồn dữ liệu | Bảng nguồn, kỳ số liệu, ghi chú mọi lớp từ `/api/sources`; lọc không dấu | GĐ3 |

### 2.2 Yêu cầu phi chức năng

- **Hiệu năng:** mọi API < 1 giây (đo 10/12: chậm nhất `/api/geo/wards` 228 ms, `POST /api/mpi` 151 ms); `/api/geo/provinces` 206 kB; bản đồ chỉ tạo một lần, đổi màn hình không tải lại trang.
- **Chuẩn dữ liệu:** EPSG:4326, thứ tự `[kinh độ, vĩ độ]`; mã hành chính là chuỗi (`ma_tinh` 2 ký tự, `ma_xa` 5 ký tự); thiếu dữ liệu là `null`, không điền 0; số mô phỏng gắn `loai_du_lieu = "mo_phong"` và nhãn “Mô phỏng”.
- **Minh bạch:** mỗi lớp có nguồn và kỳ số liệu (bảng `nguon_du_lieu`, màn hình Nguồn dữ liệu).
- **Bảo mật:** CORS giới hạn theo `CORS_ORIGINS`; nội dung popup được `escapeHtml()`; token WeMap và chuỗi kết nối CSDL chỉ nằm trong `.env` (không commit).

---

## Chương 3. Kiến trúc hệ thống

### 3.1 Ba tầng

```
Frontend  Vite 8 · React 19 · Ant Design 6 · WeMap GL JS 0.0.4 · Recharts 3 · React Router 7
          http://localhost:5173
              │  REST JSON / GeoJSON (CORS: localhost:5173)
Backend   FastAPI · Uvicorn · psycopg 3 · pandas/numpy (module MPI)
          Routers: provinces, geo, statistics, search (+ filter), pois, sources, mpi (+ nganh), compare
          http://localhost:8000  (tài liệu tự sinh: /docs)
              │  psycopg (DATABASE_URL)
CSDL      PostgreSQL 16 + PostGIS 3.4 (Docker Compose), extension unaccent
          Bảng: tinh, xa_phuong, poi, nguon_du_lieu · VIEW: poi_dem, chi_tieu_xa
          Khởi tạo: schema.sql → seed.sql (dữ liệu demo cố định) → views.sql
Dịch vụ ngoài (gọi từ trình duyệt bằng token WeMap):
          WeMap GL (nền bản đồ, WeStyleSelector) · WeGeocoder · WeRouting v2 (profile car)
```

### 3.2 Luồng chính

1. **Bản đồ:** `MapDataProvider` gọi `/api/geo/provinces` một lần khi bản đồ sẵn sàng → `layers.js` thêm source/layer `fill`, `line`, viền hover. Chọn tỉnh → `fitBounds` theo khung bao, nạp `/api/geo/wards`. Bấm vùng → popup + `/api/statistics/{ma}`.
2. **Tìm kiếm:** ô tìm gọi `/api/search?q=` sau 300 ms; backend so khớp `unaccent(lower(ten)) LIKE unaccent(lower(%q%))`, tên bắt đầu bằng từ khóa xếp trước; kết quả có `bbox` để bay tới.
3. **Lọc:** `/api/filter?ma_tinh&dan_so_min&mat_do_min&chua_co_buu_cuc` → danh sách xã/phường, viền cam trên bản đồ.
4. **Điểm bán:** bật lớp → `/api/pois?bbox=` theo khung nhìn sau mỗi lần kéo/zoom (từ zoom 11), màu theo `loai` bằng biểu thức `match`, bán kính nội suy theo zoom.
5. **MPI:** `POST /api/mpi {ma_tinh, nganh, trong_so?}` → `tinh_mpi_theo_nganh()` lấy chỉ tiêu bằng `indicators.lay_chi_tieu_xa()` (dùng `get_conn()`), chuẩn hóa min–max, trả `trong_so_da_chuan_hoa`, `xep_hang` và `geojson` để tô màu.
6. **Nguồn dữ liệu:** `/api/sources` đọc bảng `nguon_du_lieu` (do `scripts/load_data.py` điền) → antd `Table`.
7. **Phân tích (GĐ4):** `/api/nganh` → ô Chọn ngành nạp `trong_so_mac_dinh` vào 5 thanh trượt (0–100); giao diện tự chia tỷ lệ để hiện “tỷ lệ sau chuẩn hóa”. Đổi ngành hoặc trọng số thì xóa kết quả cũ (bảng và lớp MPI cùng lúc). Bấm **Tính** → `POST /api/mpi` → một phản hồi dùng cho cả bảng xếp hạng và `showMpiLayer()` (lớp `fill` tô theo `mpi`, ngưỡng 20/40/60/80, xám khi `null`). Bấm dòng → `flyToArea()` tới khung bao xã. Mã ngành vừa tính được lưu vào `sessionStorage` để màn hình So sánh dùng.
8. **So sánh (GĐ4):** ô chọn tìm xã qua `/api/search` (tối đa 3) → `GET /api/compare?ma=…&nganh=…` trả chỉ tiêu, MPI/hạng, `tam` và `buu_cuc_gan_nhat` → bảng + biểu đồ cột Recharts. Với mỗi xã, trình duyệt gọi WeRouting từ `tam` tới tọa độ bưu cục, vẽ đường bằng lớp `line` và lưu kết quả vào `localStorage` để demo không phụ thuộc mạng; không gọi được WeRouting thì ước lượng (đường chim bay × 1,3, 25 km/h) và ghi rõ “ước lượng”.
9. **Đổi kiểu bản đồ:** `WeStyleSelector` thay style làm mất lớp tự thêm; `MapDataContext` (ranh giới, tô màu, điểm bán), màn hình Phân tích (lớp MPI) và So sánh (tuyến đường) cùng nghe sự kiện `style.load` để thêm lại.

### 3.3 Cơ sở dữ liệu

| Đối tượng | Nội dung | Số dòng (07/12) |
|---|---|---:|
| `tinh` | `ma_tinh, ten, loai, dien_tich_km2, dan_so, ky, nguon, geom MultiPolygon` | 34 |
| `xa_phuong` | `ma_xa, ten, loai, ma_tinh, dien_tich_km2, dan_so, ky, nguon, geom` | 126 (Hà Nội) |
| `poi` | `id, ten, loai, ma_xa, geom Point` (gán `ma_xa` bằng `ST_Within`) | 6.998 |
| `nguon_du_lieu` | `lop, nguon, ky, ghi_chu` (ghi chú POI nêu ngành ít điểm) | 5 |
| VIEW `poi_dem` | `ma_xa, loai, so_luong` – có 0 tường minh cho mọi tổ hợp xã × loại | 1.260 |
| VIEW `chi_tieu_xa` | `so_diem_ban` (chợ, siêu thị, TTTM, tiện lợi), `khoang_cach_buu_cuc` (km, `ST_Distance` trên `geography` từ `ST_PointOnSurface`) | 126 |

Chỉ mục GIST trên mọi cột `geom`; GĐ4 thêm `poi_ma_xa_loai_idx (ma_xa, loai)` và GIST riêng cho `loai = 'buu_cuc'` (VIEW `chi_tieu_xa` từ 531 ms còn 26 ms). Schema ở `backend/sql/schema.sql`, VIEW và index ở `backend/sql/views.sql`, dữ liệu demo ở `backend/sql/seed.sql` (sinh bằng `backend/tools/tao_seed.py`). Docker chạy ba file theo thứ tự tên khi tạo volume mới.

### 3.4 API (hợp đồng v1, `docs/api.md`)

| Phương thức | Đường dẫn | Mô tả |
|---|---|---|
| GET | `/api/health` | Kiểm tra dịch vụ |
| GET | `/api/provinces`, `/api/provinces/{ma_tinh}/wards` | Danh sách tỉnh, xã kèm thống kê |
| GET | `/api/geo/provinces`, `/api/geo/wards?ma_tinh=` | GeoJSON đã đơn giản hóa |
| GET | `/api/statistics/{ma}` | Chỉ tiêu kèm nguồn, kỳ, `loai_du_lieu` |
| GET | `/api/search?q=&limit=` | Tìm tỉnh/xã không phân biệt dấu |
| GET | `/api/filter` | Lọc xã theo dân số, mật độ, bưu cục |
| GET | `/api/pois?bbox=&loai=` | GeoJSON điểm POI |
| GET | `/api/sources` | Nguồn dữ liệu từng lớp |
| GET | `/api/nganh` | 6 ngành + trọng số mặc định |
| POST | `/api/mpi` | Xếp hạng MPI theo ngành (trọng số tùy chỉnh) + GeoJSON tô màu |
| GET | `/api/compare?ma=&nganh=` | So sánh 2–3 khu vực cùng cấp: chỉ tiêu, MPI/hạng, tâm và bưu cục gần nhất *(GĐ4)* |

Lỗi: `404` mã không tồn tại; `422` sai tham số, trọng số âm/tổng bằng 0/mã chỉ tiêu lạ, ngành không có, so sánh sai số lượng/trùng/khác cấp; `409` tỉnh chưa có dữ liệu cấp xã hoặc lọc bưu cục khi chưa nạp bưu cục.

### 3.5 Mô hình MPI (chi tiết ở `docs/mpi.md`)

- Chuẩn hóa min–max từng chỉ tiêu; chỉ tiêu chiều “−” dùng `1 − x`; mọi giá trị bằng nhau thì `x = 0,5`.
- `MPI = 100 × Σ wᵢ·xᵢ`, trọng số tự chia lại để tổng = 1.
- Thiếu một chỉ tiêu có trọng số dương → `mpi = null`, ghi tên chỉ tiêu vào `thieu_du_lieu`; không điền 0.

| Chỉ tiêu | Chiều | Nguồn |
|---|---|---|
| `dan_so` | + | Nghị quyết 1656/NQ-UBTVQH15 |
| `mat_do` | + | Tính từ dân số, diện tích |
| `so_diem_ban` | + | VIEW `chi_tieu_xa` (OSM) |
| `khoang_cach_buu_cuc` | − | VIEW `chi_tieu_xa` (OSM) |
| `so_doi_thu` | − | VIEW `poi_dem` theo `loai_doi_thu` của ngành |

Trọng số mặc định (`backend/app/mpi/nganh.json`, thứ tự dân số / mật độ / điểm bán / bưu cục / đối thủ):

| Ngành | Đối thủ | Trọng số |
|---|---|---|
| Làm đẹp – mỹ phẩm | `my_pham` | 0,25 / 0,25 / 0,15 / 0,20 / 0,15 |
| Nhà cửa – Đời sống | `nha_cua` | 0,30 / 0,20 / 0,15 / 0,20 / 0,15 |
| Thời trang | `thoi_trang` | 0,25 / 0,25 / 0,20 / 0,15 / 0,15 |
| Bách hóa – Thực phẩm | `tien_loi`, `sieu_thi` | 0,35 / 0,30 / 0 / 0,05 / 0,30 |
| Điện thoại – Điện tử | `dien_tu` | 0,25 / 0,20 / 0,25 / 0,15 / 0,15 |
| Ăn uống | `an_uong` | 0,20 / 0,30 / 0,25 / 0 / 0,25 |

### 3.6 Frontend

```
frontend/src/
├── api/client.js            mọi lời gọi API (+ chế độ VITE_USE_MOCK)
├── layout/AppLayout.jsx     menu trái (desktop) / thanh tab dưới (mobile); MapView ngoài <Outlet>
├── map/
│   ├── MapContext.jsx       instance bản đồ dùng chung (useMap)
│   ├── MapDataContext.jsx   trạng thái lớp, vùng chọn, tô màu, điểm bán; thêm lại lớp sau style.load
│   ├── MapView.jsx          tạo bản đồ WeMap một lần + NavigationControl, WeStyleSelector
│   ├── layers.js            lớp ranh giới, showChoropleth, fitToBbox / flyToArea
│   └── colors.js, poi.js
├── components/              InfoPanel, LayerPanel, Legend, PopulationChart
├── pages/
│   ├── BanDo, TimKiem, NguonDuLieu
│   ├── PhanTich/            PhanTich.jsx, mpiModel.js (+ test), mpiLayer.js (showMpiLayer)   GĐ4 – TV4
│   └── SoSanh/              SoSanh.jsx, routing.js (WeRouting), routeLayer.js               GĐ4 – TV3
└── utils/                   format.js, geo.js, hooks.js
```

Quyết định thiết kế GĐ4:

- **Một phản hồi cho bảng và bản đồ.** Bảng xếp hạng và lớp MPI đọc cùng `data` của một lần `POST /api/mpi`, nên không thể lệch nhau; đổi ngành/trọng số xóa cả hai, tránh hiện bảng mới trên bản đồ cũ.
- **Bưu cục gần nhất tính ở CSDL.** `/api/compare` dùng `ST_PointOnSurface` và toán tử `<->` trên `poi` (`loai = 'buu_cuc'`), giống VIEW `chi_tieu_xa`, nên khoảng cách trong bảng So sánh khớp chỉ tiêu MPI; giao diện chỉ gọi WeRouting cho đoạn đường thực tế.
- **Gọi WeRouting từ trình duyệt.** Token WeMap đã nằm ở frontend cho nền bản đồ; WeRouting v2 cho phép CORS nên không cần thêm endpoint backend. Kết quả được cache theo mã xã.
- **Dữ liệu demo cố định.** `seed.sql` thay cho việc chạy lại `load_data.py`: máy demo chỉ cần `docker compose up`, dữ liệu giống hệt CSDL gốc (đã so md5).

---

## Chương 4. Dữ liệu (viết cùng TV1)

Chi tiết đầy đủ: [data/sources.md](../data/sources.md), [data/data_quality.md](../data/data_quality.md).

### 4.1 Danh mục lớp dữ liệu

| Lớp | Nguồn | Kỳ | Tệp xử lý | Quy mô |
|---|---|---|---|---|
| Ranh giới 34 tỉnh | Vietnamese Provinces Database v5.2.0 (theo sapnhap.bando.com.vn, QĐ 19/2025/QĐ-TTg); đối chiếu Free-GIS-Data | 2025 | `data/processed/provinces.geojson` (2,2 MB) | 34/34, có Hoàng Sa (48), Trường Sa (56) |
| Ranh giới xã/phường Hà Nội | Như trên | 2025 | `wards_hanoi.geojson` (3,2 MB) | 126/126 |
| Dân số, diện tích tỉnh | Nghị quyết 202/2025/QH15 | 2025 | `population_tinh.csv` | 34/34, 0 dòng thiếu |
| Dân số, diện tích xã HN | Nghị quyết 1656/NQ-UBTVQH15 (Đề án 369/ĐA-CP) | 2025 | `population_hanoi.csv` | 126/126, 0 dòng thiếu |
| POI Hà Nội | OpenStreetMap qua Overpass Turbo (ODbL) | 05/12/2026 | `pois.geojson` (1,1 MB) | 6.998 điểm, 10 loại |

### 4.2 Quy trình xử lý

1. **Ranh giới:** gộp GeoJSON bằng `scripts/prepare_boundaries.py`, đổi thuộc tính về `ma_tinh, ten, loai` (xã thêm `ma_xa`), kiểm tra EPSG:4326 trên QGIS, giữ dung lượng tỉnh < 5 MB.
2. **Dân số:** nhập CSV `ma, ten, dien_tich_km2, dan_so, nguon, ky` (UTF-8 BOM), **ghép theo mã, không theo tên**. Hai khác biệt tên đã ghi nhận (Thanh Hóa/Thanh Hoá, “–”/“-” trong Văn Miếu – Quốc Tử Giám) không ảnh hưởng vì ghép theo mã.
3. **POI:** truy vấn Overpass theo thẻ `amenity`/`shop`, chuẩn hóa bằng `scripts/prepare_pois.py` thành `id, ten, loai` (ép mọi đối tượng về Point), loại trùng `@id` (0 trùng).
4. **Nạp CSDL:** `scripts/load_data.py` chèn hình học bằng `ST_SetSRID(ST_Multi(ST_GeomFromGeoJSON(...)), 4326)`, cập nhật dân số/diện tích, nạp POI, gán `ma_xa` bằng `ST_Within`, điền bảng `nguon_du_lieu`.

### 4.3 POI theo loại

| `loai` | Ý nghĩa | Số điểm |
|---|---|---:|
| `an_uong` | Nhà hàng, cà phê, đồ ăn nhanh | 3.919 |
| `tien_loi` | Cửa hàng tiện lợi | 1.256 |
| `thoi_trang` | Quần áo, giày dép, túi | 770 |
| `sieu_thi` | Siêu thị | 264 |
| `dien_tu` | Điện thoại, điện tử, máy tính | 247 |
| `cho` | Chợ | 194 |
| `buu_cuc` | Bưu cục | 108 |
| `nha_cua` | Gia dụng, nội thất | 104 |
| `my_pham` | Mỹ phẩm, nước hoa | 85 |
| `tttm` | Trung tâm thương mại | 51 |
| **Tổng** | | **6.998** (100% gán được `ma_xa`) |

### 4.4 Chất lượng và hạn chế

- **Kiểm tra chéo:** tổng dân số 126 xã/phường = 8.807.523 người, khớp dân số Hà Nội cấp tỉnh. Kiểm thử tích hợp (`backend/tests/test_tich_hop_gd3.py`) xác nhận CSDL khớp số dòng của các tệp xử lý và không có dân số/diện tích bằng 0.
- **Khác biệt phương pháp:** tổng dân số 34 tỉnh theo các nghị quyết là ~113,6 triệu (dân số quản lý hành chính), cao hơn 102,3 triệu dân số trung bình của Cục Thống kê. Đây là khác biệt định nghĩa, không phải lỗi nhập.
- **Độ phủ OSM:** dữ liệu cộng đồng, nội thành dày hơn ngoại thành; 1.121 POI không có tên (giữ `null`). Chỉ tiêu điểm bán, đối thủ, khoảng cách bưu cục vì vậy có thể thiên lệch ở xã ngoại thành.
- **Độ phủ đối thủ theo ngành (GĐ4, TV1):** `my_pham` chỉ có điểm ở 21/126 xã, `nha_cua` 28/126, `thoi_trang` 39/126, `dien_tu` 51/126, `an_uong` 88/126, `bach_hoa` 104/126. Với hai ngành ít điểm, giá trị 0 ở ngoại thành là **thiếu dữ liệu OSM**, không có nghĩa là không có cửa hàng; vì chỉ tiêu đối thủ có chiều “−”, các xã này được cộng điểm. Đã ghi ở `data/data_quality.md` và bảng `nguon_du_lieu`.
- **Bưu cục gần nhất:** tính sẵn cho 126/126 xã (`data/processed/nearest_post_office.csv`; trung vị 3,25 km, xa nhất Trung Giã 13,7 km; 29 xã xa hơn 6 km).
- **Phạm vi:** chỉ Hà Nội có dữ liệu cấp xã; các tỉnh khác trả danh sách xã rỗng (không lỗi).

---

## Chương 5. Cài đặt

Hướng dẫn chi tiết từng bước và bảng lỗi thường gặp: [backend/README.md](../backend/README.md) (TV2) và [README.md](../README.md).

### 5.1 Môi trường

| Thành phần | Phiên bản | Ghi chú |
|---|---|---|
| Git | bất kỳ | |
| Docker Desktop | bản mới, bật ảo hóa (WSL 2) | chạy PostGIS 16-3.4 |
| Python | 3.11/3.12 | backend FastAPI |
| Node.js | 22 LTS trở lên | frontend Vite 8 |
| Token WeMap | của nhóm | đặt ở `frontend/.env` (`VITE_WEMAP_TOKEN`), không commit; dùng cho nền bản đồ, WeGeocoder, WeRouting |

### 5.2 Cách nhanh trên Windows: `run.bat`

1. `git clone https://github.com/hnahk05/marlens.git`, `git checkout develop`.
2. Điền token WeMap vào `frontend/.env` (tạo từ `.env.example` ở lần chạy đầu).
3. Bấm đúp `run.bat`. Script bật Docker Desktop, tạo container PostGIS (lần đầu tự nạp `schema.sql` → `seed.sql` → `views.sql`), tạo `backend/.venv`, cài gói, mở hai cửa sổ backend (cổng 8000) và frontend (cổng 5173), rồi mở trình duyệt. Máy đã có PostgreSQL ở 5432 thì container tự dùng 5433.
4. Tắt bằng `stop.bat`; dữ liệu vẫn giữ trong volume `pgdata`.

### 5.3 Cài thủ công (mọi hệ điều hành)

```powershell
docker compose up -d                       # lần đầu tự nạp schema + seed + views
cd backend
python -m venv .venv; .\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env                # DATABASE_URL, CORS_ORIGINS
uvicorn app.main:app --port 8000 --env-file .env
cd ..\frontend
npm install; Copy-Item .env.example .env   # điền VITE_WEMAP_TOKEN, VITE_API_URL=http://localhost:8000/api
npm run dev
```

Kiểm tra: mở `http://localhost:8000/api/health` (trả `ok`), `http://localhost:8000/docs`, rồi `http://localhost:5173`.

### 5.4 Làm lại CSDL và cập nhật dữ liệu demo

- **Làm lại từ đầu:** `docker compose down -v` (xóa volume của MarLens) rồi `docker compose up -d`; container tự nạp lại `seed.sql`. Đây đúng là tiêu chí “Xong khi” của TV1, đã thử ngày 10/12 trên một container tạm (Chương 6).
- **CSDL cũ thiếu index GĐ4:** chạy lại `views.sql` (`run.bat` tự làm mỗi lần khởi động).
- **Cập nhật dữ liệu:** TV1 sửa `data/processed/`, chạy `scripts/load_data.py`, rồi `python backend/tools/tao_seed.py` để sinh lại `seed.sql` và commit cả hai.

### 5.5 Lưu ý khi cài (phát hiện trong kiểm thử GĐ3–GĐ4)

- Máy có PostgreSQL cài sẵn ở 5432: backend kết nối nhầm (`role "marlens" does not exist`). Dùng `run.bat` hoặc đặt `DB_PORT=5433` và sửa `DATABASE_URL`.
- PowerShell cp1252 làm `load_data.py` lỗi khi in tiếng Việt: đặt `$env:PYTHONIOENCODING="utf-8"`.
- Docker Desktop báo lỗi ảo hóa: bật Virtualization trong BIOS và tính năng WSL 2 (chi tiết ở `backend/README.md` mục 9).
- Không dùng `docker volume prune` trên máy demo: lệnh xóa volume của mọi dự án khác.

### 5.6 Chức năng đã cài đặt đến GĐ4

| Chức năng | Vị trí chính | Người làm |
|---|---|---|
| Ranh giới, dân số, POI, script nạp; kiểm tra độ phủ ngành, bưu cục gần nhất | `data/processed/`, `scripts/`, `data/data_quality.md`, `data/sources.md` | TV1 |
| API GĐ2–GĐ4 (`/api/compare`), VIEW + index, `seed.sql`, hướng dẫn cài backend | `backend/app/routers/`, `backend/sql/`, `backend/tools/`, `backend/README.md` | TV2 (seed cùng TV1) |
| Bản đồ, popup, tô màu, lớp điểm bán, Tìm kiếm & Lọc, WeStyleSelector, màn hình So sánh + WeRouting | `frontend/src/map/`, `components/`, `pages/BanDo`, `pages/TimKiem`, `pages/SoSanh` | TV3 |
| MPI 5 chỉ tiêu × 6 ngành, độ nhạy, màn hình Phân tích, kịch bản Mỹ phẩm/Ăn uống, mục Hỗ trợ quyết định | `backend/app/mpi/`, `analysis/`, `pages/PhanTich` | TV4 |
| Màn hình Nguồn dữ liệu, `run.bat`, kiểm thử tích hợp, biên bản kiểm thử, sửa lỗi GĐ3–GĐ4, báo cáo, slide | `pages/NguonDuLieu`, `backend/tests/test_tich_hop_gd3.py`, `docs/` | TV5 |

---

## Chương 6. Kiểm thử

### 6.1 Phương pháp

- **Kiểm thử đơn vị/API (pytest):** chạy trên PostGIS đã nạp dữ liệu thật; test cần CSDL tự bỏ qua nếu chưa có dữ liệu. GĐ4 thêm `test_api_gd4.py` (23 ca, gồm ca “mọi API dưới 1 giây”).
- **Kiểm thử dữ liệu dựng lại:** container PostGIS tạm với volume trống, chỉ mount `backend/sql`, chạy toàn bộ pytest trên CSDL đó.
- **Kiểm thử giao diện end-to-end:** chạy trọn kịch bản demo GĐ4 trên trình duyệt với token WeMap thật; đối chiếu 6 tiêu chí của `docs/checklist.md`; ảnh ở `docs/screenshots/gd4/`.
- **Tĩnh:** `ruff check`, `npx eslint .`, `npm run build`, `node --test` cho `mpiModel`.

Biên bản đầy đủ: [docs/bien-ban-kiem-thu-gd4.md](bien-ban-kiem-thu-gd4.md). Kết quả GĐ3: [báo cáo GĐ3, Chương 6](bao-cao-gd3.md).

### 6.2 Kết quả (thử 10/12/2026, `develop` @ `d8cfbec` + sửa lỗi của TV5)

| Hạng mục | Kết quả |
|---|---|
| `pytest` trên CSDL dựng lại từ `seed.sql` | 147 đạt / 0 lỗi (34 tỉnh, 126 xã, 6.998 POI, 5 nguồn, 2 VIEW) |
| `pytest` trên CSDL đang dùng | 147 đạt sau khi chạy lại `views.sql` (trước đó 1 ca index lỗi vì CSDL cũ) |
| `ruff check`, `npx eslint .` | Sạch |
| `node --test mpiModel.test.js` | 3/3 đạt |
| `npm run build` | Đạt (cảnh báo bundle 3,4 MB do `wemap-gl-js`) |
| Thời gian API | Mọi endpoint < 1 s; `POST /api/mpi` 151 ms, `/api/compare` 170 ms, `/api/geo/wards` 228 ms |
| Lỗi | 5 lỗi GĐ4 (BUG-G4-01..05), đã sửa cả 5; 4 tồn tại nhỏ chuyển GĐ5 |

### 6.3 Đối chiếu tiêu chí demo cuối GĐ4

| Bước kịch bản | Kết quả |
|---|---|
| Chọn Mỹ phẩm, chỉnh trọng số → bảng xếp hạng và bản đồ tô màu MPI | Đạt: tỷ lệ sau chuẩn hóa tổng 100%, bảng và lớp MPI cập nhật cùng lúc |
| Bấm phường hạng 1 để bay tới | Đạt: Bạch Mai (80,33) |
| So sánh với 2 phường khác | Đạt sau sửa BUG-G4-03: Bạch Mai / Hoàn Kiếm / Tương Mai, MPI 80,3 / 78,4 / 77,6 |
| Xem thời gian tới bưu cục gần nhất | Đạt sau sửa BUG-G4-01/02/05 (khối riêng dưới ô chọn): WeRouting 0,6 km · 1 phút / 0,9 km · 2 phút / 1 km · 2 phút; xã xa nhất (Trung Giã) 16,1 km · 18 phút |
| Đổi sang Ăn uống, xếp hạng thay đổi | Đạt: Tương Mai lên hạng 2, Văn Miếu – Quốc Tử Giám lên 3, Hoàn Kiếm xuống 5 |
| Đổi kiểu bản đồ không mất lớp | Đạt: lớp MPI, ranh giới, tuyến đường còn sau khi đổi sang TomTom/TomTom Dark |

---

## Chương 7. Kết quả và đánh giá *(GĐ4)*

### 7.1 Hỗ trợ quyết định

MarLens dùng MPI để giúp người dùng thu hẹp danh sách xã/phường cần khảo sát tại Hà Nội. Người dùng chọn một trong sáu ngành, xem và điều chỉnh năm trọng số mặc định, sau đó bấm **Tính**. Hệ thống chuẩn hóa trọng số về tổng 1 và trả điểm MPI từ 0 đến 100, xếp hạng cùng GeoJSON để tô trên bản đồ. Bảng và lớp MPI dùng cùng một phản hồi. Mở chi tiết dòng để xem đóng góp của từng chỉ tiêu theo công thức `100 × trọng số chuẩn hóa × điểm thành phần`; bấm dòng để định vị địa bàn. Khi thiếu chỉ tiêu có trọng số dương, hệ thống nêu tên chỉ tiêu thiếu, không xếp hạng và tô xám địa bàn đó.

Với dữ liệu dân cư và 6.998 điểm POI đã nạp, API tính được MPI cho 126/126 xã/phường ở cả hai kịch bản thử nghiệm. Ở kịch bản **Mỹ phẩm**, Bạch Mai đứng đầu (80,33), tiếp theo là Hoàn Kiếm (78,44) và Tương Mai (77,61). Với **Ăn uống**, Bạch Mai vẫn đứng đầu (75,96), Tương Mai lên thứ hai, Văn Miếu – Quốc Tử Giám lên thứ ba và Hoàn Kiếm xuống thứ năm. Hai ngành có cùng năm địa bàn dẫn đầu nhưng thứ tự khác nhau: ngành Ăn uống bỏ tiêu chí bưu cục, tăng vai trò mật độ, điểm bán và cạnh tranh, đồng thời sử dụng nhóm đối thủ khác. Xem [kịch bản demo GĐ4](../analysis/kich_ban.md) để đối chiếu từng điểm đóng góp và [báo cáo độ nhạy](../analysis/do_nhay.md) để xem tác động của việc thay trọng số trong cùng một ngành.

MPI là chỉ số ưu tiên khảo sát, không phải dự báo doanh thu. Dữ liệu POI OpenStreetMap có độ phủ không đồng đều, và khoảng cách trong mô hình không phải thời gian di chuyển theo đường. Người dùng cần kiểm tra thực địa, chi phí và nhu cầu trước khi quyết định vị trí.

#### Đối chiếu số liệu GĐ5

Đã chạy lại API của app trên seed demo: cả 6 ngành đều có **126/126 xã/phường có điểm**; điểm và hạng trong bảng khớp GeoJSON theo mã xã. Top 5 Mỹ phẩm và Ăn uống giữ nguyên so với biên bản demo GĐ4. Chi tiết điểm và môi trường chạy: [Đánh giá MPI GĐ5](../analysis/danh_gia_mpi_gd5.md).

| Kịch bản trong ngành Mỹ phẩm | Trọng số (%) — dân số / mật độ / điểm bán / bưu cục / đối thủ | Trùng top 10 mặc định | Khác biệt đáng chú ý |
|---|---|---:|---|
| Mặc định | 25 / 25 / 15 / 20 / 15 | 10/10 | Bạch Mai hạng 1 (80,33) |
| Ưu tiên dân cư | 40 / 35 / 10 / 10 / 5 | 10/10 | Hoàn Kiếm lên hạng 1 (78,63); không đổi thành viên top 10 |
| Ưu tiên bưu cục | 15 / 15 / 10 / 50 / 10 | 9/10 | Bạch Mai hạng 1 (86,92); Ngọc Hà vào thay Giảng Võ |

Số trùng đo thành viên top 10, không đo số địa bàn giữ nguyên hạng. Kết quả chỉ mô tả ba cấu hình đã thử. [Câu hỏi phản biện và trả lời](phan-bien-mpi.md) phân tích các giả định và giới hạn của mô hình.

### 7.2 Đánh giá theo mục tiêu *(TV5, bản nháp)*

| Mục tiêu | Đánh giá |
|---|---|
| Bản đồ thị trường 34 tỉnh, thí điểm 126 xã/phường Hà Nội | Đạt; ranh giới và dân số 2025 khớp tổng dân số Hà Nội |
| Đa ngành, đổi ngành thì đổi đối thủ và trọng số | Đạt cho 6 ngành; ngành Mỹ phẩm, Nhà cửa có độ phủ OSM thấp |
| Minh bạch nguồn, kỳ số liệu | Đạt: bảng `nguon_du_lieu`, màn hình Nguồn, `data/sources.md` có độ tin cậy từng lớp |
| Hỗ trợ ra quyết định | Đạt: xếp hạng, so sánh 2–3 phương án, thời gian tới bưu cục bằng WeRouting |
| Hiệu năng | Đạt: mọi API < 1 s |

**Hạn chế:** POI OSM thiếu ở ngoại thành; thời gian WeRouting là ô tô, chưa phải xe máy giao hàng; chưa chọn được khu vực từ bảng xếp hạng sang So sánh; chỉ Hà Nội có dữ liệu cấp xã.

## Chương 8. Kết luận và hướng phát triển *(GĐ5)*
