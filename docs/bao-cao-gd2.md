# Báo cáo Giai đoạn 2 — MarLens
**Nhóm 5 | Phiên bản: 0.2 | Ngày: 2026-12-04**

---

## Chương 1: Giới thiệu

### 1.1 Bối cảnh bài toán

Việt Nam có hơn 1,2 triệu cơ sở kinh doanh bán lẻ và dịch vụ, tập trung không đồng đều giữa các quận/phường đô thị. Doanh nghiệp nhỏ và vừa, cũng như các hệ thống giao hàng thương mại điện tử, cần lựa chọn địa điểm đặt điểm giao nhận, cửa hàng hoặc kho đệm theo ngành hàng và theo đặc điểm dân cư từng khu vực — quyết định hiện nay chủ yếu dựa vào kinh nghiệm và khảo sát thủ công.

Sau khi sắp xếp đơn vị hành chính theo Nghị quyết 202/2025/QH15 (tỉnh) và Nghị quyết 1656/NQ-UBTVQH15 (xã/phường Hà Nội), bản đồ hành chính Việt Nam có **34 tỉnh/thành phố** và Hà Nội có **126 xã/phường** — tập dữ liệu ổn định cho giai đoạn thử nghiệm 2025.

### 1.2 Mục tiêu hệ thống MarLens

**MarLens** (Market Lens) là hệ thống WebGIS hỗ trợ ra quyết định chọn khu vực đặt điểm giao nhận/kinh doanh theo ngành tại Việt Nam. Hệ thống nhắm đến hai nhóm người dùng:

- **Người kinh doanh nhỏ / đội vận hành logistics:** cần đánh giá nhanh tiềm năng thị trường một khu vực theo ngành hàng cụ thể (mỹ phẩm, thời trang, ăn uống…).
- **Nhà phân tích địa lý:** cần so sánh nhiều khu vực, điều chỉnh trọng số chỉ tiêu và xem kết quả trực quan trên bản đồ.

Mục tiêu cuối GĐ2 là cho phép người dùng **chọn tỉnh → xem 126 xã/phường Hà Nội → xem popup thông tin từ API thật → xếp hạng MPI theo 2 chỉ tiêu dân số và mật độ**.

### 1.3 Phạm vi Giai đoạn 2

| Mốc | Nội dung |
|---|---|
| GĐ1 (đã hoàn thành) | Khung app 5 route, bản đồ WeMap 34 tỉnh, API health, tài liệu api.md và mpi.md |
| **GĐ2 (báo cáo này)** | **Dữ liệu thật 34 tỉnh + 126 xã/phường HN, API thống kê, GeoJSON tối ưu, bộ tính MPI, xếp hạng** |
| GĐ3 (kế hoạch) | POI thật từ OSM, 5 chỉ tiêu MPI đầy đủ, WeRouting, so sánh nhiều kịch bản |

---

## Chương 2: Yêu cầu hệ thống

### 2.1 Yêu cầu chức năng (theo 5 phân hệ/route)

| Route | Phân hệ | Yêu cầu chức năng GĐ2 |
|---|---|---|
| `/ban-do` | Bản đồ | Hiển thị ranh giới 34 tỉnh từ `GET /api/geo/provinces`; click tỉnh → zoom + tải 126 xã/phường HN từ `GET /api/geo/wards?ma_tinh=01`; click tỉnh/xã → popup tên+mã+dân số+mật độ; bảng thông tin chi tiết từ `GET /api/statistics/{ma}`; bật/tắt lớp bản đồ; giá trị `null` hiển thị "Chưa có dữ liệu" |
| `/tim-kiem` | Tìm kiếm | Tìm tỉnh/xã/phường theo tên qua `GET /api/search?q=`, không phân biệt dấu tiếng Việt |
| `/phan-tich` | Phân tích MPI | Chọn tỉnh + ngành → `POST /api/mpi` → bảng xếp hạng 126 xã/phường; điều chỉnh trọng số → cập nhật xếp hạng; `GET /api/nganh` cho danh mục ngành mặc định |
| `/so-sanh` | So sánh | (GĐ3) So sánh 2 kịch bản trọng số trên cùng tập địa bàn |
| `/nguon-du-lieu` | Nguồn dữ liệu | Hiển thị bảng nguồn số liệu tỉnh/xã kèm kỳ và link Nghị quyết |

### 2.2 Yêu cầu phi chức năng

**Hiệu năng:**
- `GET /api/geo/provinces` trả payload < 3 MB (đạt được nhờ `ST_SimplifyPreserveTopology` với sai số ~500 m).
- `GET /api/geo/wards?ma_tinh=01` (126 xã Hà Nội) trả < 1 MB (sai số ~10 m).
- Thời gian phản hồi `/api/statistics/{ma}` < 100 ms (truy vấn đơn index PK).

**Chuẩn hóa dữ liệu:**
- Tất cả geometry lưu và trả về ở CRS **EPSG:4326** (WGS 84, [kinh độ, vĩ độ]).
- Mã hành chính: tỉnh 2 ký tự (`CHAR(2)`), xã/phường 5 ký tự (`CHAR(5)`), giữ số 0 đầu.
- Trọng số MPI tổng = 1 (chuẩn hóa tự động trong `_chuan_hoa_trong_so()`).
- Giá trị thiếu không được thay bằng 0; để `null` trong JSON.

**Bảo mật:**
- CORS chỉ cho phép origin trong `CORS_ORIGINS` (env var, mặc định `localhost:5173`).
- Nội dung popup HTML được escape bằng `escapeHtml()` để tránh XSS.
- Không lưu token hay secret trong source code; dùng `.env` không commit vào Git.

---

## Chương 3: Kiến trúc hệ thống

### 3.1 Tổng quan kiến trúc 3 tầng

```
┌─────────────────────────────────────────────────────────────┐
│  Tầng Giao diện (Frontend)                                  │
│  Vite 8 + React 19 + Ant Design 6 + WeMap GL JS 0.0.4       │
│  react-router-dom 7 (SPA, 5 route, không reload trang)      │
│  Recharts 3 (biểu đồ phân tích)                             │
│  http://localhost:5173                                      │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTP REST (JSON / GeoJSON)
                           │ CORS origin: localhost:5173
┌──────────────────────────▼──────────────────────────────────┐
│  Tầng Logic (Backend)                                       │
│  FastAPI 0.11x + Uvicorn + Pydantic v2                      │
│  Routers: provinces, geo, statistics, mpi_router, search    │
│  Module MPI: mpi.py, indicators.py, nganh.json              │
│  http://localhost:8000                                      │
└──────────────────────────┬──────────────────────────────────┘
                           │ psycopg3 (psycopg[binary])
┌──────────────────────────▼──────────────────────────────────┐
│  Tầng Dữ liệu (Database)                                    │
│  PostgreSQL 16 + PostGIS 3.4 (Docker)                       │
│  Bảng: tinh, xa_phuong, poi, nguon_du_lieu                  │
│  GIST index trên cột geom                                   │
│  localhost:5432 / db: marlens                               │
└─────────────────────────────────────────────────────────────┘
```

### 3.2 Luồng dữ liệu chính

**Luồng 1 — Hiển thị bản đồ tỉnh:**
```
Browser                FastAPI               PostGIS
  │── GET /api/geo/provinces ────────────────►│
  │                        │── SELECT + ST_SimplifyPreserveTopology ──►│
  │                        │◄── GeoJSON text (~200 kB) ───────────────│
  │◄── GeoJSON FeatureCollection ──────────────│
  │── wemap-gl addSource / addLayer ──────────►│ (local WeMap render)
```

**Luồng 2 — Click tỉnh → thông tin + xã/phường:**
```
BanDo.jsx                        FastAPI              PostGIS
  │── api.geoWards("01") ────────►│── SELECT geom HN──►│
  │── api.statistics("01") ───────►│── SELECT tinh ────►│
  │◄── FeatureCollection 126 wards─│◄──────────────────│
  │◄── { chi_tieu: [...] } ────────│◄──────────────────│
  │── setWards(map, fc) ──────────►│ (WeMap render)
  │── InfoPanel update ──────────►│ (React state)
```

**Luồng 3 — Xếp hạng MPI:**
```
PhanTich.jsx           FastAPI              PostGIS
  │── POST /api/mpi ──►│                        │
  │   { ma_tinh, nganh,│── SELECT xa_phuong ───►│
  │     trong_so }     │◄── 126 rows ───────────│
  │                    │── tinh_mpi_theo_nganh() (pandas, in-memory)
  │◄── { trong_so_da_chuan_hoa, xep_hang: [...126 items] }
  │── render bảng Recharts / Ant Design Table
```

### 3.3 Thiết kế cơ sở dữ liệu PostGIS

```sql
-- Tỉnh/thành phố: 34 dòng (sau sắp xếp ĐVHC 2025)
CREATE TABLE tinh (
  ma_tinh  CHAR(2) PRIMARY KEY,
  ten      TEXT NOT NULL,
  loai     TEXT,                    -- 'Tỉnh' hoặc 'Thành phố trực thuộc TW'
  dien_tich_km2  NUMERIC,
  dan_so   INTEGER,
  ky       TEXT,                    -- Kỳ số liệu, ví dụ '2025'
  nguon    TEXT,                    -- Trích dẫn Nghị quyết
  geom     geometry(MultiPolygon, 4326)
);

-- Xã/phường: 126 dòng Hà Nội (sau sắp xếp ĐVHC 2025)
CREATE TABLE xa_phuong (
  ma_xa    CHAR(5) PRIMARY KEY,
  ten      TEXT NOT NULL,
  loai     TEXT,                    -- 'Phường', 'Xã', 'Thị trấn'
  ma_tinh  CHAR(2) REFERENCES tinh(ma_tinh),
  dien_tich_km2  NUMERIC,
  dan_so   INTEGER,
  ky       TEXT,
  nguon    TEXT,
  geom     geometry(MultiPolygon, 4326)
);

CREATE INDEX ON tinh      USING GIST (geom);
CREATE INDEX ON xa_phuong USING GIST (geom);
```

**Nguồn dữ liệu:**
- Ranh giới: file GeoJSON nội bộ được xây dựng từ nguồn công khai, cập nhật theo Nghị quyết 202/2025/QH15.
- Dân số & diện tích tỉnh: Nghị quyết 202/2025/QH15 (kỳ 2025).
- Dân số & diện tích xã/phường Hà Nội: Nghị quyết 1656/NQ-UBTVQH15 (kỳ 2025).

### 3.4 Thiết kế API Backend (FastAPI)

| Method | Endpoint | Mô tả | Tham số |
|---|---|---|---|
| GET | `/api/health` | Kiểm tra dịch vụ | — |
| GET | `/api/provinces` | 34 tỉnh kèm thống kê | — |
| GET | `/api/provinces/{ma_tinh}/wards` | Xã/phường theo tỉnh | `ma_tinh`: CHAR(2) |
| GET | `/api/geo/provinces` | GeoJSON 34 tỉnh (< 3 MB) | — |
| GET | `/api/geo/wards` | GeoJSON xã/phường | `ma_tinh`: query param |
| GET | `/api/statistics/{ma}` | Chỉ tiêu tỉnh hoặc xã | `ma`: 2 hoặc 5 ký tự số |
| GET | `/api/nganh` | Danh mục 6 ngành + trọng số | — |
| POST | `/api/mpi` | Xếp hạng MPI theo ngành | body: `{ma_tinh, nganh, trong_so?}` |
| GET | `/api/search` | Tìm kiếm tỉnh/xã theo tên | `q`: chuỗi, không phân biệt dấu |

**Quy ước lỗi:**
- `404`: mã địa chính không tồn tại.
- `422`: sai định dạng tham số (FastAPI tự động).
- `400`: trọng số MPI không hợp lệ.
- Chỉ tiêu thiếu → `gia_tri: null`, `ky: null`, `nguon: null` (không lỗi).

### 3.5 Thuật toán MPI (Market Potential Index)

**Công thức chuẩn hóa min-max:**

$$x_i = \frac{v_i - \min(V)}{\max(V) - \min(V)}$$

Với chỉ tiêu chiều âm (thấp hơn có lợi): dùng $1 - x_i$. Nếu tất cả giá trị hợp lệ bằng nhau: gán $x_i = 0.5$.

**Điểm MPI:**

$$\text{MPI} = 100 \times \sum_{i} w_i \cdot x_i \quad \text{với} \sum w_i = 1$$

**Quy tắc xử lý dữ liệu thiếu:**
- Chỉ bắt buộc có dữ liệu ở chỉ tiêu có trọng số > 0.
- Thiếu một chỉ tiêu trọng số dương → MPI = `null`, hạng = `null`.
- Không điền giá trị thiếu bằng 0 hoặc tự phân bổ lại trọng số.
- Xếp hạng trước khi làm tròn; đồng điểm thì đồng hạng (kiểu `1, 1, 3`).

**Chỉ tiêu GĐ2 (2 chỉ tiêu, dữ liệu thật):**

| Chỉ tiêu | Chiều | Trọng số demo |
|---|---|---|
| Dân số (`dan_so`) | Cao hơn có lợi (+1) | 50% |
| Mật độ (`mat_do`) | Cao hơn có lợi (+1) | 50% |

**Kết quả GĐ2:** Top 5 xã/phường Hà Nội theo MPI (dân số + mật độ, kỳ 2025):

| Hạng | Mã | Tên | MPI |
|---|---|---|---|
| 1 | 00070 | Hoàn Kiếm | 77.6 |
| 2 | 00226 | Văn Miếu - Quốc Tử Giám | 77.6 |
| 3 | 00292 | Bạch Mai | 74.2 |
| 4 | 00322 | Tương Mai | 70.9 |
| 5 | 00070+ | *(xem analysis/ket_qua_gd2.csv)* | — |

*(Nguồn: `analysis/ket_qua_gd2.csv` — kết quả chạy full 126 xã/phường)*

### 3.6 Cấu trúc Frontend (React SPA)

```
frontend/src/
├── api/
│   └── client.js          # Tất cả lời gọi API; hỗ trợ VITE_USE_MOCK
├── layout/
│   └── AppLayout.jsx      # Menu trái (desktop) / tab dưới (mobile)
├── map/
│   ├── MapContext.jsx     # MapProvider + useMap() hook
│   ├── MapView.jsx        # Khởi tạo WeMap một lần, không recreate
│   ├── colors.js          # Hệ màu lớp bản đồ
│   └── layers.js          # Quản lý source/layer WeMap GL JS
├── components/
│   ├── InfoPanel.jsx      # Card thống kê Ant Design Descriptions
│   └── LayerPanel.jsx     # Bật/tắt layer qua Switch
├── pages/
│   ├── BanDo/             # Route chính: bản đồ + thông tin + MPI
│   ├── TimKiem/           # Tìm kiếm tỉnh/xã
│   ├── PhanTich/          # Phân tích MPI (kết nối /api/mpi)
│   ├── SoSanh/            # So sánh kịch bản (GĐ3)
│   └── NguonDuLieu/       # Bảng nguồn số liệu
└── utils/
    └── format.js          # fmtNumber, escapeHtml, normalizeText
```

**Nguyên tắc thiết kế quan trọng:**
- `MapView` nằm trong `AppLayout` ngoài `<Outlet>` → bản đồ tạo một lần, không bị xóa khi đổi route.
- `MapContext` cung cấp instance `map` cho tất cả page component qua `useMap()`.
- Tất cả API call qua `api/client.js`; mock chỉ bật khi `VITE_USE_MOCK=true` (phát triển offline).

---

*Báo cáo GĐ2 (~30% tổng khối lượng) | TV5 – QA/Slide | Kế tiếp: Chương 4 (Triển khai), Chương 5 (Kiểm thử), Chương 6 (Kết luận)*
