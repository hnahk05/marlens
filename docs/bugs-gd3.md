# Danh sách lỗi GĐ3 — MarLens

Người ghi: TV5 · Ngày thử: 07/12/2026, thử lại sau khi sửa 08/12/2026 · Nhánh: `tv5` · CSDL: PostGIS 16-3.4 đã nạp bằng `scripts/load_data.py` (34 tỉnh, 126 xã HN, 6.998 POI).

Nhóm thống nhất TV5 sửa toàn bộ lỗi dưới đây trên nhánh `tv5`. Mỗi mục giữ mẫu GitHub Issue (bước tái hiện, thực tế/mong đợi) và ghi thêm cách sửa, cách kiểm. Chưa tạo Issue trên GitHub. Mức độ: CRITICAL / HIGH / MEDIUM / LOW.

| Mã | Tiêu đề | Mức | Người sửa | Trạng thái |
|---|---|---|---|---|
| BUG-G3-01 | Lọc “Phường trên 30.000 dân” trả cả xã | MEDIUM | TV5 | Đã sửa |
| BUG-G3-02 | `main` lệch `develop`: merge develop → main xung đột 8 file, chưa có tag | HIGH | TV5 | Đã sửa trên `tv5`; còn gắn tag `v0.3` sau khi PR vào `main` |
| BUG-G3-03 | `VITE_USE_MOCK=true` không chạy: thiếu file giả trong `public/mock/` | MEDIUM | TV5 | Đã sửa |
| BUG-G3-04 | `npm run lint` báo 16 lỗi, 1 cảnh báo | LOW | TV5 | Đã sửa (còn cảnh báo kích thước bundle khi build) |
| BUG-G3-05 | `ruff check` báo 7 lỗi; `requirements.txt` thiếu `numpy`; cảnh báo `httpx` | LOW | TV5 | Đã sửa (còn cảnh báo `httpx`, xem dưới) |
| BUG-G3-06 | `load_data.py` lỗi in tiếng Việt trên console cp1252 | LOW | TV5 | Đã sửa |
| BUG-G3-07 | `/api/search` không trả `ma_tinh` | LOW | TV5 | Đã sửa |
| BUG-G3-08 | Không có bản đồ thì ô chọn tỉnh ở Tìm kiếm hiện mã “01” | LOW | TV5 | Đã sửa |
| BUG-G3-09 | Điểm “Trung tâm thương mại” không hiện, chú giải xám | MEDIUM | TV5 | Đã sửa (phát hiện khi thử có token) |
| BUG-G3-10 | Chọn tỉnh/kết quả tìm kiếm trước khi bản đồ sẵn sàng thì bị bỏ qua | LOW | TV5 | Đã sửa (phát hiện khi thử có token) |

Kiểm sau khi sửa: `pytest` 124 đạt · `ruff check backend scripts` sạch · `npx eslint .` 0 lỗi · `npm run build` đạt · thử tay trên trình duyệt có token WeMap (mục cuối).

---

### BUG-G3-01 · Lọc “Phường trên 30.000 dân” trả cả xã

- **Bước:** Tìm kiếm → Lọc xã/phường → bấm “Phường trên 30.000 dân” → Lọc. Hoặc `GET /api/filter?ma_tinh=01&dan_so_min=30000`.
- **Thực tế (trước):** 119 kết quả, gồm **70 xã** và 49 phường.
- **Mong đợi:** chỉ 49 phường.
- **Đã sửa:** `/api/filter` thêm tham số tùy chọn `loai` (`Phường` | `Xã`, giá trị khác trả 422) và trả thêm trường `loai` (`backend/app/routers/search.py`). `api.filter()` gửi `loai`; màn Tìm kiếm có nhóm nút “Tất cả / Phường / Xã”, nút “Phường trên 30.000 dân” đặt `loai = Phường` + `dan_so_min = 30000`, mỗi kết quả có thẻ loại. Cập nhật `docs/api.md`.
- **Kiểm:** `test_filter_theo_loai_phuong_tren_30000_dan`, `test_filter_loai_sai_tra_422` (`test_api_gd3.py`), `test_loc_phuong_tren_30000_dan` (`test_tich_hop_gd3.py`); trên giao diện ra 49 phường.

### BUG-G3-02 · `main` lệch `develop`

- **Thực tế (trước):** PR #4 merge thẳng vào `main`, không vào `develop`; merge `develop → main` xung đột 8 file; `main` còn `backend/app/mpi/nganh.py`, `backend/app/routers/mpi_router.py` không dùng; chưa có tag.
- **Đã sửa:** commit `f0da1b3` merge `origin/main` vào `tv5`: 8 file xung đột lấy bản `develop` (mới hơn, đủ test), xóa 2 file cũ, giữ tài liệu GĐ2, thêm `numpy` vào `requirements.txt`. `origin/main` giờ là tổ tiên của `tv5` → PR `tv5 → develop` rồi `develop → main` không còn xung đột.
- **Còn lại (cần cả nhóm):** mở PR, merge, rồi gắn tag `v0.3` trên commit merge vào `main` (cân nhắc `v0.2` lên `6254ef7`). Chưa push/merge/tag vì chưa được yêu cầu.

### BUG-G3-03 · Chế độ dữ liệu giả không chạy

- **Thực tế (trước):** `client.js` đọc `/mock/provinces.geojson`, `wards_hanoi.geojson`, `pois.geojson` nhưng `public/mock/` không có.
- **Đã sửa:** `frontend/vite.config.js` thêm plugin phục vụ 3 file đó thẳng từ `data/processed/` khi `npm run dev` (không chép 6,7 MB vào repo, luôn khớp dữ liệu TV1; file cùng tên trong `public/mock/` vẫn được ưu tiên). Thêm `api.provinces()` bản giả.
- **Kiểm:** cả 3 đường dẫn `/mock/*.geojson` trả 200 trên dev server.

### BUG-G3-04 · Lint frontend

- **Thực tế (trước):** 16 lỗi, 1 cảnh báo (`react-hooks/refs`, `set-state-in-effect`, `only-export-components`, `exhaustive-deps`, `no-unused-vars`).
- **Đã sửa (không tắt quy tắc):**
  - Tách context ra `src/map/useMap.js`, `src/map/useMapData.js` (hook + hằng), file `.jsx` chỉ còn Provider.
  - `MapDataContext.jsx`: đồng bộ ref trong `useLayoutEffect`; thống kê lưu theo mã (`statsOf`), trạng thái tải suy ra từ đó; chỉ `setState` trong callback của promise.
  - `MapView.jsx`: trạng thái “thiếu token” tính sẵn, effect phụ thuộc `[setMap]`.
  - `TimKiem.jsx`: kết quả tìm gắn với từ khóa (`found`), WeGeocoder bật/tắt ngay trong thao tác bấm.
- **Kiểm:** `npx eslint .` 0 lỗi. `npm run build` vẫn cảnh báo bundle > 500 kB (do `wemap-gl-js`), chỉ là cảnh báo, chưa tách chunk.

### BUG-G3-05 · Chất lượng backend

- **Đã sửa:** `ruff check --fix` (thứ tự import, `Decimal(2)`); `numpy` đã có trong `requirements.txt` (commit `f0da1b3`).
- **Còn lại:** cảnh báo pytest `Using httpx with starlette.testclient is deprecated; install httpx2`. Giữ `httpx` vì gói `httpx2` mới, chưa thống nhất đưa vào; không ảnh hưởng kết quả test.

### BUG-G3-06 · `load_data.py` lỗi in tiếng Việt

- **Đã sửa:** đầu `main()` gọi `sys.stdout.reconfigure(encoding="utf-8", errors="replace")`; `run.bat` đặt thêm `PYTHONIOENCODING=utf-8`.
- **Kiểm:** chạy trên PowerShell mặc định, thoát mã 0.

### BUG-G3-07 · `/api/search` thiếu `ma_tinh`

- **Đã sửa:** mọi kết quả có `ma_tinh` (cấp tỉnh: bằng `ma`). Bản giả trả cùng dạng. Cập nhật `docs/api.md`.
- **Kiểm:** `test_api_gd3.py` kiểm tập khóa và `ma_tinh == "01"`.

### BUG-G3-08 · Ô chọn tỉnh phụ thuộc bản đồ

- **Đã sửa:** `MapDataContext` tải danh sách tỉnh bằng `api.provinces()` (`/api/provinces`) ngay khi mở trang; `provinceOptions` dùng ranh giới nếu đã có, không thì dùng danh sách này.
- **Kiểm:** ô chọn tỉnh hiện “Hà Nội” cả khi bản đồ chưa tải.

### BUG-G3-09 · Điểm “Trung tâm thương mại” không hiện

- **Bước:** Bản đồ → bật Điểm bán → phóng to mức ≥ 11.
- **Thực tế:** `frontend/src/map/poi.js` dùng mã `ttm`, còn dữ liệu (`poi.loai`) dùng `tttm` → điểm TTTM bị lọc mất và tô xám.
- **Đã sửa:** đổi mã thành `tttm`.
- **Kiểm:** phóng to trung tâm Hà Nội hiện 1.439 điểm trong khung nhìn, có điểm tím TTTM.

### BUG-G3-10 · Chọn tỉnh trước khi bản đồ sẵn sàng bị bỏ qua

- **Bước:** mở thẳng `/tim-kiem`, gõ “ba dinh”, bấm kết quả ngay khi bản đồ còn đang tải.
- **Thực tế:** không bay tới phường, không nạp lớp xã.
- **Đã sửa:** `selectProvince` ghi nhớ mã tỉnh khi bản đồ/ranh giới chưa có (`pendingProvinceRef`) và áp dụng khi sẵn sàng; `clearSelection` xóa mã chờ.
- **Kiểm:** điều hướng mới tới Tìm kiếm, chọn Ba Đình → bản đồ bay tới và viền cam.

---

## Thử tay trên trình duyệt (08/12/2026, có token WeMap, chạy bằng `run.bat`)

- Bản đồ: 34 tỉnh; chọn Hà Nội → zoom, “126 xã/phường”; tô màu mật độ + chú giải; bấm Phương Liệt → popup và bảng thông tin (nguồn, kỳ, biểu đồ).
- Điểm bán: dưới mức 11 hiện gợi ý phóng to; ≥ 11 hiện điểm theo 10 loại.
- Tìm kiếm: “ba dinh” → Ba Đình, Hà Nội; “Tìm địa chỉ” bật ô WeGeocoder góc phải; lọc phường ≥ 30.000 dân → 49 kết quả có thẻ loại.
- Nguồn (`/nguon-du-lieu`): bảng 5 lớp dữ liệu từ `/api/sources`.
- Console: không có lỗi mới sau khi tải lại trang.

## Không phải lỗi code (ghi để nhóm biết)

- Máy có PostgreSQL cài sẵn ở cổng 5432 làm backend kết nối nhầm CSDL. `docker-compose.yml` nhận `DB_PORT`; `run.bat` tự chọn 5433 khi 5432 bị chiếm.
