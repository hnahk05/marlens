# Biên bản kiểm thử GĐ5 — MarLens (hồi quy trước đóng băng code)

**Người thử:** TV5 (QA/Slide) · **Ngày:** 14/12/2026 · **Nền mã:** `develop` @ `a120b98` (đã gộp PR #13 TV2, #14 TV1, #15 TV4, #16 TV3) + 2 nhánh sửa lỗi của TV5 (mục 4)
**Bộ dữ liệu:** `backend/sql/seed.sql` (34 tỉnh · 126 xã/phường Hà Nội · 6.998 POI OSM 12/2026) — không đổi từ GĐ4
**Môi trường:** Windows 11, Python 3.11.9, Node 24, Docker Desktop (PostGIS 16-3.4, cổng 5433), token WeMap thật · **Trình duyệt:** Chromium (khung trình duyệt của Claude desktop), 1280×800 và 375×812 · **Bản chạy:** `npm run build` + `npm run preview` (cổng 4173)

## 1. Kiểm tra bàn giao TV1–TV4

Các thành viên làm việc trên nhánh `tv1`–`tv4` rồi mở PR từ nhánh `fix/data-doi-chieu`, `fix/be-ghim-phien-ban`, `fix/fe-gd5` và nhánh của TV4 (PR #15) vào `develop`. Không còn commit nào của các nhánh này nằm ngoài `develop`.

| TV | Việc được giao | Bàn giao thực tế | Kiểm tra của TV5 | Kết luận |
|---|---|---|---|---|
| **TV1** Data/GIS | Phần Dữ liệu trong báo cáo: nguồn, tiền xử lý, mô hình dữ liệu địa lý, hạn chế | `data/bao-cao-du-lieu-gd5.md` (3 mục đủ 4 ý) | Nội dung khớp CSDL (34/126/6.998, chỉ mục GIST, 2 VIEW) | Đạt |
| | Chọn ngẫu nhiên 10 khu vực, đối chiếu app với nguồn | `data/data_quality.md` mục 5: 10/10 khớp | Số trong bảng đúng. **Nhưng** 7/10 là địa bàn của kịch bản demo, không ngẫu nhiên; nguồn đối chiếu là CSV đã nhập. TV5 bổ sung: so **toàn bộ 160/160** khu vực qua API với CSV (dân số, diện tích, mật độ, tên văn bản nguồn) → 0 sai lệch; rút 10 khu vực ngẫu nhiên thật (seed 20261214) → 10/10 khớp | **Đạt** (đã bổ sung) |
| | Dataset final | Không đổi từ GĐ4 (`git diff` `data/processed`, `backend/sql` trống) | Dựng CSDL mới từ `seed.sql`: 34/126/6.998/5, 147/147 test | Đạt |
| **TV2** Backend | Sửa lỗi backend trong Issues | Không có Issue backend mở được ghi nhận; ghim phiên bản `requirements.txt` | Phát hiện **BUG-G5-01 (nghiêm trọng)** và BUG-G5-02 do chính thay đổi ghim phiên bản: không cài được trên Python 3.11 → TV5 sửa | Đạt sau khi sửa |
| | Thử cài trên máy một bạn khác theo README | `backend/kiem-thu-may-sach.md` là **checklist trống**; báo cáo ghi đã giả lập máy mới trên chính máy TV2 (12/12) | Chưa có biên bản cài trên máy khác. TV5 giả lập lại (môi trường Python mới + CSDL mới) và tìm ra BUG-G5-01/02 | **Chưa xong** — TV2 cần chạy checklist trên máy khác trước 21:00 |
| | Phần Backend, CSDL, API trong báo cáo | `backend/bao-cao-backend.md` (9 mục, số đo thật) | Đã ghép vào báo cáo mục 3.4 | Đạt |
| **TV3** Frontend | Sửa lỗi giao diện; kiểm tra Chrome, Edge, điện thoại | **Không có commit sửa mã** ở GĐ5; 4 tồn tại GĐ4 còn nguyên | TV5 tìm thêm BUG-G5-04 (WeGeocoder hỏng, lỗi đỏ Console), BUG-G5-05 (đổi bố cục điện thoại), và sửa 1 tồn tại (nhãn biểu đồ) | **Chưa đạt** → TV5 sửa |
| | `npm run build`, `npm run preview` | Báo cáo ghi lỗi CORS ở cổng 4173, “[Điền cách đã khắc phục]” | BUG-G5-03, TV5 sửa; build + preview chạy đủ kịch bản | Đạt sau khi sửa |
| | Phần Giao diện, bản đồ; ảnh chụp final | `frontend/bao-cao-giao-dien.md`: mục 6 (kiểm thử) và mục 8 (ảnh) còn để “[Điền]”; commit tác giả `unknown` | TV5 điền kết quả kiểm thử vào báo cáo tổng, chụp ảnh tạm ở `docs/screenshots/gd5/` | **Một phần** — TV3 cần ảnh final và đặt `git config user.name` |
| **TV4** Decision | Kết quả MPI thật + bảng độ nhạy | `analysis/danh_gia_mpi_gd5.md` | Gọi lại `POST /api/mpi` 6 ngành + 3 bộ trọng số: **mọi số khớp** (hạng 1, điểm, top 5, trùng top 10, Ngọc Hà thay Giảng Võ) | **Đạt** |
| | Câu hỏi phản biện | `docs/phan-bien-mpi.md` (12 câu, đủ các ý: chỉ tiêu, 6 ngành, min–max, OSM, không dự báo doanh thu) | Số dẫn chứng khớp app | Đạt |

## 2. Kiểm thử tự động, cài đặt và build

| Hạng mục | Kết quả |
|---|---|
| `pytest` trên CSDL đang dùng (venv cũ) | 147 đạt |
| `pytest` trên CSDL dựng mới từ `seed.sql` (container tạm `marlens-gd5-seedtest`, cổng 5544, đã `docker rm -f -v` sau khi thử) | 147 đạt; 34/126/6.998/5; log không có `ERROR` |
| Cài `requirements.txt` vào venv mới, Python 3.11.9, pip 24.0 | **Lỗi** `UnicodeDecodeError` (BUG-G5-02) |
| Như trên, pip 26.3 (như `run.bat` nâng cấp) | **Lỗi** `No matching distribution found for numpy==2.5.5` (BUG-G5-01) |
| Như trên sau khi sửa, pip 24.0 | Đạt (numpy 2.4.6, fastapi 0.165.0, pandas 3.1.1); 147/147 test, `ruff` sạch |
| `npm run lint` | Sạch |
| `npm run build` | Đạt; cảnh báo bundle 3,4 MB (`wemap-gl-js`) |
| `npm run preview` → API | Lỗi CORS trước khi sửa (BUG-G5-03); đạt sau khi sửa |

## 3. Kiểm thử hồi quy giao diện trên bản build (6 tiêu chí `docs/checklist.md`)

| Đạt | Tiêu chí | Quan sát | Ảnh |
|---|---|---|---|
| ☑ | 1. Bản đồ và địa phương | Chọn Hà Nội → “126 xã/phường”, bảng thông tin 8.807.523 người, 3.359,8 km², 2.621,4 người/km²; bấm Cửa Nam → popup mã 00082, 52.751, 31.399,4 (khớp CSV) | `gd5/01` |
| ☑ | 2. Ít nhất hai lớp | Ranh giới tỉnh, xã/phường, Điểm bán OSM (10 loại, chú thích “phóng to từ mức 11”) bật/tắt độc lập | `gd5/01` |
| ☑ | 3. Tên và địa chỉ | “ba dinh” → Ba Đình, Hà Nội. WeGeocoder: **hỏng trước khi sửa** (BUG-G5-04); sau sửa “Bach Khoa Ha Noi” → 6 gợi ý, chọn Chợ Bách Khoa → bay tới 21,0018° B, 105,8453° Đ | `gd5/03` |
| ☑ | 4. Nguồn và kỳ | Màn hình Nguồn: 5 lớp, nguồn + kỳ khớp popup (NQ 202/2025/QH15, 2025; OSM 12/2026) | — |
| ☑ | 5. Trọng số và MPI | Mặc định: Bạch Mai 80,33 · Hoàn Kiếm 78,44 · Tương Mai 77,61; “Đối thủ” tối đa → 13,51/13,51/8,11/10,81/54,05% = 100%, Bạch Mai 89,37 (giống GĐ4) | `gd5/04` |
| ☑ | 6. Kịch bản shop mỹ phẩm | `/so-sanh?ma=00292,00070,00322` sau khi Tính Mỹ phẩm: MPI 80,3/78,4/77,6; WeRouting 0,6 km·1 phút (Bưu cục Bách Khoa) / 0,9 km·2 phút / 1 km·2 phút | `gd5/05` |

**Số tiêu chí đạt: 6/6** (tiêu chí 3 chỉ đạt sau khi sửa BUG-G5-04).

Điện thoại (375×812): bố cục thanh tab dưới, bản đồ phía trên, bảng điều khiển cuộn được (`gd5/02`). Đổi từ cỡ máy tính sang điện thoại khi đang mở trang: lỗi BUG-G5-05, đã sửa.
Console sau khi sửa: không còn lỗi đỏ trong 6 tiêu chí.

## 4. Lỗi GĐ5

| Mã | Mức | Mô tả | Nhánh / commit | Trạng thái |
|---|---|---|---|---|
| BUG-G5-01 | Nghiêm trọng | `numpy==2.5.5` cần Python ≥ 3.12; máy Python 3.11 (gồm máy demo) không cài được backend, `run.bat` dừng ở pip | `fix/be-gd5-cai-dat` `502cb8a` | Đã sửa |
| BUG-G5-02 | Cao | Chú thích tiếng Việt trong `requirements.txt` → pip 24 Windows `UnicodeDecodeError` (cp1252) | như trên | Đã sửa |
| BUG-G5-03 | Cao | `npm run preview` (4173) bị CORS chặn | như trên (`backend/app/main.py`, `run.bat`) | Đã sửa |
| BUG-G5-04 | Cao | WeGeocoder không trả kết quả, Console `Cannot read properties of undefined (reading 'search')`; SDK 0.0.4 bắt buộc `provider` (v2/geocode-2 trả 404/400 với token nhóm, v1 trả 200) | `fix/fe-gd5-hoi-quy` `2db378c` | Đã sửa |
| BUG-G5-05 | Trung bình | Đổi bố cục máy tính → điện thoại, canvas bản đồ giữ kích thước cũ | `fix/fe-gd5-hoi-quy` `a0e982f` | Đã sửa |
| (GĐ4) | Thấp | Biểu đồ So sánh ẩn nhãn khu vực giữa | `fix/fe-gd5-hoi-quy` `e522bd1` | Đã sửa |

Cả hai nhánh đã gộp `--no-ff` vào `develop` (`095ffd6`, `c8247d6`).

## 5. Tồn tại (thấp, không ảnh hưởng kịch bản demo; để sau v1.0)

- Chưa chọn khu vực từ bảng xếp hạng sang So sánh (dùng URL `/so-sanh?ma=00292,00070,00322` khi demo).
- Chưa có Error Boundary.
- So sánh với 1 khu vực: `/api/compare` trả 422 (đúng hợp đồng) rồi giao diện tự ghép.
- Trên điện thoại, nút điều khiển bản đồ đè mép bảng điều khiển.
- Thẻ chi tiết WeGeocoder hiện ảnh minh họa mặc định của SDK (không phải ảnh địa điểm).

## 6. Việc còn lại trước 21:00 14/12

| Ai | Việc |
|---|---|
| TV2 | Chạy `backend/kiem-thu-may-sach.md` trên máy một thành viên khác (từ `develop` mới nhất), điền mục 5 và kết luận |
| TV3 | Ảnh màn hình final cho báo cáo; xác nhận Edge/Chrome cài trên máy; `git config user.name` |
| Cả nhóm | Demo thử theo `docs/demo-script-gd5.md`, bấm giờ |
| TV5 | Quay video dự phòng; merge `develop` → `main`, tag `v1.0` (mục 4 `demo-script-gd5.md`) |
