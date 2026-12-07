# Danh sách lỗi GĐ3 — MarLens

Người ghi: TV5 · Ngày thử: 07/12/2026 · Nhánh thử: `tv5` (tách từ `develop` 18389b3) · CSDL: PostGIS 16-3.4 đã nạp bằng `scripts/load_data.py` (34 tỉnh, 126 xã HN, 6.998 POI).

Mỗi mục viết theo mẫu GitHub Issue (tiêu đề, bước tái hiện, kết quả thực tế/mong đợi, người sửa) để chép sang Issues. Chưa tạo Issue trên GitHub. Mức độ: CRITICAL / HIGH / MEDIUM / LOW.

| Mã | Tiêu đề | Mức | Người sửa | Trạng thái |
|---|---|---|---|---|
| BUG-G3-01 | Lọc “Phường trên 30.000 dân” trả cả xã | MEDIUM | TV2 + TV3 | Mở |
| BUG-G3-02 | `main` lệch `develop`: merge develop → main xung đột 8 file, chưa có tag `v0.2` | HIGH | TV5 (cả nhóm duyệt) | Mở, cần quyết định |
| BUG-G3-03 | `VITE_USE_MOCK=true` không chạy: thiếu file giả trong `public/mock/` | MEDIUM | TV3 | Mở |
| BUG-G3-04 | `npm run lint` báo 16 lỗi, 1 cảnh báo | LOW | TV3 | Mở |
| BUG-G3-05 | `ruff check` báo 7 lỗi; `requirements.txt` không ghi `numpy`; cảnh báo `httpx` | LOW | TV2, TV4 | Mở |
| BUG-G3-06 | `load_data.py` lỗi in tiếng Việt trên console cp1252 | LOW | TV1 | Mở |
| BUG-G3-07 | `/api/search` không trả `ma_tinh` cho kết quả cấp xã | LOW | TV2 | Mở |
| BUG-G3-08 | Không có bản đồ thì ô chọn tỉnh ở Tìm kiếm hiện mã “01” | LOW | TV3 | Mở |

---

### BUG-G3-01 · Lọc “Phường trên 30.000 dân” trả cả xã

- **Bước:** Tìm kiếm → Lọc xã/phường → bấm “Phường trên 30.000 dân” → Lọc. Hoặc `GET /api/filter?ma_tinh=01&dan_so_min=30000`.
- **Thực tế:** 119 kết quả, gồm **70 xã** và 49 phường (`SELECT loai, count(*) FROM xa_phuong WHERE ma_tinh='01' AND dan_so>=30000 GROUP BY loai`).
- **Mong đợi:** tiêu chí demo GĐ3 là “phường trên 30.000 dân” → chỉ 49 phường.
- **Nguyên nhân:** `/api/filter` (`backend/app/routers/search.py`, `SQL_FILTER`) không có tham số `loai`; nút ở `frontend/src/pages/TimKiem/TimKiem.jsx` chỉ đặt `dan_so_min = 30000`.
- **Đề xuất:** thêm tham số tùy chọn `loai` (`Phường` | `Xã`) vào `/api/filter`, cập nhật `docs/api.md`, `api.filter()` và nút lọc; thêm test.
- **Ảnh:** `docs/screenshots/gd3/03-tim-kiem-ba-dinh-loc-30000.jpg`.

### BUG-G3-02 · `main` lệch `develop`

- **Bước:** `git merge-tree --write-tree --name-only origin/main develop`.
- **Thực tế:** PR #4 (`docs/qa-gd2`) được merge thẳng vào `main` ngày 04/12, không vào `develop`. Merge `develop → main` cuối GĐ3 xung đột 8 file: `analysis/do_nhay.md`, `analysis/do_nhay.py`, `backend/app/main.py`, `backend/app/mpi/indicators.py`, `backend/app/mpi/mpi.py`, `backend/app/routers/search.py`, `backend/tests/test_do_nhay.py`, `backend/tests/test_mpi_theo_nganh.py`. `main` còn 2 file cũ không dùng ở `develop`: `backend/app/mpi/nganh.py`, `backend/app/routers/mpi_router.py`. Repo chưa có tag nào (`v0.2` của GĐ2 chưa gắn).
- **Mong đợi:** `develop` chứa mọi thứ của `main`; merge cuối giai đoạn không xung đột.
- **Đề xuất:** khi merge `develop → main`, chọn bản của `develop` cho 8 file xung đột (code `develop` mới hơn, đã qua 122 test) và xóa `nganh.py`, `mpi_router.py`. Nhánh `tv5` đã mang 4 tài liệu GĐ2 (`docs/*-gd2.md`) từ `main` sang để không mất. Gắn `v0.3` trên commit merge; cân nhắc gắn `v0.2` lên `6254ef7`.

### BUG-G3-03 · Chế độ dữ liệu giả không chạy

- **Bước:** đặt `VITE_USE_MOCK=true` trong `frontend/.env`, `npm run dev`.
- **Thực tế:** `client.js` đọc `public/mock/provinces.geojson`, `wards_hanoi.geojson`, `pois.geojson` nhưng thư mục chỉ có `geo_wards_01.json`, `statistics_01.json` (chưa từng commit `provinces.geojson`). Bản đồ báo “Không tải được ranh giới tỉnh”.
- **Mong đợi:** GĐ1 yêu cầu chép `provinces.geojson` vào `public/mock/`.
- **Đề xuất:** chép 3 file từ `data/processed/` vào `frontend/public/mock/` (tổng ~6,7 MB), hoặc ghi rõ trong README là chế độ giả cần tự chép.

### BUG-G3-04 · Lint frontend

- **Thực tế:** `npm run lint` → 16 lỗi, 1 cảnh báo: `react-hooks/refs` (6, `MapDataContext.jsx`), `react-hooks/set-state-in-effect` (5), `react-refresh/only-export-components` (4), `react-hooks/exhaustive-deps` (1, `MapView.jsx`), `no-unused-vars` (1, `TimKiem.jsx:77`). `npm run build` vẫn đạt; bundle 3,1 MB (cảnh báo > 500 kB).
- **Đề xuất:** sửa dần hoặc tắt có chủ đích các quy tắc React Compiler trong `eslint.config.js`; tách chunk `wemap-gl-js` bằng `import()` nếu cần.

### BUG-G3-05 · Chất lượng backend

- **Thực tế:** `ruff check backend` → 7 lỗi (I001 thứ tự import ở `mpi.py`, `indicators.py`, 2 test; FURB157 `Decimal("…")` ở test), đều `--fix` được. `indicators.py` `import numpy` nhưng `requirements.txt` không ghi `numpy` (đang có nhờ `pandas`). pytest cảnh báo `Using httpx with starlette.testclient is deprecated`.
- **Đề xuất:** `ruff check --fix`, thêm `numpy` vào `requirements.txt`. Bản sửa GĐ2 (BUG-01, BUG-07 trong `docs/bugs-gd2.md`) chỉ nằm trên `main`, chưa về `develop`.

### BUG-G3-06 · `load_data.py` lỗi in tiếng Việt

- **Bước:** PowerShell mặc định, `python scripts/load_data.py`.
- **Thực tế:** dữ liệu đã `commit` nhưng dòng `print("Đã nạp xong…")` ném `UnicodeEncodeError: 'charmap' codec can't encode character 'Đ'`, script thoát mã 1.
- **Đề xuất:** `sys.stdout.reconfigure(encoding="utf-8")` đầu `main()`, hoặc hướng dẫn `$env:PYTHONIOENCODING="utf-8"`.

### BUG-G3-07 · `/api/search` thiếu `ma_tinh`

- **Thực tế:** kết quả cấp xã có `ten_tinh` nhưng không có `ma_tinh`; `MapDataContext.focusArea` phải mặc định tỉnh thí điểm `01` để nạp lớp xã.
- **Ảnh hưởng:** chưa có vì chỉ Hà Nội có dữ liệu cấp xã; sẽ sai khi thêm tỉnh khác.
- **Đề xuất:** trả thêm `ma_tinh` (đã có sẵn trong truy vấn qua `JOIN tinh`), cập nhật `docs/api.md`.

### BUG-G3-08 · Ô chọn tỉnh phụ thuộc bản đồ

- **Thực tế:** `provinceOptions` lấy từ `/api/geo/provinces`, chỉ tải sau khi bản đồ WeMap sẵn sàng. Khi chưa có token hoặc WeMap lỗi, ô chọn tỉnh ở Tìm kiếm hiện “01” thay vì “Hà Nội”; lọc vẫn chạy.
- **Đề xuất:** lấy danh sách tỉnh từ `/api/provinces` độc lập với bản đồ.

---

## Không phải lỗi code (ghi để nhóm biết)

- Máy có PostgreSQL cài sẵn ở cổng 5432 làm backend kết nối nhầm CSDL (`role "marlens" does not exist`). Khi thử đã ánh xạ thêm cổng 5433 cho container và đặt `DATABASE_URL=...:5433/...`.
- Máy thử không có token WeMap nên chưa quan sát được bản đồ, tô màu, lớp điểm bán trên giao diện. Cần chạy lại trên máy có token trước khi đánh dấu tiêu chí 1–3 trong `docs/checklist.md`.
