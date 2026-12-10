# Biên bản kiểm thử GĐ4 — MarLens

**Người thử:** TV5 (QA/Slide) · **Ngày thử:** 10/12/2026, 22:30–23:50 · **Nền mã:** `develop` @ `d8cfbec` (đã gộp PR #10 TV4, #11 TV2, commit TV3 `3f0e475`, PR #12 TV1) + 5 sửa lỗi của TV5 (mục 4, chưa commit)
**Bộ dữ liệu:** `backend/sql/seed.sql` (34 tỉnh · 126 xã/phường Hà Nội · 6.998 POI OSM 12/2026) · **Trình duyệt:** Chromium (khung trình duyệt của Claude desktop), 1440×900 · **Máy:** Windows 11, Docker Desktop, PostGIS ở cổng 5433, token WeMap thật

> Kiểm thử bắt đầu sau mốc 21:00 T5 10/12. Theo quy định chỉ sửa lỗi, nên TV5 **không thêm tính năng**; những thiếu sót cần thêm tính năng được ghi ở mục 5 để chuyển GĐ5.

## 1. Kiểm tra bàn giao TV1–TV4

Các thành viên làm trên nhánh `tv1`–`tv4` (không theo tên nhánh phân công) và đã gộp hết vào `develop`; không còn commit nào của 4 nhánh này nằm ngoài `develop`.

| TV | Hạng mục được giao | Kết quả kiểm tra | Kết luận |
|---|---|---|---|
| **TV1** Data/GIS | Kiểm tra từng lớp (số lượng, vị trí, tên) | `scripts/check_gd4.py`: 6.998/6.998 POI nằm trong 126 xã/phường, 0 điểm ngoài ranh giới | Đạt |
| | Cùng TV2 tạo `seed.sql` | Có (5,2 MB, sinh bằng `backend/tools/tao_seed.py`); TV1 sửa ghi chú nguồn POI trong seed và `load_data.py` cho khớp | Đạt |
| | Tính sẵn bưu cục gần nhất từng xã/phường | `data/processed/nearest_post_office.csv` 126/126 dòng (min 0,106 km, trung vị 3,251 km, max 13,716 km). Đối chiếu với `/api/compare`: 124/126 xã lệch ≤ 0,05 km, 2 xã lệch nhiều hơn do cách lấy tâm khác nhau | Đạt |
| | Ngành nào ít điểm đối thủ thì ghi rõ | `data/data_quality.md` mục 4: bảng độ phủ 6 ngành; `my_pham` (21/126 xã) và `nha_cua` (28/126 xã) được ghi là **ít điểm**; dòng POI trong bảng `nguon_du_lieu` đã ghi chú | Đạt |
| | Hoàn thiện `sources.md` (nguồn, kỳ, độ tin cậy) | `data/sources.md` mục 4: bảng 6 lớp có nguồn, kỳ, độ tin cậy | Đạt |
| | **Xong khi:** xóa CSDL, chạy lại `seed.sql`, app hiển thị đủ | Dựng container PostGIS tạm, volume trống, chỉ mount `backend/sql`: tự nạp 34 / 126 / 6.998 / 5 dòng và 2 VIEW, không có `ERROR`; **147/147 test đạt** trên CSDL này. Đã xóa container tạm, CSDL thật giữ nguyên | **Đạt** |
| **TV2** Backend | `POST /api/mpi` kiểm tra trọng số (≥ 0, tổng > 0, sai trả 422) | Trọng số âm → 422; tổng 0 → 422; ngành lạ → 422 | Đạt |
| | `GET /api/compare` | 2–3 mã; 1 mã, 4 mã, trùng mã, khác cấp, ngành lạ → 422; mã không có → 404. Có `tam`, `buu_cuc_gan_nhat`, MPI/hạng khớp `/api/mpi` (Bạch Mai 80,33 hạng 1) | Đạt |
| | Đo thời gian API (< 1 s), thêm index | Số đo ở mục 3.2, chậm nhất `/api/geo/wards` 228 ms; 2 index mới trong `views.sql` | Đạt |
| | Hướng dẫn cài backend từ đầu | `backend/README.md` (9 mục, có bảng lỗi thường gặp) | Đạt |
| | **Xong khi:** mọi endpoint trong `docs/api.md` chạy đúng ví dụ | `pytest` 147/147 (gồm 23 test GĐ4) | **Đạt** |
| **TV3** Frontend | `showMpiLayer`, `flyToArea` trong `map/layers.js` | `flyToArea` có trong `layers.js`; `showMpiLayer` do TV4 viết ở `pages/PhanTich/mpiLayer.js` (dựa trên `showChoropleth` của `layers.js`). Lệch vị trí so với phân công nhưng chạy đúng | Đạt (ghi chú) |
| | Màn hình So sánh: 2–3 khu vực, bảng, biểu đồ cột | Có bảng và biểu đồ cột theo từng chỉ tiêu; chọn khu vực **chỉ qua ô tìm kiếm**, chưa chọn được từ bảng xếp hạng MPI (mục 5) | Đạt một phần |
| | WeRouting tới bưu cục gần nhất (car) | Bản gộp vào `develop` gọi **OSRM công cộng**, không phải WeRouting (BUG-G4-02), và báo lỗi ở 29/126 xã (BUG-G4-01). Đã sửa | Đạt sau khi sửa |
| | WeStyleSelector, thêm lại lớp sau `style.load` | Đổi kiểu bản đồ ở màn hình Phân tích và So sánh: lớp MPI, ranh giới, tuyến đường đều còn | Đạt |
| | **Xong khi:** đổi kiểu bản đồ không mất lớp; tuyến đường hiện đúng | Lớp: đạt. Tuyến đường: đạt sau khi sửa BUG-G4-01/02 | **Đạt sau khi sửa** |
| **TV4** Decision | Màn hình Phân tích: chọn ngành, 5 thanh trượt, tỷ lệ sau chuẩn hóa, nút Tính | Có; đổi ngành thì nạp trọng số mặc định; tổng tỷ lệ = 100% | Đạt |
| | Bảng xếp hạng: hạng, tên, MPI, đóng góp, Thiếu dữ liệu; bấm dòng thì bay tới; tô bản đồ | Có; đóng góp từng chỉ tiêu ở dòng mở rộng | Đạt |
| | `analysis/kich_ban.md` Mỹ phẩm và Ăn uống | Có; số liệu top 5 khớp API khi chạy lại hôm nay | Đạt |
| | Mục Hỗ trợ quyết định trong báo cáo | `docs/bao-cao-gd3.md` mục 7.1 (đã đưa vào `docs/bao-cao-gd4.md`) | Đạt |
| | **Xong khi:** đổi trọng số thì bảng và bản đồ cập nhật cùng lúc | Kéo thanh trượt thì bảng và lớp MPI cùng được xóa; bấm Tính thì cả hai cùng hiện kết quả mới | **Đạt** |

**Ghi chú quy trình:** commit `3f0e475` của TV3 có tác giả `unknown` (chưa đặt `git config user.name`); TV3 cần đặt lại trước GĐ5 để thống kê đóng góp đúng.

## 2. Đối chiếu 6 tiêu chí nghiệm thu (`docs/checklist.md`)

| Đạt | Tiêu chí | Thao tác và kết quả quan sát | Minh chứng |
|---|---|---|---|
| ☑ | 1. Bản đồ và địa phương | Bản đồ WeMap hiện 34 tỉnh; ranh giới 126 xã/phường Hà Nội; bấm tỉnh thì có popup mã, dân số, mật độ | Ảnh 04, 06 |
| ☑ | 2. Ít nhất hai lớp hợp lệ | Ranh giới tỉnh/xã, lớp MPI, tuyến đường hiện độc lập; còn nguyên khi đổi kiểu bản đồ | Ảnh 03 |
| ☑ | 3. Tìm theo tên và địa chỉ | Gõ “bach mai”, “hoan kiem”, “tuong mai” (không dấu) đều ra đúng phường trong ô chọn của So sánh; `/api/search?q=ba dinh` → Ba Đình. Tìm địa chỉ WeGeocoder đã đạt ở GĐ3, không đổi mã | Ảnh 04 |
| ☑ | 4. Nguồn và kỳ số liệu | `/api/sources` trả 5 lớp có nguồn, kỳ; dòng POI ghi rõ ngành ít điểm | `data/sources.md` |
| ☑ | 5. Trọng số và thứ hạng MPI | Mỹ phẩm mặc định 25/25/15/20/15%; kéo “Đối thủ” lên 100 → 13,51/13,51/8,11/10,81/54,05% (tổng 100%), Tính → bảng và màu bản đồ đổi cùng lúc (Bạch Mai 89,37) | Ảnh 02 |
| ☑ | 6. Kịch bản shop mỹ phẩm | Chọn Mỹ phẩm → Bạch Mai hạng 1 (80,33) → bấm dòng bay tới → So sánh với Hoàn Kiếm, Tương Mai (MPI 80,3 / 78,4 / 77,6) → WeRouting tới bưu cục: 0,6 km · 1 phút / 0,9 km · 2 phút / 1 km · 2 phút. Lý do chọn: Bạch Mai có MPI cao nhất, mật độ 43.922 người/km², bưu cục Bách Khoa chỉ cách 0,6 km đường ô tô | Ảnh 01, 04 |

**Số tiêu chí đạt: 6/6** (tiêu chí 6 chỉ đạt sau khi sửa BUG-G4-01..03 và BUG-G4-05).

## 3. Kịch bản demo cuối GĐ4 và kiểm thử tự động

### 3.1 Kịch bản demo (chạy tay trên trình duyệt)

| Bước | Kết quả | |
|---|---|---|
| Chọn ngành Mỹ phẩm, trọng số mặc định 25/25/15/20/15%, bấm Tính | 126/126 xã có điểm; top 5: Bạch Mai 80,33 · Hoàn Kiếm 78,44 · Tương Mai 77,61 · Hà Đông 77,45 · Văn Miếu – Quốc Tử Giám 76,46 | Đạt |
| Chỉnh trọng số → bảng và bản đồ tô màu MPI | Cập nhật cùng lúc, có chú giải 5 bậc + “Chưa đủ dữ liệu” | Đạt |
| Bấm phường hạng 1 để bay tới | Bản đồ bay tới Bạch Mai, zoom 14 | Đạt |
| So sánh với 2 phường khác | Bảng MPI, dân số, mật độ, diện tích, điểm bán, đối thủ, khoảng cách; biểu đồ cột | Đạt sau sửa BUG-G4-03 |
| Xem thời gian tới bưu cục gần nhất | Khối “Thời gian tới bưu cục gần nhất” ngay dưới ô chọn; tuyến WeRouting vẽ trên bản đồ | Đạt sau sửa BUG-G4-01/02/05 |
| Đổi sang Ăn uống | Trọng số 20/30/25/0/25%; Bạch Mai 75,96 · Tương Mai 73,04 · Văn Miếu 69,38 · Hà Đông 68,38 · Hoàn Kiếm 66,05 (Hoàn Kiếm từ hạng 2 xuống 5) | Đạt |

### 3.2 Kiểm thử tự động và hiệu năng

| Hạng mục | Kết quả |
|---|---|
| `pytest` trên CSDL dựng lại từ `seed.sql` | 147 đạt / 0 lỗi |
| `pytest` trên CSDL đang dùng | 146 đạt, 1 lỗi `test_views_co_index` vì CSDL cũ chưa có 2 index mới → chạy lại `views.sql` (việc `run.bat` tự làm) → 147 đạt |
| `ruff check` backend | Sạch |
| `npx eslint .` frontend | 0 lỗi (trước và sau khi sửa) |
| `node --test mpiModel.test.js` | 3/3 đạt |
| `npm run build` | Đạt; cảnh báo bundle 3,4 MB > 500 kB (do `wemap-gl-js`, đã biết từ GĐ3) |

Thời gian phản hồi (lần gọi thứ hai, máy thử, backend `uvicorn` không `--reload`):

| Endpoint | Thời gian | Dung lượng |
|---|---:|---:|
| `GET /api/health` | 6 ms | — |
| `GET /api/geo/provinces` | 143 ms | 206 kB |
| `GET /api/geo/wards?ma_tinh=01` | 228 ms | 451 kB |
| `GET /api/nganh` | 21 ms | 1 kB |
| `GET /api/search?q=ba dinh` | 57 ms | — |
| `GET /api/sources` | 62 ms | 1 kB |
| `GET /api/pois?bbox=…` (trung tâm HN) | 67 ms | 623 kB |
| `POST /api/mpi` (my_pham) | 151 ms | 472 kB |
| `GET /api/compare?ma=00292,00070,00322&nganh=my_pham` | 170 ms | 5 kB |

Mọi endpoint dưới 1 giây, khớp số đo của TV2 trong `docs/api.md`.

## 4. Lỗi phát hiện và đã sửa

| Mã | Mức | Mô tả | Trạng thái |
|---|---|---|---|
| BUG-G4-01 | Cao | So sánh báo “Không có bưu cục trong bán kính ~6 km” ở **29/126 xã** | Đã sửa |
| BUG-G4-02 | Cao | Tuyến đường dùng OSRM công cộng, không phải WeRouting | Đã sửa |
| BUG-G4-03 | Trung bình | So sánh không gửi ngành nên cột MPI, Đối thủ không bao giờ hiện | Đã sửa |
| BUG-G4-04 | Trung bình | `fitBounds` ném lỗi NaN khi khung bản đồ chưa có kích thước, làm trắng cả ứng dụng | Đã sửa (gia cố 11/12) |
| BUG-G4-05 | Cao | Thời gian tới bưu cục nằm ở cột cuối bảng So sánh, khung 360 px che mất, người dùng không thấy | Đã sửa 11/12 |

### BUG-G4-01 · Tuyến đường lỗi ở xã xa bưu cục

- **Tái hiện:** mở `/so-sanh?ma=00385,00430,10114` (Trung Giã, Đa Phúc, Thanh Oai).
- **Thực tế:** cột “Đường tới bưu cục gần nhất” của cả 3 xã báo “Không có bưu cục trong bán kính ~6 km” (ảnh 05), dù cột “Cách bưu cục” vẫn ghi 13,7 / 13,5 / 10,9 km.
- **Nguyên nhân:** `routing.js` tự tìm bưu cục qua `/api/pois` trong khung ±0,06° quanh tâm khung bao xã. Theo `nearest_post_office.csv` của TV1, 29 xã có bưu cục gần nhất xa hơn 6 km. Mã cũng bỏ qua `tam` và `buu_cuc_gan_nhat` mà `/api/compare` của TV2 đã trả sẵn cho việc này.
- **Sửa:** `SoSanh.jsx` dùng `tam` và `buu_cuc_gan_nhat` từ `/api/compare` (không giới hạn bán kính, cùng cách tính với chỉ tiêu MPI); chỉ khi API không trả bưu cục mới tìm quanh tâm như cũ.
- **Thử lại:** 3 xã trên có tuyến 16,1 km · 18 phút / 17,4 km · 18 phút / 15,1 km · 16 phút (ảnh 06).

### BUG-G4-02 · Không dùng WeRouting

- **Thực tế:** `routing.js` gọi `router.project-osrm.org` (máy chủ demo OSRM), trái yêu cầu “WeRouting … profile car”.
- **Sửa:** gọi WeRouting `https://apis.wemap.asia/v2/route-api/route?profile=car&points_encoded=false` bằng token WeMap của dự án (cùng dịch vụ mà `wemapgl.WeRouting` trong SDK dùng). Không gọi được thì vẫn ước lượng bằng đường chim bay × 1,3 ở 25 km/h và ghi “(ước lượng, không gọi được WeRouting)”. Đổi khóa cache `localStorage` sang `route:v2:` để không dùng lại kết quả OSRM cũ.
- **Ghi chú:** endpoint WeRouting v1 (`/route-api/route`) đang trả 502 tại thời điểm thử; v2 trả 200 với token của nhóm và cho phép CORS.

### BUG-G4-03 · So sánh thiếu MPI

- **Thực tế:** `SoSanh.jsx` gọi `api.compare(codes)` không có `nganh`, nên `/api/compare` trả `mpi = null` và không có số đối thủ. Cột MPI đã khai báo nhưng luôn bị ẩn; bước “so sánh với 2 phường khác” của kịch bản demo không thấy MPI.
- **Sửa:** `api.compare(codes, nganh)`. Ngành lấy từ `?nganh=` trên URL, không có thì lấy ngành vừa bấm Tính ở màn hình Phân tích (`sessionStorage`). Tiêu đề hiện thẻ “MPI theo ngành: …”.
- **Thử lại:** Bạch Mai / Hoàn Kiếm / Tương Mai: Mỹ phẩm 80,3 / 78,4 / 77,6; sau khi tính Ăn uống: 76 / 66,1 / 73 — khớp `POST /api/mpi`.

### BUG-G4-04 · Trắng trang khi `fitBounds` gặp khung bản đồ rỗng

- **Tái hiện:** bấm Tính ở Phân tích ngay lúc khung bản đồ đang ẩn hoặc đang đổi kích thước.
- **Thực tế:** `Uncaught Error: Invalid LngLat object: (NaN, NaN)` từ `fitToBbox` → React gỡ toàn bộ cây giao diện, trang trắng.
- **Sửa:** `fitToBbox` (`map/layers.js`) bỏ qua khi khung bao không hợp lệ hoặc khung bản đồ có chiều rộng/cao bằng 0. Mọi lời gọi `flyToArea`/`fitToBbox` đều được bảo vệ.
- **Gia cố 11/12:** Console vẫn ghi lại một lỗi NaN ở So sánh sau bản sửa đầu: khung đã có kích thước nhưng bản đồ chưa đo lại. `fitToBbox` giờ bắt lỗi, gọi `map.resize()` rồi thử lại một lần; vẫn lỗi thì chỉ ghi cảnh báo. Thử lại: ẩn khung bản đồ, phát sự kiện `resize`, hiện lại rồi bấm dòng Hoàn Kiếm → không còn lỗi, trang không trắng.

### BUG-G4-05 · Không thấy thời gian tới bưu cục (người dùng phát hiện khi xem lại, 11/12)

- **Thực tế:** bảng So sánh có 9 cột trong khung 360 px; cột “Đường tới bưu cục gần nhất” là cột cuối, phải kéo thanh cuộn ngang mới thấy. Khi demo, bước “xem thời gian tới bưu cục gần nhất” coi như không có.
- **Sửa:** bỏ cột cuối, thêm khối **“Thời gian tới bưu cục gần nhất”** ngay dưới ô chọn khu vực, mỗi khu vực một dòng cùng màu với tuyến trên bản đồ: “**1 phút** · 0,6 km bằng ô tô tới Bưu cục Bách Khoa · WeRouting”.
- **Thử lại:** Bạch Mai / Hoàn Kiếm / Tương Mai: 1 / 2 / 2 phút; Trung Giã / Đa Phúc / Thanh Oai: 18 / 18 / 16 phút, đều hiện ngay không cần cuộn (ảnh 04).

**File đã sửa:** `frontend/src/pages/SoSanh/routing.js`, `frontend/src/pages/SoSanh/SoSanh.jsx`, `frontend/src/api/client.js`, `frontend/src/map/layers.js`, `frontend/src/pages/PhanTich/PhanTich.jsx` (lưu ngành vừa tính).

**Ghi chú môi trường (11/12):** `run.bat` báo `Found another Vite dev process … (PID 8204)` vì máy chủ frontend và backend TV5 bật để kiểm thử vẫn chạy. Đã tắt cả hai; kiểm thử xong phải tắt máy chủ tạm trước khi giao máy.

## 5. Tồn tại, không sửa vì đã qua mốc 21:00 (chuyển GĐ5)

| Mức | Nội dung | Đề xuất |
|---|---|---|
| Trung bình | Chưa chọn được khu vực từ bảng xếp hạng MPI để sang So sánh; phải gõ tên lại. Tạm thời có thể mở `/so-sanh?ma=00292,00070,00322` | TV3/TV4: thêm ô chọn (tối đa 3) trong bảng xếp hạng + nút “So sánh” |
| Thấp | Ứng dụng chưa có Error Boundary: lỗi bất kỳ trong một màn hình làm trắng cả app | TV3: bọc `<Outlet>` bằng Error Boundary |
| Thấp | Biểu đồ cột So sánh có lúc ẩn nhãn trục X ở giữa (Recharts tự bỏ nhãn) | Đặt `interval={0}` cho `XAxis` |
| Thấp | Chọn 1 khu vực trong So sánh: `/api/compare` trả 422 (hợp lệ) rồi giao diện tự ghép từ `/api/statistics`; Console có dòng 422 và cảnh báo antd “label of value is not same” | Chỉ gọi `/api/compare` khi đủ 2 mã |
| Ghi chú dữ liệu | Với Mỹ phẩm, 105/126 xã có 0 cửa hàng mỹ phẩm trên OSM nên chỉ tiêu đối thủ (chiều −) đẩy MPI ngoại thành lên khi tăng trọng số đối thủ (ảnh 02). Đúng như TV1 đã cảnh báo trong `data_quality.md` | Nêu rõ khi demo; không tăng trọng số đối thủ của Mỹ phẩm |

## 6. Không phải lỗi code (ghi để nhóm biết)

- CSDL nạp trước GĐ4 chưa có 2 index mới và ghi chú nguồn POI cũ. `run.bat` tự chạy lại `views.sql`; muốn có ghi chú mới thì nạp lại `seed.sql` theo `backend/README.md` mục 7.
- Kiểu bản đồ TomTom tải nền chậm vài giây (dịch vụ ngoài).
- Không xóa volume Docker bằng `docker volume prune` vì máy demo có thể chạy dự án khác.

## 7. Ảnh minh chứng (`docs/screenshots/gd4/`)

| Ảnh | Nội dung |
|---|---|
| `01-my-pham-bay-toi-hang-1.jpg` | Mỹ phẩm, bấm Bạch Mai (hạng 1) → bay tới |
| `02-doi-trong-so.jpg` | Đổi trọng số đối thủ lên 54,05% → bảng và bản đồ đổi |
| `03-doi-kieu-ban-do-giu-lop-mpi.jpg` | Đổi sang kiểu TomTom Dark, lớp MPI vẫn còn |
| `04-so-sanh-3-phuong-werouting.jpg` | So sánh Bạch Mai, Hoàn Kiếm, Tương Mai: khối thời gian tới bưu cục + tuyến WeRouting |
| `05-bug-g4-01-truoc-khi-sua.jpg` | 3 xã ngoại thành báo lỗi bưu cục |
| `06-bug-g4-01-sau-khi-sua.jpg` | Cùng 3 xã sau khi sửa, có MPI và tuyến 15–17 km |
| `07-an-uong-xep-hang-thay-doi.jpg` | Ăn uống: Tương Mai lên hạng 2, Hoàn Kiếm xuống hạng 5 |
