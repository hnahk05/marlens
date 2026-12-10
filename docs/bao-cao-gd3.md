# Báo cáo MarLens — bản Giai đoạn 3 (~50%)

**Nhóm 5 · Phiên bản 0.3 · Cập nhật 07/12/2026 · Người tổng hợp: TV5 (QA/Slide), mục Dữ liệu viết cùng TV1**

> Bản này kế thừa [báo cáo GĐ2](bao-cao-gd2.md) (Chương 1–3, ~30%), sửa các chi tiết đã thay đổi trong GĐ3 và bổ sung Chương 4 (Dữ liệu), Chương 5 (Cài đặt), Chương 6 (Kiểm thử). Chương 7 (Kết quả & đánh giá) và Chương 8 (Kết luận) viết ở GĐ4.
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
| **GĐ3 (03–06/12)** | **POI OSM, tô màu dân số/mật độ, tìm kiếm không dấu, lọc, lớp điểm bán, màn hình Nguồn dữ liệu, MPI 5 chỉ tiêu × 6 ngành** | **Đã tích hợp vào `develop` (chi tiết ở Chương 6)** |
| GĐ4 | Màn hình Phân tích (trọng số, bảng xếp hạng, lớp MPI), So sánh, `/api/compare`, WeRouting | Chưa làm |

---

## Chương 2. Yêu cầu hệ thống

### 2.1 Yêu cầu chức năng (5 mục điều hướng)

| Route | Phân hệ | Yêu cầu | Có từ |
|---|---|---|---|
| `/ban-do` | Bản đồ | Ranh giới 34 tỉnh; chọn tỉnh → zoom + nạp xã/phường; bấm vùng → popup tên, mã, dân số, mật độ và bảng thông tin (nguồn, kỳ từng chỉ tiêu); bật/tắt lớp; tô màu dân số/mật độ có chú giải, xám cho vùng thiếu dữ liệu; lớp điểm bán theo loại; biểu đồ dân số xã so với trung bình tỉnh | GĐ2–GĐ3 |
| `/tim-kiem` | Tìm kiếm & Lọc | Gợi ý tên tỉnh/xã có dấu hoặc không dấu (chờ 300 ms); tìm địa chỉ bằng WeGeocoder; lọc xã/phường theo dân số, mật độ, chưa có bưu cục; bấm kết quả thì bay tới | GĐ3 |
| `/phan-tich` | Phân tích MPI | Chọn ngành, chỉnh trọng số, bảng xếp hạng, lớp màu MPI | GĐ4 (API đã có từ GĐ3) |
| `/so-sanh` | So sánh | So sánh 2–3 khu vực, thời gian tới bưu cục (WeRouting) | GĐ4 |
| `/nguon-du-lieu` | Nguồn dữ liệu | Bảng nguồn, kỳ số liệu, ghi chú mọi lớp từ `/api/sources`; lọc không dấu | GĐ3 |

### 2.2 Yêu cầu phi chức năng

- **Hiệu năng:** `/api/geo/provinces` < 3 MB (đo được 211 kB); `/api/geo/wards?ma_tinh=01` ~461 kB; bản đồ chỉ tạo một lần, đổi màn hình không tải lại trang.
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
          Routers: provinces, geo, statistics, search (+ filter), pois, sources, mpi (+ nganh)
          http://localhost:8000  (tài liệu tự sinh: /docs)
              │  psycopg (DATABASE_URL)
CSDL      PostgreSQL 16 + PostGIS 3.4 (Docker Compose), extension unaccent
          Bảng: tinh, xa_phuong, poi, nguon_du_lieu · VIEW: poi_dem, chi_tieu_xa
```

### 3.2 Luồng chính

1. **Bản đồ:** `MapDataProvider` gọi `/api/geo/provinces` một lần khi bản đồ sẵn sàng → `layers.js` thêm source/layer `fill`, `line`, viền hover. Chọn tỉnh → `fitBounds` theo khung bao, nạp `/api/geo/wards`. Bấm vùng → popup + `/api/statistics/{ma}`.
2. **Tìm kiếm:** ô tìm gọi `/api/search?q=` sau 300 ms; backend so khớp `unaccent(lower(ten)) LIKE unaccent(lower(%q%))`, tên bắt đầu bằng từ khóa xếp trước; kết quả có `bbox` để bay tới.
3. **Lọc:** `/api/filter?ma_tinh&dan_so_min&mat_do_min&chua_co_buu_cuc` → danh sách xã/phường, viền cam trên bản đồ.
4. **Điểm bán:** bật lớp → `/api/pois?bbox=` theo khung nhìn sau mỗi lần kéo/zoom (từ zoom 11), màu theo `loai` bằng biểu thức `match`, bán kính nội suy theo zoom.
5. **MPI:** `POST /api/mpi {ma_tinh, nganh, trong_so?}` → `tinh_mpi_theo_nganh()` lấy chỉ tiêu bằng `indicators.lay_chi_tieu_xa()` (dùng `get_conn()`), chuẩn hóa min–max, trả `trong_so_da_chuan_hoa`, `xep_hang` và `geojson` để tô màu.
6. **Nguồn dữ liệu:** `/api/sources` đọc bảng `nguon_du_lieu` (do `scripts/load_data.py` điền) → antd `Table`.

### 3.3 Cơ sở dữ liệu

| Đối tượng | Nội dung | Số dòng (07/12) |
|---|---|---:|
| `tinh` | `ma_tinh, ten, loai, dien_tich_km2, dan_so, ky, nguon, geom MultiPolygon` | 34 |
| `xa_phuong` | `ma_xa, ten, loai, ma_tinh, dien_tich_km2, dan_so, ky, nguon, geom` | 126 (Hà Nội) |
| `poi` | `id, ten, loai, ma_xa, geom Point` (gán `ma_xa` bằng `ST_Within`) | 6.998 |
| `nguon_du_lieu` | `lop, nguon, ky, ghi_chu` | 5 |
| VIEW `poi_dem` | `ma_xa, loai, so_luong` – có 0 tường minh cho mọi tổ hợp xã × loại | 1.260 |
| VIEW `chi_tieu_xa` | `so_diem_ban` (chợ, siêu thị, TTTM, tiện lợi), `khoang_cach_buu_cuc` (km, `ST_Distance` trên `geography` từ `ST_PointOnSurface`) | 126 |

Chỉ mục GIST trên mọi cột `geom`. Schema ở `backend/sql/schema.sql`, VIEW ở `backend/sql/views.sql`.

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
| POST | `/api/mpi` | Xếp hạng MPI theo ngành |

Lỗi: `404` mã không tồn tại; `422` sai tham số, trọng số âm/tổng bằng 0/mã chỉ tiêu lạ, ngành không có; `409` tỉnh chưa có dữ liệu cấp xã hoặc lọc bưu cục khi chưa nạp bưu cục.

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
│   ├── MapDataContext.jsx   trạng thái lớp, vùng chọn, tô màu, điểm bán dùng chung mọi màn hình
│   ├── MapView.jsx          tạo bản đồ WeMap một lần
│   ├── layers.js, colors.js, poi.js
├── components/              InfoPanel, LayerPanel, Legend, PopulationChart
├── pages/                   BanDo, TimKiem, PhanTich*, SoSanh*, NguonDuLieu   (* GĐ4)
└── utils/                   format.js, geo.js, hooks.js
```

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
- **Phạm vi:** chỉ Hà Nội có dữ liệu cấp xã; các tỉnh khác trả danh sách xã rỗng (không lỗi).

---

## Chương 5. Cài đặt

### 5.1 Môi trường

Git, Node.js 22 LTS trở lên, Python 3.11/3.12, Docker Desktop. Token WeMap đặt trong `frontend/.env` (`VITE_WEMAP_TOKEN`), không commit.

### 5.2 Các bước chạy

```powershell
docker compose up -d
docker compose exec -T db psql -U marlens -d marlens -f /docker-entrypoint-initdb.d/views.sql
python scripts/load_data.py
cd backend; python -m venv .venv; .\.venv\Scripts\Activate.ps1; pip install -r requirements.txt
Copy-Item .env.example .env; uvicorn app.main:app --reload --port 8000 --env-file .env
cd ..\frontend; npm install; Copy-Item .env.example .env; npm run dev
```

Lưu ý khi cài (phát hiện trong kiểm thử GĐ3):

- Máy đã có PostgreSQL cài sẵn chiếm cổng 5432 thì backend kết nối nhầm CSDL (`role "marlens" does not exist`). Đổi cổng ánh xạ của container (ví dụ `5433:5432`) và sửa `DATABASE_URL` tương ứng.
- Trên PowerShell dùng bảng mã cp1252, `load_data.py` nạp xong nhưng lỗi khi in dòng tổng kết tiếng Việt. Đặt `$env:PYTHONIOENCODING="utf-8"` trước khi chạy.

### 5.3 Chức năng đã cài đặt đến GĐ3

| Chức năng | Vị trí chính | Người làm |
|---|---|---|
| Ranh giới, dân số, POI, script nạp | `data/processed/`, `scripts/` | TV1 |
| API GĐ2–GĐ3, VIEW | `backend/app/routers/`, `backend/sql/` | TV2 |
| Bản đồ, popup, tô màu + chú giải, lớp điểm bán, Tìm kiếm & Lọc, biểu đồ | `frontend/src/map/`, `components/`, `pages/BanDo`, `pages/TimKiem` | TV3 |
| MPI 5 chỉ tiêu × 6 ngành, độ nhạy | `backend/app/mpi/`, `analysis/` | TV4 |
| Màn hình Nguồn dữ liệu, kiểm thử tích hợp, tài liệu | `frontend/src/pages/NguonDuLieu/`, `backend/tests/test_tich_hop_gd3.py`, `docs/` | TV5 |

---

## Chương 6. Kiểm thử

### 6.1 Phương pháp

- **Kiểm thử đơn vị/API (pytest):** chạy trên PostGIS đã nạp dữ liệu thật; test cần CSDL tự bỏ qua nếu chưa có dữ liệu.
- **Kiểm thử tích hợp CSDL – API – dữ liệu:** `test_tich_hop_gd3.py` (10 ca) theo các tiêu chí demo cuối GĐ3 và tiêu chí 4 của `docs/checklist.md` (nguồn, kỳ trong popup đối chiếu được với màn hình Nguồn).
- **Kiểm thử giao diện:** chạy frontend trên trình duyệt, gọi API thật; ảnh ở `docs/screenshots/gd3/`.
- **Tĩnh:** `ruff check`, `npm run lint`, `npm run build`.

### 6.2 Kết quả (thử 07/12/2026, thử lại sau khi sửa lỗi 08/12/2026, nhánh `tv5`)

| Hạng mục | Kết quả |
|---|---|
| `pytest backend/tests` | 124 đạt / 0 lỗi / 0 bỏ qua (112 test có sẵn + 10 test tích hợp + 2 test lọc theo `loai`) |
| `npm run build` | Đạt (cảnh báo bundle 3,1 MB > 500 kB do `wemap-gl-js`) |
| `npx eslint .` | 0 lỗi (lần thử đầu 07/12: 16 lỗi, 1 cảnh báo – đã sửa, BUG-G3-04) |
| `ruff check backend scripts` | Sạch (lần thử đầu: 7 lỗi định dạng – đã sửa, BUG-G3-05) |
| API thật | `/api/geo/provinces` 211 kB; “ba dinh” và “Ba Đình” cùng ra Ba Đình (00004), có `ma_tinh`; lọc phường ≥ 30.000 dân: 49; POI theo bbox; MPI mỹ phẩm: Bạch Mai hạng 1 (80,33) |
| Bản đồ (có token WeMap, 08/12) | 34 tỉnh; Hà Nội 126 xã/phường; tô màu mật độ + chú giải; popup và bảng thông tin Phương Liệt có nguồn/kỳ; lớp điểm bán hiện từ zoom 11 (1.439 điểm ở khung nhìn trung tâm) |
| Màn hình Nguồn dữ liệu | Hiện 5 lớp; lọc “dan so” còn 2 dòng; tắt backend → báo lỗi + nút Thử lại; bật lại → tải lại thành công; Console không lỗi |

Danh sách lỗi và cách sửa: [docs/bugs-gd3.md](bugs-gd3.md) (10 lỗi, đã sửa cả 10 trên nhánh `tv5`; riêng BUG-G3-02 còn bước gắn tag `v0.3`).

### 6.3 Đối chiếu tiêu chí demo cuối GĐ3

| Tiêu chí | Kết quả |
|---|---|
| Tô màu dân số/mật độ có chú giải | Đạt (quan sát trên bản đồ có token) |
| Gõ “ba dinh” hay “Ba Đình” đều ra kết quả và bay tới | Đạt: chọn kết quả thì bản đồ bay tới, viền cam phường Ba Đình |
| Lọc “phường trên 30.000 dân” | Đạt sau khi sửa BUG-G3-01: 49 phường, không còn xã |
| Bật lớp điểm bán | Đạt: điểm theo 10 loại, hiện từ zoom 11 (sửa BUG-G3-09 cho loại TTTM) |
| Mở màn hình Nguồn dữ liệu | Đạt |

---

## Chương 7. Kết quả và đánh giá *(GĐ4)*

### 7.1 Hỗ trợ quyết định

MarLens dùng MPI để giúp người dùng thu hẹp danh sách xã/phường cần khảo sát tại Hà Nội. Người dùng chọn một trong sáu ngành, xem và điều chỉnh năm trọng số mặc định, sau đó bấm **Tính**. Hệ thống chuẩn hóa trọng số về tổng 1 và trả điểm MPI từ 0 đến 100, xếp hạng cùng GeoJSON để tô trên bản đồ. Bảng và lớp MPI dùng cùng một phản hồi. Mở chi tiết dòng để xem đóng góp của từng chỉ tiêu theo công thức `100 × trọng số chuẩn hóa × điểm thành phần`; bấm dòng để định vị địa bàn. Khi thiếu chỉ tiêu có trọng số dương, hệ thống nêu tên chỉ tiêu thiếu, không xếp hạng và tô xám địa bàn đó.

Với dữ liệu dân cư và 6.998 điểm POI đã nạp, API tính được MPI cho 126/126 xã/phường ở cả hai kịch bản thử nghiệm. Ở kịch bản **Mỹ phẩm**, Bạch Mai đứng đầu (80,33), tiếp theo là Hoàn Kiếm (78,44) và Tương Mai (77,61). Với **Ăn uống**, Bạch Mai vẫn đứng đầu (75,96), Tương Mai lên thứ hai, Văn Miếu – Quốc Tử Giám lên thứ ba và Hoàn Kiếm xuống thứ năm. Hai ngành có cùng năm địa bàn dẫn đầu nhưng thứ tự khác nhau: ngành Ăn uống bỏ tiêu chí bưu cục, tăng vai trò mật độ, điểm bán và cạnh tranh, đồng thời sử dụng nhóm đối thủ khác. Xem [kịch bản demo GĐ4](../analysis/kich_ban.md) để đối chiếu từng điểm đóng góp và [báo cáo độ nhạy](../analysis/do_nhay.md) để xem tác động của việc thay trọng số trong cùng một ngành.

MPI là chỉ số ưu tiên khảo sát, không phải dự báo doanh thu. Dữ liệu POI OpenStreetMap có độ phủ không đồng đều, và khoảng cách trong mô hình không phải thời gian di chuyển theo đường. Người dùng cần kiểm tra thực địa, chi phí và nhu cầu trước khi quyết định vị trí.

## Chương 8. Kết luận và hướng phát triển *(GĐ4)*
