# Báo cáo audit TV1–TV4 và triển khai TV5 (GĐ1–GĐ3)

Ngày: 07/12/2026 · Baseline: `develop` = `origin/develop` = `18389b3` (working tree sạch) · Nhánh làm việc: `tv5` (tạo mới từ `develop`, chưa push).

Môi trường kiểm chứng: PostGIS `postgis/postgis:16-3.4` (Docker Compose, volume `marlens_pgdata`), nạp lại bằng `scripts/load_data.py`; backend chạy trong `backend/.venv` cài từ `requirements.txt`; frontend `npm ci`, `vite` dev. Máy có PostgreSQL cài sẵn ở cổng 5432 nên container được ánh xạ thêm cổng **5433** (file override trong thư mục tạm, không sửa `docker-compose.yml`). **Không có token WeMap** → không quan sát được phần vẽ bản đồ.

---

## A. Tổng quan

**Trước khi làm:** cả 4 nhánh `tv2`, `tv3`, `tv4` đã nằm trong `develop`; `tv1` có 1 commit (`a9d73fe`) không phải tổ tiên của `develop` nhưng nội dung dữ liệu/script đã vào qua squash PR #6 (`303f99f`, `git diff a9d73fe develop -- data scripts` rỗng). CSDL local trống (0 dòng). Backend đạt 112/112 test sau khi nạp dữ liệu. `main` **lệch** `develop` (PR #4 `docs/qa-gd2` merge thẳng vào `main`), chưa có tag nào.

**Số nhiệm vụ audit (TV1–TV4, GĐ1–GĐ3): 52** (TV1 13, TV2 13, TV3 16, TV4 10)

| COMPLETED | PARTIALLY_COMPLETED | NOT_IMPLEMENTED | INCORRECT | NOT_VERIFIED |
|---:|---:|---:|---:|---:|
| 41 | 4 | 0 | 1 | 6 |

“COMPLETED (code)” được tính vào COMPLETED nhưng chỉ xác minh bằng đọc code, chưa quan sát trên bản đồ.

---

## B. Kết quả audit TV1–TV4

Ký hiệu bằng chứng: **[T]** test pytest đạt · **[API]** gọi HTTP thật · **[DB]** truy vấn CSDL · **[UI]** quan sát trên trình duyệt · **[F]** đọc file/code.

### TV1 – Data/GIS

| GĐ | Nhiệm vụ | Trạng thái | Bằng chứng | Thiếu / lỗi |
|---|---|---|---|---|
| 1 | Ranh giới 34 tỉnh, EPSG:4326, Hoàng Sa/Trường Sa, < 5 MB | COMPLETED | [F] `data/processed/provinces.geojson` 2,3 MB; [DB] `tinh` = 34; [API] `/geo/provinces` 34 feature | – |
| 1 | Đổi thuộc tính `ma_tinh, ten, loai`, `ma_xa` | COMPLETED | [F] `scripts/prepare_boundaries.py`; [DB] mã CHAR(2)/(5) | – |
| 1 | Tách `wards_hanoi.geojson` 126 xã | COMPLETED | [DB] `xa_phuong` ma_tinh 01 = 126 | – |
| 1 | `data/sources.md` | COMPLETED | [F] tên, link, ngày tải, giấy phép, xử lý | – |
| 1 | Kiểm tra trên QGIS, đơn giản hóa mapshaper | NOT_VERIFIED | Chỉ có mô tả trong `sources.md` | Không có ảnh/biên bản QGIS |
| 2 | `population_tinh.csv`, `population_hanoi.csv` (ghép theo mã, ghi kỳ) | COMPLETED | [F] 34 và 126 dòng; [T] `test_csdl_khop_file_xu_ly`, `test_khong_dien_0_cho_du_lieu_thieu` | – |
| 2 | Dòng không khớp ghi `data_quality.md` | COMPLETED | [F] mục 2.1–2.2 (Thanh Hóa/Hoá, “–”/“-”) | – |
| 2 | `scripts/load_data.py` (json + psycopg + `ST_SetSRID(ST_Multi(ST_GeomFromGeoJSON))`) | PARTIALLY_COMPLETED | [DB] chạy xong, nạp 34/126/6.998 | In tổng kết lỗi `UnicodeEncodeError` trên console cp1252, thoát mã 1 sau khi đã commit (BUG-G3-06) |
| 3 | `pois.geojson` (id, ten, loai) từ Overpass | COMPLETED | [F] 6.998 Point, 10 loại; [T] 6.998 = số dòng `poi` | – |
| 3 | Nạp bảng `poi`, gán `ma_xa` bằng `ST_Within` | COMPLETED | [DB] 6.998/6.998 có `ma_xa` | – |
| 3 | `data_quality.md` (số POI từng loại, thiếu, trùng) | COMPLETED | [F] mục 3; [DB] số theo loại khớp từng dòng | – |
| 3 | Bảng `nguon_du_lieu` cho mọi lớp | COMPLETED | [DB] 5 dòng; [T] `test_nguon_du_lieu_du_moi_lop` | – |
| 3 | POI “hiện đúng trên bản đồ” | NOT_VERIFIED | [API] `/pois?bbox=` đạt | Không có token WeMap |

### TV2 – Backend

| GĐ | Nhiệm vụ | Trạng thái | Bằng chứng | Thiếu / lỗi |
|---|---|---|---|---|
| 1 | `docker-compose.yml`, `schema.sql` | COMPLETED | [DB] container chạy, 4 bảng + GIST | – |
| 1 | FastAPI `main.py`, `db.py`, `routers/`, `requirements.txt`, `.env.example` | PARTIALLY_COMPLETED | [F]; `pip install -r` đạt | `numpy` dùng trực tiếp nhưng không ghi trong `requirements.txt`; `ruff` 7 lỗi (BUG-G3-05) |
| 1 | `docs/api.md` chốt | COMPLETED | [F] hợp đồng v1 + ghi chú GĐ3 | – |
| 1 | `/api/health`, `/docs` | COMPLETED | [API] `{"status":"ok"}` | – |
| 2 | `provinces.py`, `geo.py`, `statistics.py`; 404/null | COMPLETED | [T] `test_api.py`; [API] | – |
| 2 | `/geo/provinces` < 3 MB; CORS | COMPLETED | [API] 210.687 B; `access-control-allow-origin: http://localhost:5173` | – |
| 2 | Kiểm tra bằng QGIS | NOT_VERIFIED | – | Không có minh chứng |
| 3 | `/api/search` có dấu = không dấu, tên bắt đầu xếp trước | COMPLETED | [T] `test_tim_co_dau_va_khong_dau_cung_ket_qua`; [API] | Không trả `ma_tinh` (BUG-G3-07, LOW) |
| 3 | `/api/filter` | PARTIALLY_COMPLETED | [T]; [API] 119 kết quả ≥ 30.000 | Không lọc được theo phường/xã → tiêu chí “phường trên 30.000 dân” sai (BUG-G3-01) |
| 3 | `/api/pois` (ST_MakeEnvelope), `/api/sources`, `/api/nganh` | COMPLETED | [T] `test_api_gd3.py`; [API] | – |
| 3 | VIEW `chi_tieu_xa`, `poi_dem` | COMPLETED | [DB] 126 dòng, 0 NULL; `poi_dem` 1.260 dòng có 0 tường minh | – |
| 3 | `POST /api/mpi` gọi `tinh_mpi_theo_nganh`, không sửa `app/mpi/` | COMPLETED | [F] `routers/mpi.py`; [API] trả đủ dạng Ví dụ 2 | – |
| 3 | `test_api.py` đạt | COMPLETED | [T] | – |

### TV3 – Frontend

| GĐ | Nhiệm vụ | Trạng thái | Bằng chứng | Thiếu / lỗi |
|---|---|---|---|---|
| 1 | Vite React + thư viện | COMPLETED | [F] `package.json`; `npm ci`, `npm run build` đạt | – |
| 1 | Token WeMap trong `.env`, `.env.example` không chứa token | COMPLETED | [F] `.env.example` rỗng; `.env` trong `.gitignore` | – |
| 1 | AppLayout (menu trái / tab dưới), MapProvider, MapView, 5 route | COMPLETED | [UI] desktop + mobile; chuyển 5 mục không tải lại trang (kiểm bằng biến `window`) | – |
| 1 | `map/colors.js`, `map/layers.js`, `api/client.js` | COMPLETED | [F] | – |
| 1 | Chép `provinces.geojson` vào `public/mock/`; JSON giả | PARTIALLY_COMPLETED | [F] chỉ có `geo_wards_01.json`, `statistics_01.json` | `VITE_USE_MOCK=true` không chạy (BUG-G3-03) |
| 2 | Dùng `api.geoProvinces()`, `api.geoWards()` | COMPLETED | [F] `MapDataContext.jsx` | – |
| 2 | Popup + InfoPanel (Card + Descriptions), null → “Chưa có dữ liệu” | COMPLETED | [F] `InfoPanel.jsx`, `format.js` | – |
| 2 | Hover đổi viền, `fitBounds`, bật/tắt lớp `setLayoutProperty` | COMPLETED | [F] `layers.js` | – |
| 2 | Không lỗi Console khi chọn tỉnh/xã | NOT_VERIFIED | – | Không có token WeMap |
| 3 | Tô màu dân số/mật độ, thang chung, xám cho null, Legend | COMPLETED (code) | [F] `choroplethColor`, `Legend.jsx` | Chưa quan sát trên bản đồ |
| 3 | Tìm kiếm gợi ý 300 ms; WeGeocoder; bộ lọc Slider/InputNumber; bay tới | COMPLETED | [UI] “ba dinh” → Ba Đình; lọc trả 119 dòng, Console sạch | Nút “Phường trên 30.000 dân” sai nghĩa (BUG-G3-01) |
| 3 | Lớp POI circle, `match` theo loai, bán kính nội suy | COMPLETED (code) | [F] `layers.js`, `poi.js` | – |
| 3 | Biểu đồ dân số xã so với TB tỉnh | COMPLETED (code) | [F] `PopulationChart.jsx`, `compareData()` | – |
| 3 | Lớp bật/tắt không lỗi khi đổi màn hình | NOT_VERIFIED | Trạng thái lớp nằm ở `MapDataProvider` (bọc ngoài Routes) | Cần token |
| 3 | Hướng dẫn TV4 React + antd | NOT_VERIFIED | – | Không có minh chứng trong repo |
| – | Chất lượng | INCORRECT (lint) | `npm run lint` 16 lỗi, 1 cảnh báo | BUG-G3-04 |

### TV4 – Decision

| GĐ | Nhiệm vụ | Trạng thái | Bằng chứng | Thiếu / lỗi |
|---|---|---|---|---|
| 1 | Bài toán, 6 ngành, trọng số mặc định → `nganh.json` | COMPLETED | [F]; [API] `/nganh` 6 ngành | – |
| 1 | `docs/mpi.md` (công thức, min–max, chia lại trọng số, thiếu dữ liệu, ví dụ 3 khu vực) | COMPLETED | [F]; [T] `test_mpi.py` khớp ví dụ tay | – |
| 1 | `mpi.py`, `test_mpi.py` | COMPLETED | [T] | – |
| 2 | `indicators.py` dùng `get_conn()`, không sửa `db.py` | COMPLETED | [F] `indicators.py:79`; [T] `test_indicators.py` | – |
| 2 | `analysis/ket_qua_gd2.csv`, notebook phân phối | COMPLETED | [F] `ket_qua_gd2.csv`, `phan_phoi_gd2.ipynb` | – |
| 2 | Lọc `dan_so_min`, `mat_do_min` + test | COMPLETED | [F] `loc_chi_tieu()`; [T] | – |
| 3 | Thêm `so_diem_ban`, `khoang_cach_buu_cuc`, `so_doi_thu` | COMPLETED | [F]; [T] `test_mpi_theo_nganh.py` | – |
| 3 | `tinh_mpi_theo_nganh` + test đủ 6 ngành | COMPLETED | [T] parametrize 6 ngành | – |
| 3 | Trọng số người dùng, `thanh_phan`, `thieu_du_lieu` | COMPLETED | [API] dạng đúng Ví dụ 2 | – |
| 3 | `analysis/do_nhay.md` 3 bộ trọng số | COMPLETED | [F]; [API] Bạch Mai hạng 1 (80,33) khớp bảng | – |

### Tích hợp toàn hệ thống

- **Đạt:** CSDL ↔ API ↔ frontend dùng chung hợp đồng `docs/api.md`; `routers/mpi.py` gọi đúng `tinh_mpi_theo_nganh` của TV4; VIEW của TV2 đúng tên/cột mà `indicators.py` đọc; `nguon_du_lieu` của TV1 hiện ở `/api/sources`; nguồn/kỳ trong `/statistics` đối chiếu được với `/sources` (test mới).
- **Chưa nối:** `/api/nganh`, `POST /api/mpi` đã có trong `client.js` nhưng chưa màn hình nào dùng (thuộc GĐ4). `/api/sources` chưa có trong `client.js` → TV5 đã thêm.
- **Rủi ro Git:** merge `develop → main` xung đột 8 file; bản sửa GĐ2 của TV5 (BUG-01, BUG-07…) chỉ có ở `main` (BUG-G3-02).

---

## C. Kết quả triển khai TV5 (GĐ3)

| Nhiệm vụ trong timeline | Kết quả |
|---|---|
| Màn hình Nguồn dữ liệu (`frontend/src/pages/NguonDuLieu/`): antd Table từ `/api/sources` | **Xong.** Bảng nguồn/kỳ/ghi chú, lọc không dấu, trạng thái tải/lỗi/Thử lại, giá trị thiếu “Chưa có dữ liệu”; vừa khung 360 px và mobile |
| Kiểm thử frontend – backend – CSDL; ghi lỗi | **Xong** trong giới hạn không có token: 10 test tích hợp mới, 8 lỗi ghi trong `docs/bugs-gd3.md` (chưa tạo GitHub Issue) |
| Chụp ảnh màn hình chức năng đã xong | **Một phần:** 4 ảnh ở `docs/screenshots/gd3/` (Nguồn dữ liệu, lọc, lỗi backend, Tìm kiếm & Lọc). Thiếu ảnh bản đồ/tô màu/POI vì không có token |
| Viết mục Dữ liệu cùng TV1; báo cáo đạt 50% | **Xong bản nháp:** `docs/bao-cao-gd3.md` (Ch.1–3 cập nhật, Ch.4 Dữ liệu, Ch.5 Cài đặt, Ch.6 Kiểm thử). TV1 cần duyệt Ch.4 |
| 21:00 CN 06/12: demo, merge develop → main, tag v0.3 | **Chưa làm (cần nhóm quyết):** hạn đã qua; merge/tag/push là thao tác ra remote. Đã chuẩn bị `docs/demo-script-gd3.md` gồm kịch bản và lệnh xử lý 8 xung đột |

**Tệp tạo mới / sửa (nhánh `tv5`):**

| Tệp | Loại |
|---|---|
| `frontend/src/pages/NguonDuLieu/NguonDuLieu.jsx` | Sửa (thay trang tạm) |
| `frontend/src/api/client.js` | Sửa: thêm `api.sources()` (1 dòng + chú thích) |
| `backend/tests/test_tich_hop_gd3.py` | Mới |
| `docs/bao-cao-gd3.md`, `docs/bugs-gd3.md`, `docs/demo-script-gd3.md`, `docs/TV5_IMPLEMENTATION_REPORT.md` | Mới |
| `docs/screenshots/gd3/*.jpg` (4 ảnh) | Mới |
| `docs/bao-cao-gd2.md`, `docs/bugs-gd2.md`, `docs/demo-script-gd2.md`, `docs/slide-outline-gd2.md` | Mang từ `origin/main` sang (không sửa nội dung) để `develop` không mất tài liệu GĐ2 |

Không sửa code của TV1–TV4. Không xóa tệp nào. Tệp cục bộ không commit: `backend/.venv/`, `frontend/node_modules/`, `frontend/.env` (token rỗng, đã gitignore), `.claude/launch.json` (cấu hình xem trước).

**Lưu ý implementation:** `NguonDuLieu.jsx` không gọi `setState` đồng bộ trong effect (tuân thủ quy tắc `react-hooks/set-state-in-effect` mà code cũ đang vi phạm); tải lại bằng khóa `reloadKey`; dùng `normalizeText` có sẵn; `Alert` dùng prop `title` (antd 6 đã bỏ `message`). Không thêm dữ liệu giả cho `/sources`.

---

## D. Kết quả kiểm thử

| Lệnh | Kết quả |
|---|---|
| `python scripts/load_data.py` (`DATABASE_URL=...:5433`) | Nạp 34 tỉnh, 126 xã, 6.998 POI, 5 nguồn; lỗi in cuối (BUG-G3-06) |
| `python -m pytest tests -q` (baseline `develop`) | 112 passed |
| `python -m pytest tests -q` (nhánh `tv5`) | **122 passed**, 0 failed, 0 skipped, 1 cảnh báo `httpx` |
| `ruff check backend` | 7 lỗi có sẵn (I001, FURB157); `test_tich_hop_gd3.py` sạch |
| `npm run lint` | 17 vấn đề có sẵn của TV3; `npx eslint src/pages/NguonDuLieu src/api` sạch |
| `npm run build` | Đạt (cảnh báo bundle 3,1 MB) |
| curl API thật | health ok; `/geo/provinces` 211 kB; search có/không dấu giống nhau; filter 119; `/pois` bbox 200; `/mpi` 126 feature, tổng trọng số 1; CORS đúng origin |
| Trình duyệt (Nguồn dữ liệu) | 5 dòng; lọc “dan so” → 2/5; backend tắt → báo lỗi; Thử lại → tải lại được; Console không lỗi |
| Trình duyệt (Tìm kiếm & Lọc) | “ba dinh” → Ba Đình, Hà Nội; lọc 30.000 → 119; Console không lỗi |

**Chưa kiểm thử được:** mọi thứ vẽ trên bản đồ WeMap (ranh giới, popup, tô màu, Legend, POI, WeGeocoder, `fitBounds`) vì máy không có token; tiêu chí 5–6 thuộc GĐ4.

---

## E. Cập nhật 08/12/2026: sửa toàn bộ lỗi GĐ3 và thêm `run.bat`

Nhóm thống nhất TV5 sửa hết các lỗi trong `docs/bugs-gd3.md`. Các mục A–D ở trên giữ nguyên như kết quả kiểm tra ngày 07/12. Sau khi sửa:

| Lỗi | Cách sửa (chi tiết trong `docs/bugs-gd3.md`) |
|---|---|
| BUG-G3-01 | `/api/filter` thêm `loai` (Phường/Xã), trả `loai`; màn Tìm kiếm có chọn loại; “Phường trên 30.000 dân” → 49 phường |
| BUG-G3-02 | Merge `origin/main` vào `tv5` (`f0da1b3`), xử lý 8 xung đột; còn gắn tag `v0.3` sau khi PR vào `main` |
| BUG-G3-03 | Vite dev phục vụ `/mock/*.geojson` từ `data/processed/` |
| BUG-G3-04 | Sửa 17 vấn đề ESLint không tắt quy tắc (tách `useMap.js`, `useMapData.js`; bỏ setState đồng bộ trong effect; ref đồng bộ trong layout effect) |
| BUG-G3-05 | `ruff --fix`; `numpy` trong `requirements.txt` (còn cảnh báo `httpx`) |
| BUG-G3-06 | `load_data.py` in UTF-8 |
| BUG-G3-07 | `/api/search` trả `ma_tinh` |
| BUG-G3-08 | Danh sách tỉnh lấy từ `/api/provinces`, không phụ thuộc bản đồ |
| BUG-G3-09 (mới) | Mã loại TTTM `ttm` → `tttm` ở `poi.js`, điểm TTTM hiện lại |
| BUG-G3-10 (mới) | Chọn tỉnh/kết quả trước khi bản đồ sẵn sàng được giữ lại và áp dụng khi bản đồ tải xong |

Thêm `run.bat` / `stop.bat` ở thư mục gốc (chạy cả CSDL, backend, frontend bằng 1 lần bấm; tự dùng cổng 5433 khi 5432 bị chiếm, nhờ `DB_PORT` trong `docker-compose.yml`) và `.gitattributes` giữ CRLF cho `.bat`.

Kiểm chứng: `pytest` **124 passed**; `ruff check backend scripts` sạch; `npx eslint .` 0 lỗi; `npm run build` đạt. Thử trên trình duyệt có token WeMap: 34 tỉnh, Hà Nội 126 xã/phường, tô màu + chú giải, popup + bảng thông tin có nguồn/kỳ, lớp điểm bán (zoom ≥ 11), tìm “ba dinh” bay tới, WeGeocoder, lọc 49 phường, màn Nguồn; Console không lỗi mới.

## F. Công việc còn lại

| Việc | Người | Mức |
|---|---|---|
| Push `tv5`, mở PR `tv5 → develop`, rồi merge `develop → main`, tag `v0.3` (và `v0.2`) | TV5 + nhóm duyệt | HIGH |
| Điền biên bản `docs/checklist.md` tiêu chí 1–4, chụp ảnh bản đồ cho báo cáo | TV5 | MEDIUM |
| Duyệt Chương 4 báo cáo | TV1 | LOW |
| Đưa 10 lỗi (đã sửa) lên GitHub Issues để lưu vết | TV5 | LOW |

---

## G. Kết luận

- **TV1–TV4:** khối lượng GĐ1–GĐ3 đã triển khai thật và chạy được trên dữ liệu thật; không có nhiệm vụ nào bị bỏ trống.
- **TV5 GĐ3:** màn hình Nguồn dữ liệu, kiểm thử tích hợp, danh sách lỗi, báo cáo 50%, sửa toàn bộ 10 lỗi và `run.bat` đã xong trên nhánh `tv5` (chưa push, chưa mở PR).
- **So với timeline GĐ3:** cả 5 tiêu chí demo cuối GĐ3 đạt khi thử có token. Còn bước chốt mốc (PR, merge `main`, tag `v0.3`) chờ nhóm duyệt.
