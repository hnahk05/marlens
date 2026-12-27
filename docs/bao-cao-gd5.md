# Báo cáo MarLens — bản Giai đoạn 5 (~90%)

**Nhóm 5 · Phiên bản 1.0 (ứng viên) · Cập nhật 14/12/2026 · Người tổng hợp: TV5 (QA/Slide)**
**Người viết từng phần:** Chương 4 – TV1 (Dữ liệu/GIS) · mục 3.4 – TV2 (Backend) · mục 3.5 – TV3 (Frontend) · mục 7.1 – TV4 (Hỗ trợ quyết định) · Chương 1, 2, 5, 6, 7.2, 8 – TV5

> Bản này thay [báo cáo GĐ4](bao-cao-gd4.md) (~70%). GĐ5 ghép nguyên văn phần viết của các thành viên (`data/bao-cao-du-lieu-gd5.md`, `backend/bao-cao-backend.md`, `frontend/bao-cao-giao-dien.md`, `analysis/danh_gia_mpi_gd5.md`), viết lại Chương 6 (kiểm thử hồi quy GĐ5) và Chương 8.
>
> **Còn thiếu để đạt 100%:** ảnh màn hình final của TV3 đặt vào báo cáo Word/PDF (ảnh tạm của TV5 ở `docs/screenshots/gd5/`); biên bản cài trên máy một thành viên khác (TV2, `backend/kiem-thu-may-sach.md`); trang bìa, mục lục, danh mục hình/bảng, tài liệu tham khảo theo mẫu của khoa; dàn trang.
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
| GĐ4 (07–10/12)** | **Màn hình Phân tích (trọng số, bảng xếp hạng, lớp MPI), So sánh, `/api/compare`, WeRouting, WeStyleSelector, `seed.sql`** | **Đã tích hợp vào `develop`, kịch bản demo đạt 6/6 tiêu chí (Chương 6)** |
| **GĐ5 (11–14/12)** | **Tích hợp, kiểm thử hồi quy, sửa lỗi trên nhánh `fix/*`, báo cáo, slide, video dự phòng; đóng băng code 21:00 14/12, tag `v1.0`** | **Kiểm thử hồi quy 6/6 tiêu chí trên bản build (Chương 6)** |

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

- **Hiệu năng:** mọi API < 1 giây (đo 10/12 và 14/12: chậm nhất `/api/geo/wards` 228 ms, `POST /api/mpi` ~150 ms); `/api/geo/provinces` 206 kB; bản đồ chỉ tạo một lần, đổi màn hình không tải lại trang.
- **Chuẩn dữ liệu:** EPSG:4326, thứ tự `[kinh độ, vĩ độ]`; mã hành chính là chuỗi (`ma_tinh` 2 ký tự, `ma_xa` 5 ký tự); thiếu dữ liệu là `null`, không điền 0; số mô phỏng gắn `loai_du_lieu = "mo_phong"` và nhãn “Mô phỏng”.
- **Minh bạch:** mỗi lớp có nguồn và kỳ số liệu (bảng `nguon_du_lieu`, màn hình Nguồn dữ liệu).
- **Bảo mật:** CORS giới hạn theo `CORS_ORIGINS` (mặc định cổng 5173 của `npm run dev` và 4173 của `npm run preview`); nội dung popup được `escapeHtml()`; token WeMap và chuỗi kết nối CSDL chỉ nằm trong `.env` (không commit).

---

## Chương 3. Kiến trúc hệ thống

### 3.1 Ba tầng

```
Frontend  Vite 8 · React 19 · Ant Design 6 · WeMap GL JS 0.0.4 · Recharts 3 · React Router 7
          http://localhost:5173
              │  REST JSON / GeoJSON (CORS: localhost:5173, localhost:4173)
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

### 3.3 Mô hình MPI (chi tiết ở `docs/mpi.md`)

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

### 3.4 Backend, cơ sở dữ liệu và API *(TV2 viết)*

Backend nằm giữa giao diện web và cơ sở dữ liệu không gian, làm bốn việc:

1. Lưu dữ liệu địa lý và thống kê (34 tỉnh, 126 xã/phường Hà Nội, 6.998 điểm POI) trong PostgreSQL/PostGIS.
2. Trả ranh giới hành chính dạng GeoJSON đã đơn giản hóa, đủ nhẹ để vẽ trên WeMap.
3. Tính các chỉ tiêu không gian: số điểm bán trong xã, khoảng cách tới bưu cục gần nhất, số đối thủ theo ngành.
4. Phục vụ chức năng hỗ trợ quyết định: gọi module MPI của TV4 để xếp hạng, và so sánh 2–3 khu vực.

Các dịch vụ WeMap (nền bản đồ, WeGeocoder, WeRouting) được trình duyệt gọi trực tiếp bằng token của nhóm. Backend không giữ token này.

#### 2. Công nghệ và lý do chọn

| Thành phần | Công nghệ | Lý do |
| --- | --- | --- |
| CSDL | PostgreSQL 16 + PostGIS 3.4, extension `unaccent` | PostGIS có sẵn kiểu hình học, chỉ mục không gian GIST, phép tính khoảng cách trên mặt cầu và hàm xuất GeoJSON. `unaccent` cho phép tìm tiếng Việt không dấu ngay trong SQL. |
| Chạy CSDL | Docker Compose, image `postgis/postgis:16-3.4` | Cả nhóm và máy demo dùng đúng một phiên bản; không phải cài PostgreSQL vào máy. |
| Web framework | FastAPI + Uvicorn | Tự sinh tài liệu OpenAPI tại `/docs` (frontend tra cứu, thầy chấm thử trực tiếp được). Pydantic kiểm tra tham số và trả lỗi 422 đồng nhất. |
| Truy cập CSDL | psycopg 3, SQL viết tay, không dùng ORM | Hầu hết logic là hàm không gian của PostGIS (`ST_Intersects`, `ST_Distance`, toán tử `<->`...), viết SQL trực tiếp rõ và nhanh hơn qua ORM. Mọi giá trị đều truyền bằng tham số (`%(ten)s`), không ghép chuỗi. |
| Tính toán MPI | pandas, numpy (module `app/mpi/` của TV4) | Chuẩn hóa min–max và xếp hạng trên bảng chỉ tiêu. |
| Kiểm thử, chất lượng mã | pytest, httpx (`TestClient`), ruff | Test gọi API thật trên CSDL thật; ruff kiểm tra quy tắc mã. |

Phiên bản các gói Python được ghim trong `backend/requirements.txt` (bản đã kiểm thử ở GĐ4), để máy mới cài ra đúng bản như máy demo.

#### 3. Kiến trúc backend

##### 3.1 Cấu trúc mã nguồn

```
backend/
├── app/
│   ├── main.py            tạo ứng dụng FastAPI, CORS, gắn 8 router dưới tiền tố /api
│   ├── db.py              get_conn(): mở kết nối psycopg từ biến DATABASE_URL
│   ├── routers/           mỗi file một nhóm endpoint
│   │   ├── provinces.py   danh sách tỉnh, xã
│   │   ├── geo.py         GeoJSON ranh giới
│   │   ├── statistics.py  chỉ tiêu một đơn vị hành chính
│   │   ├── search.py      tìm kiếm, lọc
│   │   ├── pois.py        điểm bán (POI)
│   │   ├── sources.py     nguồn dữ liệu
│   │   ├── mpi.py         danh mục ngành, xếp hạng MPI
│   │   └── compare.py     so sánh 2–3 khu vực
│   └── mpi/               module MPI (TV4): indicators.py, mpi.py, nganh.json
├── sql/
│   ├── schema.sql         bảng và chỉ mục không gian
│   ├── seed.sql           dữ liệu demo cố định (sinh tự động)
│   └── views.sql          2 VIEW chỉ tiêu và 2 chỉ mục bổ sung
├── tools/tao_seed.py      sinh lại seed.sql từ CSDL
└── tests/                 8 file, 147 test
```

Toàn bộ backend khoảng 1.100 dòng Python và SQL. Mỗi router độc lập, chỉ dùng chung `get_conn()` và vài hàm nhỏ (`tinh_ton_tai`, `chi_tieu`). Nhờ vậy các thành viên làm song song mà ít đụng file của nhau.

##### 3.2 Luồng xử lý một yêu cầu

```
Trình duyệt ──HTTP──▶ FastAPI: kiểm tra tham số (Pydantic) ──sai──▶ 422
                         │ đúng
                         ▼
                      Router: mở kết nối, chạy SQL có tham số
                         │
                         ▼
                      PostGIS: lọc bằng chỉ mục GIST/B-tree, tính hình học,
                               dựng sẵn GeoJSON khi cần
                         │
                         ▼
                      Router: ghép kết quả (MPI: gọi module TV4),
                              mã không có ─▶ 404, thiếu dữ liệu ─▶ 409
                         │
                         ▼
Trình duyệt ◀──JSON / GeoJSON (UTF-8)──
```

Nguyên tắc chung là **để PostGIS làm phần nặng**. Ví dụ, với `/api/geo/*`, PostgreSQL dựng toàn bộ chuỗi GeoJSON (`json_build_object`, `ST_AsGeoJSON`), còn backend trả nguyên chuỗi đó, không parse rồi mã hóa lại trong Python.

##### 3.3 Quy ước dữ liệu

Các quy ước này áp dụng cho mọi endpoint và được ghi thành "hợp đồng API" (`docs/api.md`), để TV3 và TV4 làm giao diện song song từ GĐ1:

- **Mã hành chính là chuỗi:** tỉnh 2 ký tự (Hà Nội là `"01"`), xã 5 ký tự. Lưu kiểu số thì mất số 0 ở đầu.
- **Thiếu dữ liệu trả `null`, không bao giờ điền 0.** Với bài toán chọn địa điểm, "không có điểm bán" và "chưa có số liệu" là hai chuyện khác nhau.
- **Mỗi chỉ tiêu đi kèm nguồn và kỳ số liệu:** `{ma_chi_tieu, gia_tri, don_vi, ky, nguon, loai_du_lieu}`.
- **Tọa độ** là WGS 84 (EPSG:4326), thứ tự `[kinh độ, vĩ độ]`, như GeoJSON và WeMap. Tên trường viết tiếng Việt không dấu, dạng snake_case.

#### 4. Cơ sở dữ liệu

##### 4.1 Mô hình dữ liệu

```
tinh (34)                          xa_phuong (126, Hà Nội)
──────────────────────            ─────────────────────────────
ma_tinh  CHAR(2)  PK  ◀────────── ma_tinh  CHAR(2)  FK
ten, loai                          ma_xa    CHAR(5)  PK  ◀──┐
dien_tich_km2, dan_so              ten, loai                 │ gán bằng ST_Within
ky, nguon                          dien_tich_km2, dan_so     │ khi nạp dữ liệu
geom  MultiPolygon 4326            ky, nguon                 │
                                   geom  MultiPolygon 4326   │
                                                             │
poi (6.998)                        nguon_du_lieu (5)         │
──────────────────────            ─────────────────────     │
id  SERIAL PK                      lop, nguon, ky, ghi_chu   │
ten, loai (10 mã)                                            │
ma_xa  CHAR(5)  ─────────────────────────────────────────────┘
geom  Point 4326
```

| Bảng | Nội dung | Số dòng | Dung lượng |
| --- | --- | ---: | ---: |
| `tinh` | Ranh giới 34 tỉnh/thành sau sắp xếp 2025, dân số, diện tích | 34 | 1,6 MB |
| `xa_phuong` | Ranh giới 126 xã/phường Hà Nội, dân số, diện tích | 126 | 2,5 MB |
| `poi` | Điểm bán lẻ, bưu cục và cửa hàng theo ngành từ OpenStreetMap (10 mã `loai`: `an_uong, tien_loi, thoi_trang, sieu_thi, dien_tu, cho, buu_cuc, nha_cua, my_pham, tttm`) | 6.998 | 1,3 MB |
| `nguon_du_lieu` | Nguồn, kỳ và ghi chú chất lượng của từng lớp dữ liệu | 5 | — |

Một số lựa chọn thiết kế:

- **Dân số và diện tích lưu thành cột của bảng hành chính**, không tách thành bảng chỉ tiêu dạng dài. MVP chỉ có hai chỉ tiêu quan sát, nên cách này đơn giản và truy vấn nhanh hơn. Mật độ không lưu mà tính khi truy vấn (`dan_so / NULLIF(dien_tich_km2, 0)`), để không bao giờ lệch với hai cột gốc.
- **`poi.ma_xa` được tính một lần lúc nạp dữ liệu** (`ST_Within(điểm, ranh giới xã)`), không tính lại mỗi lần truy vấn. Đếm POI theo xã nhờ vậy chỉ còn là phép lọc B-tree.
- **Hình học dùng kiểu `MultiPolygon` thống nhất,** vì nhiều tỉnh có đảo, và Đà Nẵng, Khánh Hòa còn gồm Hoàng Sa, Trường Sa.

##### 4.2 VIEW chỉ tiêu

Hai VIEW trong `views.sql` gom các phép tính không gian mà cả API và module MPI cùng cần, để hai nơi luôn ra cùng một con số:

| VIEW | Cột | Cách tính |
| --- | --- | --- |
| `poi_dem` | `ma_xa, loai, so_luong` | Đếm POI theo từng cặp (xã, loại). `CROSS JOIN` mọi loại đã nạp với mọi xã, nên xã không có điểm nào vẫn có dòng `so_luong = 0` **tường minh** (1.260 dòng = 126 × 10). Module MPI dựa vào điều này để phân biệt "0 điểm" với "chưa nạp loại đó". |
| `chi_tieu_xa` | `ma_xa, so_diem_ban, khoang_cach_buu_cuc` | `so_diem_ban` = số chợ, siêu thị, TTTM, cửa hàng tiện lợi trong xã; là `NULL` nếu chưa nạp POI. `khoang_cach_buu_cuc` = km từ một điểm nằm trong xã (`ST_PointOnSurface`, luôn nằm trong ranh giới, khác `ST_Centroid` có thể rơi ra ngoài xã hình lõm) tới bưu cục gần nhất. Toán tử `<->` chọn bưu cục gần nhất qua chỉ mục, rồi `ST_Distance` trên kiểu `geography` tính khoảng cách thật theo mét trên mặt cầu. |

##### 4.3 Chỉ mục

| Chỉ mục | Loại | Phục vụ |
| --- | --- | --- |
| `tinh`, `xa_phuong`, `poi` (`geom`) | GIST | Lọc theo khung nhìn (`/api/pois?bbox=`), phép không gian |
| `poi_ma_xa_loai_idx (ma_xa, loai)` | B-tree | Đếm POI theo xã và loại (VIEW, `/api/filter`) |
| `poi_buu_cuc_geom_idx` (`geom`, chỉ các dòng `loai = 'buu_cuc'`) | GIST một phần | Tìm bưu cục gần nhất: chỉ duyệt 108 bưu cục, không lướt qua gần 7.000 POI khác |

Hai chỉ mục cuối được thêm ở GĐ4 sau khi đo bằng `EXPLAIN ANALYZE` (mục 6).

##### 4.4 Khởi tạo và dữ liệu demo cố định

Khi Docker tạo volume mới, image PostGIS tự chạy các file trong `backend/sql/` theo thứ tự tên:

1. `schema.sql`: bật extension `postgis`, `unaccent`; tạo bảng và chỉ mục không gian.
2. `seed.sql` (5,2 MB): nạp toàn bộ dữ liệu demo bằng lệnh `COPY`, mất khoảng 5 giây.
3. `views.sql`: tạo VIEW và chỉ mục bổ sung. Có thể chạy lại bất cứ lúc nào mà không mất dữ liệu (`CREATE OR REPLACE`, `IF NOT EXISTS`).

`seed.sql` được sinh tự động bằng `tools/tao_seed.py` từ CSDL đã nạp qua `scripts/load_data.py` (TV1). Hình học ghi dạng văn bản EWKT với 6 chữ số thập phân (khoảng 0,1 m), bằng độ chính xác của dữ liệu nguồn. Nhờ vậy file nhỏ hơn bản dump nhị phân (7,8 MB) mà không mất thông tin: so mã băm md5 của từng bảng giữa CSDL gốc và CSDL dựng từ seed thì trùng khớp hoàn toàn. Seed giúp máy mới hoặc máy demo không cần chạy script xử lý dữ liệu; làm lại CSDL chỉ cần `docker compose down -v` rồi `docker compose up -d`.

#### 5. API

##### 5.1 Danh sách endpoint

13 endpoint, cùng tiền tố `/api`. Tài liệu tương tác ở `http://localhost:8000/docs`, hợp đồng và ví dụ ở `docs/api.md`.

| Nhóm | Endpoint | Chức năng |
| --- | --- | --- |
| Hệ thống | `GET /api/health` | Kiểm tra dịch vụ |
| Hành chính | `GET /api/provinces` · `GET /api/provinces/{ma_tinh}/wards` | Danh sách tỉnh, xã kèm dân số, diện tích, mật độ |
| Bản đồ | `GET /api/geo/provinces` · `GET /api/geo/wards?ma_tinh=` | GeoJSON ranh giới đã đơn giản hóa |
| Thống kê | `GET /api/statistics/{ma}` | Chỉ tiêu của một tỉnh hoặc xã, kèm nguồn và kỳ |
| Tìm kiếm | `GET /api/search?q=` · `GET /api/filter` | Tìm theo tên (không dấu); lọc xã theo dân số, mật độ, loại, "chưa có bưu cục" |
| Điểm bán | `GET /api/pois?bbox=&loai=` | GeoJSON điểm POI trong khung nhìn |
| Nguồn | `GET /api/sources` | Nguồn và kỳ của 5 lớp dữ liệu |
| Quyết định | `GET /api/nganh` · `POST /api/mpi` · `GET /api/compare?ma=&nganh=` | 6 ngành và trọng số mặc định; xếp hạng MPI kèm GeoJSON tô màu; so sánh 2–3 khu vực |

##### 5.2 Mã lỗi

| Mã | Khi nào | Ví dụ |
| --- | --- | --- |
| 422 | Tham số sai định dạng hoặc giá trị không hợp lệ | `ma_tinh=1`; từ khóa dưới 2 ký tự; `bbox` không đủ 4 số; trọng số âm hoặc tổng bằng 0; ngành không có; so sánh 1 hoặc 4 mã, trùng mã, khác cấp |
| 404 | Mã đúng định dạng nhưng không có trong CSDL | `/api/statistics/99999` |
| 409 | Yêu cầu hợp lệ nhưng dữ liệu cần thiết chưa có | MPI cho tỉnh chưa có dữ liệu cấp xã; lọc "chưa có bưu cục" khi chưa nạp bưu cục (tránh kết luận sai rằng mọi xã đều chưa có) |

Mọi lỗi trả `{"detail": "..."}` bằng tiếng Việt, để giao diện hiện thẳng cho người dùng.

##### 5.3 Các kỹ thuật xử lý chính

- **Đơn giản hóa ranh giới** (`/api/geo/*`, `POST /api/mpi`): `ST_SimplifyPreserveTopology` với sai số 0,005° (khoảng 500 m) cho tỉnh và 0,0001° (khoảng 10 m) cho xã. Phép này giữ đúng quan hệ kề nhau, nên bản đồ không bị hở hay chồng ranh giới. Kết quả: 34 tỉnh còn 206 kB, 126 xã Hà Nội còn 451 kB. Bản gốc của xã là 3 MB.
- **Tìm kiếm tiếng Việt không dấu** (`/api/search`): so khớp `unaccent(lower(ten)) LIKE '%từ khóa%'`, nên "ba dinh", "Ba Đình", "BA ĐÌNH" cho cùng kết quả. Ký tự đặc biệt của `LIKE` (`%`, `_`) trong từ khóa được escape. Kết quả sắp theo: tên bắt đầu bằng từ khóa trước, tỉnh trước xã. Mỗi kết quả kèm `bbox` để bản đồ bay tới; `bbox` lấy theo mảnh đất liền lớn nhất (`ST_Dump`), nên tìm "Đà Nẵng" không bị kéo ra Hoàng Sa.
- **Điểm bán theo khung nhìn** (`/api/pois`): lọc bằng `ST_Intersects(geom, ST_MakeEnvelope(...))` trên chỉ mục GIST. Frontend gọi lại sau mỗi lần kéo hoặc zoom bản đồ.
- **Xếp hạng MPI** (`POST /api/mpi`): backend kiểm tra tỉnh, gọi `tinh_mpi_theo_nganh()` của TV4, rồi ghép điểm MPI vào ranh giới từng xã. Kết quả là một phản hồi dùng cho cả bảng xếp hạng lẫn lớp tô màu bản đồ. Lỗi trọng số từ module MPI được chuyển thành 422.
- **So sánh khu vực** (`/api/compare`): một truy vấn lấy chỉ tiêu, điểm đại diện `tam` và bưu cục gần nhất của 2–3 khu vực. Nếu có `nganh`, backend tính MPI một lần cho mỗi tỉnh liên quan rồi lấy hạng của từng khu vực trong bảng xếp hạng toàn tỉnh, nên số liệu khớp đúng màn hình Phân tích. Tọa độ `tam` và bưu cục được trả kèm để trình duyệt gọi WeRouting vẽ đường đi; khoảng cách dùng cùng cách tính với VIEW `chi_tieu_xa`.

#### 6. Hiệu năng

Mục tiêu GĐ4 là mọi API phản hồi dưới 1 giây. Kết quả đo trên máy của nhóm (CSDL Docker cục bộ, trung vị các lần gọi sau lần đầu):

| Endpoint | Kích thước | Thời gian |
| --- | ---: | ---: |
| `/api/provinces`, `/api/statistics/{ma}`, `/api/search`, `/api/sources`, `/api/nganh` | ≤ 4 kB | 10–60 ms |
| `/api/filter` (lọc "chưa có bưu cục") | 6 kB | 70 ms |
| `/api/pois` (toàn bộ 6.998 điểm) | 1,1 MB | 90 ms |
| `/api/geo/provinces` | 206 kB | 140–270 ms |
| `/api/geo/wards?ma_tinh=01` | 451 kB | 230–330 ms |
| `POST /api/mpi` (Hà Nội, 126 xã) | 472 kB | **150 ms** (trước tối ưu: 1.500 ms) |
| `/api/compare` (3 xã, có ngành) | 5 kB | 170–190 ms |

TV5 đo độc lập trong biên bản kiểm thử GĐ4 và ra số tương tự: chậm nhất là `/api/geo/wards` với 228 ms.

`POST /api/mpi` ban đầu mất 1,5 giây. Đo từng bước rồi xử lý từng chỗ:

1. **VIEW `chi_tieu_xa` mất 531 ms.** `EXPLAIN ANALYZE` cho thấy hai nguyên nhân: mỗi xã phải quét cả bảng `poi` để đếm điểm bán, và phép tìm bưu cục gần nhất lướt qua mọi loại POI. Thêm `poi_ma_xa_loai_idx` và chỉ mục GIST một phần cho bưu cục đưa VIEW xuống **26 ms**, không phải sửa câu SQL.
2. **Đơn giản hóa 126 ranh giới xã mất khoảng 200 ms mỗi lần.** Ranh giới không đổi khi ứng dụng chạy, nên kết quả được giữ trong bộ nhớ backend sau lần tính đầu.
3. **Python mã hóa lại khoảng 470 kB tọa độ thành JSON mất khoảng 600 ms.** Backend giữ hình học ở dạng chuỗi GeoJSON do PostGIS sinh ra rồi ghép thẳng vào phản hồi.

Sau tối ưu, lần gọi đầu tiên sau khi bật backend mất khoảng 560 ms (vì phải nạp bộ nhớ đệm); các lần sau khoảng 150 ms.

#### 8. Bảo mật và vận hành

- **Truy vấn có tham số:** mọi giá trị người dùng nhập đều truyền qua tham số của psycopg, không ghép vào chuỗi SQL, nên tránh được SQL injection. Tham số còn được kiểm tra định dạng trước khi chạm CSDL (mã tỉnh `^\d{2}$`, `bbox` 4 số trong khoảng hợp lệ, `limit` 1–50).
- **Cấu hình qua biến môi trường:** `DATABASE_URL` và `CORS_ORIGINS` đặt trong `backend/.env`, không commit. CORS chỉ cho phép địa chỉ frontend (mặc định `http://localhost:5173` và `http://localhost:4173` của bản build, bổ sung GĐ5).
- **Không giữ bí mật:** backend không cần token WeMap hay khóa dịch vụ nào.
- **Chỉ đọc:** API không có thao tác ghi; dữ liệu chỉ thay đổi qua `seed.sql` hoặc script nạp của TV1.

### 3.5 Giao diện, bản đồ, trực quan hóa và tìm kiếm *(TV3 viết)*

#### 1. Tổng quan

Giao diện MarLens là web app chạy trên trình duyệt, xây dựng bằng React và Vite, hiển thị bản đồ bằng WeMap. Frontend lấy dữ liệu từ backend FastAPI qua REST API. Mọi lời gọi API đi qua một tệp chung là `src/api/client.js`.

#### 2. Bố cục và các màn hình

Giao diện gồm thanh điều hướng bên trái, bảng điều khiển và vùng bản đồ.

| Màn hình | Đường dẫn | Chức năng chính |
|---|---|---|
| Bản đồ | `/ban-do` | Bật/tắt lớp, tô màu theo dân số hoặc mật độ, xem thông tin khu vực |
| Tìm kiếm | `/tim-kiem` | Tìm tỉnh, xã (có dấu hoặc không dấu) và địa chỉ, lọc, bay tới kết quả |
| Phân tích | `/phan-tich` | Chọn ngành, chỉnh trọng số MPI, xem bảng xếp hạng |
| So sánh | `/so-sanh` | So sánh 2–3 khu vực bằng bảng và biểu đồ |
| Nguồn dữ liệu | `/nguon-du-lieu` | Xem nguồn, kỳ số liệu và ghi chú độ tin cậy |

Màn hình Phân tích do TV4 phụ trách chính, TV3 hỗ trợ. Màn hình Nguồn dữ liệu do TV5 phụ trách.

#### 3. Bản đồ dùng chung

Bản đồ chỉ được tạo một lần và giữ nguyên khi chuyển màn hình. Các màn hình không tự tạo bản đồ mà dùng chung đối tượng bản đồ qua `useMap()`. Cách này tránh tải lại bản đồ và giữ được vị trí đang xem.

Các lớp bản đồ gồm ranh giới tỉnh, xã/phường và điểm bán (OpenStreetMap). Phạm vi ranh giới là 34 tỉnh, thành; dữ liệu cấp xã làm thí điểm tại Hà Nội.

#### 4. Trực quan hóa

- Dân số và mật độ được tô theo thang 5 bậc màu, từ vàng nhạt (thấp) đến đỏ đậm (cao).
- Khu vực thiếu dữ liệu được tô xám và ghi "Chưa có dữ liệu", không tự điền số 0.
- Số liệu mô phỏng có nhãn "Mô phỏng".
- Số được viết theo kiểu Việt Nam, ví dụ 48.200 và 12,5.

#### 5. Tìm kiếm

Người dùng tìm tên tỉnh, xã có dấu hoặc không dấu, tìm địa chỉ qua WeGeocoder, lọc theo dân số và mật độ. Bấm vào một kết quả thì bản đồ bay tới vị trí đó.

#### 7. Hạn chế

- Dữ liệu cấp xã mới có cho Hà Nội.
- Bản đồ nền và tìm địa chỉ phụ thuộc dịch vụ WeMap và kết nối mạng.
- Gói `wemap-gl-js` làm bundle 3,4 MB (gzip ~970 kB); lần tải đầu trên mạng chậm mất vài giây.
- Trên điện thoại, nút điều khiển bản đồ nằm sát bảng điều khiển dưới; dùng được nhưng chật.

#### Cấu trúc mã nguồn frontend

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

## Chương 4. Dữ liệu *(TV1 viết, TV5 ghép)*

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

### 4.5 Mô hình dữ liệu địa lý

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

### 4.6 Kiểm chứng số liệu app với nguồn (GĐ5)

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

**Kiểm tra lại của TV5 (14/12/2026, bản build `develop` @ GĐ5):** so **toàn bộ** 34 tỉnh + 126 xã/phường giữa `GET /api/statistics/{ma}` và hai tệp nguồn (`population_tinh.csv`, `population_hanoi.csv`): dân số, diện tích, mật độ (= dân số / diện tích, làm tròn 1 chữ số) và tên văn bản nguồn — **0/160 sai lệch**. Bảng của TV1 chọn phần lớn là địa bàn trong kịch bản demo, nên TV5 rút thêm 10 khu vực ngẫu nhiên thật (`random.seed(20261214)`):

| STT | Mã | Tên | Dân số nguồn = app | Diện tích nguồn = app (km²) | Mật độ app |
|:-:|:-:|---|---:|---:|---:|
| 1 | `14` | Sơn La | 1.404.587 | 14.108,89 | 99,6 |
| 2 | `46` | Huế | 1.432.986 | 4.947,11 | 289,7 |
| 3 | `51` | Quảng Ngãi | 2.161.755 | 14.832,55 | 145,7 |
| 4 | `00127` | Việt Hưng | 83.188 | 12,91 | 6.443,7 |
| 5 | `10231` | Thượng Phúc | 45.464 | 28,91 | 1.572,6 |
| 6 | `00082` | Cửa Nam | 52.751 | 1,68 | 31.399,4 |
| 7 | `00352` | Phương Liệt | 81.977 | 3,20 | 25.617,8 |
| 8 | `00283` | Vĩnh Tuy | 90.583 | 2,33 | 38.876,8 |
| 9 | `10441` | Mỹ Đức | 53.640 | 52,73 | 1.017,3 |
| 10 | `10330` | Chuyên Mỹ | 44.859 | 35,54 | 1.262,2 |

Cả 10 khớp. Giới hạn: phép đối chiếu so app với **tệp CSV đã nhập từ nghị quyết**; việc nhập từ văn bản nghị quyết vào CSV đã được TV1 kiểm ở GĐ2 bằng tổng dân số Hà Nội (8.807.523), không đối chiếu lại từng dòng với văn bản gốc ở GĐ5.

---

## Chương 5. Cài đặt

Hướng dẫn chi tiết từng bước và bảng lỗi thường gặp: [backend/README.md](../backend/README.md) (TV2) và [README.md](../README.md).

### 5.1 Môi trường

| Thành phần | Phiên bản | Ghi chú |
|---|---|---|
| Git | bất kỳ | |
| Docker Desktop | bản mới, bật ảo hóa (WSL 2) | chạy PostGIS 16-3.4 |
| Python | 3.12 (khuyên dùng) hoặc 3.11 | backend FastAPI; `requirements.txt` ghim phiên bản, tự chọn numpy 2.4.6 cho Python 3.11 (sửa GĐ5) |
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
- **(GĐ5)** `requirements.txt` ghim `numpy==2.5.5` chỉ cài được trên Python ≥ 3.12; chú thích tiếng Việt trong tệp làm pip 24 trên Windows lỗi `UnicodeDecodeError`. Đã sửa ở nhánh `fix/be-gd5-cai-dat` (Chương 6).
- Không dùng `docker volume prune` trên máy demo: lệnh xóa volume của mọi dự án khác.

### 5.6 Chức năng đã cài đặt (bản v1.0)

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

- **Kiểm thử đơn vị/API (pytest, 147 ca):** chạy trên PostGIS có dữ liệu thật; test cần CSDL tự bỏ qua nếu chưa có dữ liệu. Danh sách file và người viết: mục 3.4 (kiểm thử tự động của TV2).
- **Kiểm thử dữ liệu dựng lại:** container PostGIS tạm, volume trống, chỉ mount `backend/sql`; chạy toàn bộ pytest trên CSDL đó, rồi xóa đúng container tạm.
- **Kiểm thử cài đặt sạch:** tạo môi trường Python mới, cài `requirements.txt` bằng pip mặc định của Python, chạy pytest và `ruff`.
- **Kiểm thử giao diện end-to-end trên bản build:** `npm run build` + `npm run preview` (cổng 4173), token WeMap thật, chạy 6 tiêu chí của `docs/checklist.md`, theo dõi Console; thử bố cục điện thoại (375×812) và đổi kích thước khung.
- **Đối chiếu số liệu:** script gọi API so với tệp nguồn (mục 4.6) và với bảng MPI của TV4 (mục 7.1).
- **Tĩnh:** `ruff check`, `npm run lint`.

Biên bản GĐ5: [docs/bien-ban-kiem-thu-gd5.md](bien-ban-kiem-thu-gd5.md). Biên bản trước: [GĐ4](bien-ban-kiem-thu-gd4.md), [GĐ3](bao-cao-gd3.md).

### 6.2 Kết quả hồi quy GĐ5 (14/12/2026)

| Hạng mục | Kết quả |
|---|---|
| `pytest` trên CSDL đang dùng | 147 đạt / 0 lỗi |
| `pytest` trên CSDL dựng mới từ `seed.sql` (container tạm) | 147 đạt; nạp 34 tỉnh · 126 xã · 6.998 POI · 5 nguồn, 0 dòng `ERROR` trong log |
| Cài `requirements.txt` vào môi trường mới, Python 3.11.9 | **Lỗi** trước khi sửa (BUG-G5-01, 02); đạt sau khi sửa, 147/147 test trên môi trường mới |
| `ruff check`, `npm run lint` | Sạch |
| `npm run build` | Đạt (cảnh báo bundle 3,4 MB do `wemap-gl-js`, đã biết từ GĐ3) |
| `npm run preview` | Không gọi được API trước khi sửa (BUG-G5-03); đạt sau khi sửa |
| Đối chiếu dữ liệu | 160/160 khu vực khớp nguồn; 10 khu vực ngẫu nhiên khớp |
| Đối chiếu MPI | 6 ngành + 3 bộ trọng số độ nhạy khớp `analysis/danh_gia_mpi_gd5.md` |
| Lỗi | 5 lỗi mới (BUG-G5-01..05), đã sửa cả 5 trên nhánh `fix/be-gd5-cai-dat` và `fix/fe-gd5-hoi-quy` |

### 6.3 Đối chiếu 6 tiêu chí nghiệm thu trên bản build

| Tiêu chí | Kết quả |
|---|---|
| 1. Bản đồ và địa phương | Đạt: chọn Hà Nội → 126 xã/phường; bấm Cửa Nam → popup mã 00082, 52.751 người, 31.399,4 người/km² (khớp nguồn) |
| 2. Ít nhất hai lớp hợp lệ | Đạt: ranh giới tỉnh, xã/phường, điểm bán OSM (10 loại) bật/tắt độc lập |
| 3. Tìm theo tên và địa chỉ | Đạt **sau khi sửa BUG-G5-04**: “ba dinh” → Ba Đình; WeGeocoder “Bach Khoa Ha Noi” → Chợ Bách Khoa (21,0018° B, 105,8453° Đ), bản đồ bay tới |
| 4. Nguồn và kỳ số liệu | Đạt: 5 lớp có nguồn và kỳ, khớp nguồn trong popup |
| 5. Trọng số và thứ hạng MPI | Đạt: đẩy “Đối thủ” lên tối đa → 13,51/13,51/8,11/10,81/54,05% (tổng 100%), Bạch Mai 89,37; bảng và bản đồ đổi cùng lúc |
| 6. Kịch bản shop mỹ phẩm | Đạt: Bạch Mai 80,33 hạng 1 → So sánh với Hoàn Kiếm, Tương Mai (80,3 / 78,4 / 77,6) → WeRouting 1 / 2 / 2 phút tới bưu cục gần nhất |

### 6.4 Kiểm thử giao diện theo trình duyệt

| Nội dung | Kết quả |
|---|---|
| Chromium (khung trình duyệt của Claude desktop, cùng nhân với Chrome và Edge) | Đạt 6/6 tiêu chí |
| Edge, Chrome cài trên máy | *TV3 xác nhận khi demo thử (chưa có biên bản)* |
| Chế độ điện thoại 375×812 | Bố cục thanh tab dưới, bản đồ phía trên; đạt sau khi sửa BUG-G5-05 (đổi kích thước) |
| Console | Không còn lỗi đỏ sau khi sửa BUG-G5-04 |

### 6.5 Lỗi phát hiện ở GĐ5 và đã sửa

| Mã | Mức | Mô tả | Sửa |
|---|---|---|---|
| BUG-G5-01 | **Nghiêm trọng** | `numpy==2.5.5` yêu cầu Python ≥ 3.12; máy Python 3.11 (gồm máy demo) không cài được backend, `run.bat` dừng ở bước pip | Ghim theo phiên bản Python: 2.5.5 cho ≥ 3.12, 2.4.6 cho < 3.12 |
| BUG-G5-02 | Cao | Chú thích tiếng Việt trong `requirements.txt` làm pip 24 trên Windows lỗi `UnicodeDecodeError` (đọc theo code page cp1252) | Chú thích ASCII |
| BUG-G5-03 | Cao | `npm run preview` (cổng 4173) không gọi được API do CORS — TV3 đã ghi nhận nhưng chưa sửa | CORS mặc định và `run.bat` thêm `http://localhost:4173` |
| BUG-G5-04 | Cao | Ô tìm địa chỉ WeGeocoder không bao giờ ra kết quả, Console báo `Cannot read properties of undefined (reading 'search')`: SDK 0.0.4 cần truyền `provider` | Truyền `weGeoCoderProvider({ version: 1 })` |
| BUG-G5-05 | Trung bình | Chuyển bố cục máy tính → điện thoại, bản đồ giữ kích thước cũ, còn vùng xám lớn | `ResizeObserver` gọi `map.resize()` |
| (tồn GĐ4) | Thấp | Biểu đồ So sánh ẩn nhãn khu vực ở giữa | `XAxis interval={0}` |

Tồn tại chưa sửa (thấp, không ảnh hưởng kịch bản demo): chưa chọn khu vực từ bảng xếp hạng sang So sánh; chưa có Error Boundary; chọn 1 khu vực ở So sánh có dòng 422 trong Network.

---

## Chương 7. Kết quả và đánh giá

### 7.1 Hỗ trợ quyết định *(TV4 viết)*

> **Cập nhật 27/12/2026 (GĐ6):** mục này dùng dữ liệu Đà Nẵng, 7 chỉ tiêu, 7 ngành. Các chương khác vẫn ghi kết quả GĐ5 tại Hà Nội (5 chỉ tiêu, 6 ngành). Kết quả MPI Hà Nội và phần TV5 kiểm tra ngày 14/12 xem ở [đánh giá MPI GĐ5](../analysis/danh_gia_mpi_gd5.md) và [biên bản kiểm thử GĐ5](bien-ban-kiem-thu-gd5.md).

MarLens dùng MPI để giúp người dùng thu hẹp danh sách xã/phường cần khảo sát tại Đà Nẵng. Người dùng chọn một trong bảy ngành, xem và điều chỉnh trọng số mặc định của bảy chỉ tiêu, sau đó bấm **Tính**. Hệ thống chuẩn hóa trọng số về tổng 1 và trả điểm MPI từ 0 đến 100, xếp hạng cùng GeoJSON để tô trên bản đồ. Bảng và lớp MPI dùng cùng một phản hồi. Mở chi tiết dòng để xem đóng góp của từng chỉ tiêu theo công thức `100 × trọng số chuẩn hóa × điểm thành phần`; bấm dòng để định vị địa bàn. Khi thiếu chỉ tiêu có trọng số dương, hệ thống nêu tên chỉ tiêu thiếu, không xếp hạng và tô xám địa bàn đó.

Với dữ liệu dân cư và 10.175 điểm POI đã nạp, API tính được MPI cho 93/94 xã/phường ở cả bảy ngành; đặc khu Hoàng Sa không xếp hạng. Ở ngành **Mỹ phẩm**, Thanh Khê đứng đầu (80,28) nhờ dân số và mật độ cao nhất thành phố, tiếp theo là Hải Châu (77,37) với sức mua ước lượng cao nhất và An Hải (61,88). Với **Ăn uống**, năm phường dẫn đầu và thứ tự giữ nguyên, nhưng Hải Châu chỉ còn hơn An Hải 0,58 điểm vì đã có 499 điểm ăn uống được ghi nhận. Ngành **Du lịch – lưu trú** khác hẳn: Sơn Trà đứng đầu (75,67), tiếp theo là Hải Vân (69,69) và Bà Nà (57,61), do điểm tham quan chiếm 45% trọng số.

MPI là chỉ số ưu tiên khảo sát, không phải dự báo doanh thu. Người dùng cần kiểm tra thực địa, chi phí và nhu cầu trước khi quyết định vị trí.

#### Kết quả MPI trên 7 ngành (trọng số mặc định)

| Ngành | Địa bàn hạng 1 | MPI |
|---|---|---:|
| Làm đẹp – mỹ phẩm | Thanh Khê (`20209`) | 80,28 |
| Nhà cửa – Đời sống | Hải Châu (`20242`) | 77,20 |
| Thời trang | Thanh Khê (`20209`) | 77,34 |
| Bách hóa – Thực phẩm | Thanh Khê (`20209`) | 93,43 |
| Điện thoại – Điện tử | Hải Châu (`20242`) | 71,98 |
| Ăn uống | Thanh Khê (`20209`) | 62,95 |
| Du lịch – lưu trú | Sơn Trà (`20263`) | 75,67 |

Không so điểm tuyệt đối giữa hai ngành vì trọng số và nhóm đối thủ khác nhau. Top 5 từng ngành: [đánh giá MPI Đà Nẵng](../analysis/danh_gia_mpi_da_nang.md).

#### Độ nhạy trọng số trong ngành Mỹ phẩm

| Kịch bản | Trọng số — dân số / mật độ / điểm bán / bưu cục / đối thủ / sức mua / tham quan | Trùng top 10 mặc định | Khác biệt đáng chú ý |
|---|---|---:|---|
| Mặc định | 20 / 20 / 15 / 20 / 10 / 15 / 0 | 10/10 | Thanh Khê hạng 1 (80,28) |
| Ưu tiên dân cư | 35 / 30 / 10 / 10 / 5 / 10 / 0 | 9/10 | Thanh Khê hạng 1 (86,93); Hoà Xuân vào thay Hội An Tây |
| Ưu tiên bưu cục | 10 / 10 / 10 / 50 / 10 / 10 / 0 | 10/10 | Hải Châu lên hạng 1 (87,09) |
| Ưu tiên sức mua | 10 / 10 / 15 / 15 / 10 / 40 / 0 | 8/10 | Hải Châu lên hạng 1 (84,07); Hội An, Hội An Đông vào thay An Khê, Hoà Khánh |

Số trùng đo thành viên top 10, không đo số địa bàn giữ nguyên hạng. Trong các cấu hình đã thử, Thanh Khê và Hải Châu luôn ở hai hạng đầu nhưng có thể đổi chỗ, nên cần khảo sát cả hai.

#### Giới hạn

- **Thiếu dữ liệu đối thủ:** chỉ 5/93 khu vực có ghi nhận cửa hàng mỹ phẩm, nhà cửa 9/93, ăn uống 51/93. Thanh Khê và Hải Châu chưa ghi nhận đối thủ mỹ phẩm nào nhưng vẫn nhận trọn 10 điểm của chỉ tiêu này. App hiện cảnh báo "chưa ghi nhận đối thủ" thay vì coi đó là điểm mạnh.
- **Điểm tham quan:** các điểm nối nhau dưới 50 m tính là một nơi, để từng ngôi tháp Mỹ Sơn không bị đếm riêng. Mô hình chưa phân biệt nơi nổi tiếng với điểm ngắm cảnh nhỏ; thứ hạng của Hải Vân chủ yếu dựa vào loại thứ hai.
- **Sức mua** là ước lượng gián tiếp từ ngân hàng/ATM, khách sạn 4–5 sao và trung tâm thương mại; hệ số do nhóm chọn. 66/94 xã/phường có giá trị 0.
- Khoảng cách bưu cục là khoảng cách địa lý, không phải thời gian di chuyển theo đường.

#### Góc thương mại điện tử

Với người bán online, MarLens hỗ trợ ba việc: chọn khu vực đặt kho hoặc điểm giao nhận (màn hình Phân tích), xem vùng giao được trong 5–15 phút (Vùng phục vụ), và thử tính số đơn hòa vốn theo kênh bán (**Ước tính bán online và giao hàng**). Ở công cụ cuối, người dùng chỉ nhập số họ biết sẵn: số đơn đã gửi, số đơn bị trả lại, tổng tiền bán, tổng tiền nhập hàng và chi phí cố định trong một tháng. App tự tính các khoản phí, phần còn lại và số đơn hòa vốn.

Công cụ có hai kiểu bán. **Giao quanh shop** dành cho khách ở gần, giao trong 5–15 phút; số đơn đổi theo dân trong vùng. **Bán cả nước** dành cho Shopee, TikTok Shop và web riêng; hàng gửi qua hãng vận chuyển nên kết quả không phụ thuộc vị trí trên bản đồ.

Phí giao gần lấy từ bảng giá GrabExpress tại Đà Nẵng (08/07/2026), phí giao cả nước lấy từ bảng giá GHTK (18/12/2026), khác nhau theo tuyến và cân nặng. Phí sàn lấy theo ngành trong biểu phí 2026 của Shopee và TikTok Shop, qua trang tổng hợp. Khoảng 60% dân số cả nước mua sắm trực tuyến năm 2025 (Thời báo Tài chính Việt Nam). Số của shop điền sẵn chỉ là ví dụ. Vì chưa tìm được số liệu công khai theo xã/phường về đơn hàng hay hành vi mua online, các yếu tố này không được đưa vào điểm MPI. So sánh Shopee, TikTok Shop, kênh riêng và điểm bán, kèm đầy đủ nguồn: [MarLens trong thương mại điện tử](../analysis/thuong_mai_dien_tu.md).

Các giả định của mô hình được phân tích thêm trong [câu hỏi phản biện và trả lời](phan-bien-mpi.md).

### 7.2 Đánh giá theo mục tiêu

| Mục tiêu | Đánh giá |
|---|---|
| Bản đồ thị trường 34 tỉnh, thí điểm 126 xã/phường Hà Nội | **Đạt.** 160/160 khu vực khớp tệp nguồn (mục 4.6); tổng dân số 126 xã = dân số Hà Nội |
| Đa ngành, đổi ngành thì đổi đối thủ và trọng số | **Đạt** cho 6 ngành, 126/126 xã có điểm ở mọi ngành; Mỹ phẩm, Nhà cửa có độ phủ OSM thấp (21/126, 28/126 xã) |
| Minh bạch nguồn, kỳ số liệu | **Đạt:** bảng `nguon_du_lieu`, màn hình Nguồn (5 lớp), popup ghi nguồn + kỳ từng chỉ tiêu |
| Hỗ trợ ra quyết định | **Đạt:** xếp hạng MPI theo trọng số, so sánh 2–3 phương án, thời gian tới bưu cục bằng WeRouting, bảng độ nhạy và 12 câu phản biện |
| Hiệu năng | **Đạt:** mọi API < 1 s |
| Cài đặt lặp lại được | **Đạt có điều kiện:** máy mới dựng CSDL từ `seed.sql` (34/126/6.998), 147/147 test; cài gói Python trên 3.11 chỉ đạt sau sửa GĐ5; buổi thử trên máy một thành viên khác chưa có biên bản |

**Hạn chế:** POI OSM thiếu ở ngoại thành; MPI dùng khoảng cách đường chim bay, thời gian WeRouting là ô tô, chưa phải xe máy giao hàng; chưa chọn được khu vực từ bảng xếp hạng sang So sánh (phải gõ tên hoặc dùng URL); chỉ Hà Nội có dữ liệu cấp xã; ứng dụng chưa có Error Boundary.

---

## Chương 8. Kết luận và hướng phát triển

### 8.1 Kết luận

MarLens là web app bản đồ thị trường trên nền WeMap, tích hợp ranh giới hành chính 2 cấp sau sắp xếp năm 2025 (34 tỉnh/thành, 126 xã/phường Hà Nội), dân số và diện tích theo các nghị quyết của Quốc hội và UBTVQH, cùng 6.998 điểm POI OpenStreetMap. Trên nền dữ liệu đó, chỉ số MPI (5 chỉ tiêu, 6 ngành, trọng số tùy chỉnh) giúp người dùng thu hẹp danh sách xã/phường cần khảo sát, so sánh 2–3 phương án và xem thời gian tới bưu cục gần nhất bằng WeRouting.

Sau 5 giai đoạn, sản phẩm đáp ứng 6/6 tiêu chí nghiệm thu trên bản build, số liệu trên app khớp nguồn ở 160/160 khu vực, số MPI trong báo cáo khớp app, có 147 test tự động, dữ liệu demo đóng gói thành `seed.sql` để dựng lại trên máy mới. Kịch bản shop mỹ phẩm cho kết quả ưu tiên khảo sát Bạch Mai, Hoàn Kiếm, Tương Mai; đổi sang Ăn uống giữ năm địa bàn dẫn đầu nhưng đổi thứ tự — minh họa việc mô hình phản ánh giả định của từng ngành.

MPI là công cụ ưu tiên khảo sát dựa trên chỉ tiêu tương đối và giả định trọng số; nó không dự báo doanh thu hay xác suất thành công (xem [12 câu phản biện](phan-bien-mpi.md)).

### 8.2 Bài học của nhóm

- **Ghép theo mã, không theo tên:** tránh lệch do “Thanh Hóa/Thanh Hoá”, dấu gạch trong tên phường.
- **Dữ liệu demo cố định** (`seed.sql`) và **ghim phiên bản gói** giúp bản demo không đổi theo thời gian; nhưng ghim phải kiểm trên đúng phiên bản Python của máy demo (BUG-G5-01).
- **Kiểm thử trên bản build, không chỉ bản dev:** hai lỗi GĐ5 (CORS cổng 4173, WeGeocoder) chỉ lộ ra khi chạy `npm run preview` và đi hết kịch bản.
- **Đối chiếu chéo thay vì chỉ kiểm mã 200:** test so `/api/compare` với `/api/mpi`, script so app với tệp nguồn.

### 8.3 Hướng phát triển

| Hướng | Nội dung |
|---|---|
| Mở rộng dữ liệu | Nạp cấp xã cho các tỉnh khác (schema và API đã thiết kế theo `ma_tinh`); bổ sung POI thương mại/khảo sát thực địa cho ngành ít điểm OSM |
| Chỉ tiêu tốt hơn | Thời gian di chuyển bằng WeRouting (xe máy) tính sẵn cho mọi xã thay khoảng cách đường chim bay; thêm chỉ tiêu sức mua, giá thuê mặt bằng |
| Mô hình | Kiểm tra tương quan dân số – mật độ, thử chuẩn hóa theo ngưỡng/phân vị; hiệu chỉnh trọng số bằng dữ liệu đơn hàng thật nếu có |
| Giao diện | Chọn khu vực từ bảng xếp hạng sang So sánh; Error Boundary; xuất báo cáo PDF cho một phương án |
| Vận hành | Connection pool, xác thực và giới hạn tần suất trước khi đưa lên Internet; tách bundle WeMap để tải nhanh hơn |

---

## Phụ lục

- A. Hợp đồng API đầy đủ: [docs/api.md](api.md)
- B. Mô hình MPI: [docs/mpi.md](mpi.md); kịch bản: [analysis/kich_ban.md](../analysis/kich_ban.md); độ nhạy: [analysis/do_nhay.md](../analysis/do_nhay.md)
- C. Nguồn và chất lượng dữ liệu: [data/sources.md](../data/sources.md), [data/data_quality.md](../data/data_quality.md)
- D. Hướng dẫn cài đặt: [README.md](../README.md), [backend/README.md](../backend/README.md), checklist máy sạch [backend/kiem-thu-may-sach.md](../backend/kiem-thu-may-sach.md)
- E. Biên bản kiểm thử: [GĐ4](bien-ban-kiem-thu-gd4.md), [GĐ5](bien-ban-kiem-thu-gd5.md); câu hỏi phản biện: [phan-bien-mpi.md](phan-bien-mpi.md)
- F. Ảnh màn hình: `docs/screenshots/gd4/`, `docs/screenshots/gd5/`
