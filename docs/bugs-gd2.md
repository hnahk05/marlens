# Danh sách lỗi GĐ2 — MarLens

> **Hướng dẫn dùng file này:** Mỗi mục là một GitHub Issue độc lập.
> Trước khi tạo issue, chạy lại bước tái hiện để xác nhận lỗi còn hiện diện trên nhánh `develop` mới nhất.
> Điền ảnh chụp màn hình vào cột *Vị trí ảnh* trước khi mở issue.

---

## BUG-01 · `requirements.txt` thiếu `numpy` ✅ ĐÃ SỬA (commit `2aa6010`)

| Trường | Nội dung |
|---|---|
| **Tiêu đề** | `ModuleNotFoundError: No module named 'numpy'` khi cài fresh và chạy backend |
| **Mức độ** | 🔴 Cao — chặn hoàn toàn chức năng MPI trên môi trường mới |
| **Bước tái hiện** | 1. `python -m venv venv && venv\Scripts\activate` · 2. `pip install -r backend/requirements.txt` · 3. `pytest backend/tests/test_indicators.py` |
| **Kết quả thực tế** | `ImportError: numpy` |
| **Kết quả mong đợi** | Tất cả tests pass |
| **Vị trí ảnh** | *(terminal khi chạy pytest — dòng ImportError)* |
| **Người phụ trách** | TV2 |
| **Trạng thái** | ✅ Sửa xong trong nhánh `docs/qa-gd2` — thêm `numpy` vào `requirements.txt` |

---

## BUG-02 · Thiếu endpoint `/api/nganh` và `/api/mpi` ✅ ĐÃ SỬA (commit `2aa6010`)

| Trường | Nội dung |
|---|---|
| **Tiêu đề** | `api/client.js` gọi `/api/nganh` và `POST /api/mpi` nhưng backend chưa triển khai — 404 |
| **Mức độ** | 🔴 Cao — chặn toàn bộ luồng MPI trên UI (tiêu chí 5 & 6 checklist) |
| **Bước tái hiện** | 1. Khởi động backend · 2. `curl http://localhost:8000/api/nganh` · 3. Quan sát 404 |
| **Kết quả thực tế** | `{"detail":"Not Found"}` |
| **Kết quả mong đợi** | Danh sách 6 ngành kèm trọng số mặc định |
| **Vị trí ảnh** | *(Network tab DevTools — request GET /api/nganh trả 404)* |
| **Người phụ trách** | TV2 + TV4 |
| **Trạng thái** | ✅ Sửa xong — `backend/app/routers/mpi_router.py` với `GET /api/nganh` và `POST /api/mpi` |

---

## BUG-03 · `origin/tv4` chưa được merge vào `origin/develop` qua PR chính thức

| Trường | Nội dung |
|---|---|
| **Tiêu đề** | Nhánh `tv4` còn 5 commits chưa được merge qua Pull Request |
| **Mức độ** | 🟡 Trung — không gây lỗi runtime nhưng lịch sử Git không sạch |
| **Bước tái hiện** | `git branch -r --no-merged origin/develop` → thấy `origin/tv4` |
| **Kết quả thực tế** | TV4 commit được đưa vào develop qua direct push, không có PR |
| **Kết quả mong đợi** | Tất cả nhánh tv1–tv4 được merge vào develop qua Pull Request có review |
| **Vị trí ảnh** | *(GitHub → Branches — tv4 "not merged")* |
| **Người phụ trách** | TV4 + Tech Lead (TV5) |
| **Trạng thái** | ⚠️ Nội dung tv4 đã được tích hợp vào `docs/qa-gd2`; cần tạo PR chính thức `tv4 → develop` |

---

## BUG-04 · Local `develop` đang diverge so với `origin/develop`

| Trường | Nội dung |
|---|---|
| **Tiêu đề** | `Your branch and 'origin/develop' have diverged` — 1 merge commit local không có trên remote |
| **Mức độ** | 🟡 Trung — gây rắc rối khi cộng tác |
| **Bước tái hiện** | `git status` trên nhánh `develop` local |
| **Kết quả thực tế** | `have diverged, and have 2 and 2 different commits` |
| **Kết quả mong đợi** | Local `develop` đồng bộ với `origin/develop` |
| **Vị trí ảnh** | *(terminal — git status output)* |
| **Người phụ trách** | Người dùng (TV5 / Tech Lead) |
| **Trạng thái** | ⚠️ Chưa sửa — cần `git pull --rebase origin develop` hoặc `git push origin develop` sau khi xác nhận lịch sử |

---

## BUG-05 · `data/processed/pois.geojson` = 0 bytes — tiêu chí 2 checklist không thể demo

| Trường | Nội dung |
|---|---|
| **Tiêu đề** | File POI rỗng — lớp điểm bán không hiển thị, tiêu chí 2 "≥ 2 lớp hợp lệ" thất bại |
| **Mức độ** | 🟡 Trung — ảnh hưởng demo GĐ2, tiêu chí 2 checklist |
| **Bước tái hiện** | 1. Mở `http://localhost:5173/ban-do` · 2. Vào LayerPanel · 3. Quan sát không có lớp POI |
| **Kết quả thực tế** | LayerPanel chỉ có "Ranh giới tỉnh" và "Xã/phường", không có lớp điểm bán |
| **Kết quả mong đợi** | Lớp điểm bán (ít nhất một loại POI mô phỏng) hiển thị và bật/tắt được |
| **Vị trí ảnh** | *(LayerPanel — thiếu lớp POI)* |
| **Người phụ trách** | TV1 (dữ liệu POI) + TV3 (tích hợp layer) |
| **Trạng thái** | ❌ Chưa sửa — cần TV1 cung cấp POI thật hoặc dữ liệu mô phỏng |

---

## BUG-06 · Thiếu endpoint `/api/search` ✅ ĐÃ SỬA (commit `2aa6010`)

| Trường | Nội dung |
|---|---|
| **Tiêu đề** | Màn hình Tìm kiếm gọi `/api/search` nhưng backend trả 404 |
| **Mức độ** | 🟡 Trung — tiêu chí 3 checklist không hoạt động |
| **Bước tái hiện** | 1. Khởi động backend + frontend · 2. Vào màn hình Tìm kiếm · 3. Gõ "Hà Nội" |
| **Kết quả thực tế** | Lỗi network, không có kết quả |
| **Kết quả mong đợi** | Danh sách tỉnh/xã/phường phù hợp hiện ra |
| **Vị trí ảnh** | *(Network tab — GET /api/search?q=... trả 404)* |
| **Người phụ trách** | TV2 |
| **Trạng thái** | ✅ Sửa xong — `backend/app/routers/search.py` với `GET /api/search?q=` |

---

## BUG-07 · `httpx` deprecated — cần dùng `httpx2` ✅ ĐÃ SỬA (commit `2aa6010`)

| Trường | Nội dung |
|---|---|
| **Tiêu đề** | `StarletteDeprecationWarning: Using httpx with starlette.testclient is deprecated` |
| **Mức độ** | 🟢 Thấp — chỉ là warning, không gây lỗi runtime |
| **Bước tái hiện** | `pytest backend/tests -q` → xem warnings |
| **Kết quả thực tế** | Warning in mỗi lần chạy pytest |
| **Kết quả mong đợi** | Không có deprecation warning |
| **Vị trí ảnh** | *(terminal — pytest warnings section)* |
| **Người phụ trách** | TV2 |
| **Trạng thái** | ✅ Sửa xong — đổi `httpx` → `httpx2` trong `requirements.txt` |

---

## BUG-08 · `frontend/.env.example` không hướng dẫn lấy WeMap token ✅ ĐÃ SỬA (commit `d0e006f`)

| Trường | Nội dung |
|---|---|
| **Tiêu đề** | `VITE_WEMAP_TOKEN=` để trống không có chú thích — dev mới bị kẹt |
| **Mức độ** | 🟢 Thấp — ảnh hưởng DX (Developer Experience) |
| **Bước tái hiện** | Đọc `frontend/.env.example` lần đầu → không biết lấy token ở đâu |
| **Kết quả thực tế** | Giá trị trống, không có link tài liệu |
| **Kết quả mong đợi** | Có comment với URL đăng ký WeMap |
| **Người phụ trách** | TV3 |
| **Trạng thái** | ✅ Sửa xong — thêm comment với link `developers.wemap.space` |

---

## BUG-09 · `useEffect` trong `MapView.jsx` thiếu `setMap` trong dependency array ✅ ĐÃ SỬA (commit `d0e006f`)

| Trường | Nội dung |
|---|---|
| **Tiêu đề** | `React Hook useEffect has a missing dependency: 'setMap'` — vi phạm rules of hooks |
| **Mức độ** | 🟢 Thấp — React StrictMode và ESLint exhaustive-deps sẽ cảnh báo |
| **Bước tái hiện** | `npm run lint` trong `frontend/` → xem exhaustive-deps warning |
| **Kết quả thực tế** | ESLint warning, behavior đúng nhờ `useState` setter ổn định |
| **Kết quả mong đợi** | Không có ESLint warning, dependency array khai báo đủ |
| **Người phụ trách** | TV3 |
| **Trạng thái** | ✅ Sửa xong — thêm `setMap` vào `[]`, thêm `eslint-disable` comment |

---

## OPT-01 · `mpi.py:_xep_hang` dùng `itertuples` — xem xét tối ưu cho dataset lớn

| Trường | Nội dung |
|---|---|
| **Tiêu đề** | Build `thieu_du_lieu` bằng vòng lặp Python — ổn với 126 xã, có thể chậm ở 10k+ dòng |
| **Mức độ** | 🟢 Thấp (tối ưu, không phải lỗi) |
| **Gợi ý** | Thay bằng `parts.isna().apply(lambda row: list(row.index[row]), axis=1)` |
| **Người phụ trách** | TV4 |

---

## OPT-02 · `geo.py` import `tinh_ton_tai` từ `provinces.py` — coupling giữa 2 router

| Trường | Nội dung |
|---|---|
| **Tiêu đề** | `from app.routers.provinces import tinh_ton_tai` — vi phạm nguyên tắc tách biệt module |
| **Mức độ** | 🟢 Thấp (refactor, không phải lỗi) |
| **Gợi ý** | Di chuyển `tinh_ton_tai()` vào `app/db.py` hoặc `app/utils.py` |
| **Người phụ trách** | TV2 |

---

*Cập nhật: 2026-12-04 · TV5 (QA/Slide)*
