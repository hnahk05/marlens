# Kịch bản bảo vệ, demo thử bấm giờ và phát hành v1.0

**Dùng cho:** buổi demo thử nội bộ (như ngày bảo vệ) và quay video dự phòng · **Bản:** `develop` sau khi gộp `fix/be-gd5-cai-dat`, `fix/fe-gd5-hoi-quy` · **Điều phối:** TV5

## 1. Phân vai và thời lượng (tổng 15 phút)

| Phần | Người nói | Slide | Thời lượng | Mốc giờ |
|---|---|---|---:|---:|
| Mở đầu, bài toán, mục tiêu | TV5 | 1–3 | 1:30 | 0:00 → 1:30 |
| Dữ liệu và độ tin cậy | TV1 | 4–5 | 1:30 | → 3:00 |
| Kiến trúc, CSDL, API | TV2 | 6–7 | 1:30 | → 4:30 |
| Giao diện, bản đồ | TV3 | 8 | 1:00 | → 5:30 |
| Mô hình MPI, kết quả, độ nhạy | TV4 | 9–11 | 2:00 | → 7:30 |
| **Demo trực tiếp** (mục 3) | TV3 thao tác, TV4 thuyết minh | 12 | 4:30 | → 12:00 |
| Kiểm thử, hạn chế, kết luận | TV5 | 13–15 | 1:30 | → 13:30 |
| Dự trữ | — | — | 1:30 | → 15:00 |

Hỏi đáp: tra `docs/phan-bien-mpi.md` (TV4 trả lời phần MPI, TV1 phần dữ liệu, TV2 phần kỹ thuật).

## 2. Chuẩn bị máy demo (trước 30 phút)

1. `git checkout main` (sau khi gắn `v1.0`) hoặc `develop`; `git pull`.
2. Kiểm tra `frontend/.env` có `VITE_WEMAP_TOKEN`. Bấm đúp `run.bat` → chờ `http://localhost:5173`.
   - Máy Python 3.11 lần đầu cài lại: xóa `backend\.venv` rồi chạy `run.bat` (bản sửa BUG-G5-01).
3. Mở trước một lượt khi có mạng: Phân tích → Tính Mỹ phẩm → **So sánh 3 khu vực này** (lưu tuyến WeRouting vào trình duyệt).
4. Cửa sổ trình duyệt ≥ 1280 px, zoom 100%, tắt thông báo hệ thống, đóng tab khác.
5. Mở sẵn tab dự phòng: `http://localhost:8000/docs` và file video dự phòng.
6. Không chạy hai bản frontend cùng lúc (`run.bat` báo “Found another Vite dev process” → chạy `stop.bat` trước).

## 3. Kịch bản demo trực tiếp (4:30)

> **Cập nhật 27/12/2026:** bước 4–8 (phần MPI) đã theo bản Đà Nẵng. Bước 1–3 và 9 vẫn là bản Hà Nội, cần TV5/TV3 cập nhật. Thời gian WeRouting ở bước 7 có thể lệch nhẹ khi gọi lại.

| # | Mốc | Thao tác | Kết quả phải thấy | Lời thuyết minh (tóm tắt) |
|---|---:|---|---|---|
| 1 | 0:00 | **Bản đồ** → chọn Hà Nội → bấm phường Cửa Nam | 126 xã/phường; popup 52.751 người, 31.399,4 người/km² | Ranh giới sau sáp nhập 2025, số liệu theo NQ 1656 |
| 2 | 0:30 | Bật **Điểm bán (OpenStreetMap)**, phóng to trung tâm | Điểm màu theo 10 loại | POI OSM 12/2026, 6.998 điểm |
| 3 | 0:50 | **Tìm kiếm**: gõ “ba dinh” → chọn; **Tìm địa chỉ** “Bach Khoa Ha Noi” → chọn Chợ Bách Khoa | Bay tới Ba Đình; bay tới chợ | Tìm không dấu ở CSDL; địa chỉ bằng WeGeocoder |
| 4 | 1:30 | **Phân tích**, ngành Làm đẹp – mỹ phẩm, bấm **Tính** | Thanh Khê 80,28 · Hải Châu 77,37 · An Hải 61,88; bản đồ tô 5 bậc; dòng “chưa ghi nhận đối thủ” cho Thanh Khê, Hải Châu | 7 chỉ tiêu, min–max, trọng số 20/20/15/20/10/15/0; 0 đối thủ có thể do bản đồ thiếu dữ liệu nên không khen |
| 5 | 2:00 | Kéo “Khoảng cách tới bưu cục” lên 100, **Tính**; rồi **Về mặc định**, **Tính** | Tỷ lệ bưu cục tự đổi thành 55,6%; Hải Châu (87,36) bám sát Thanh Khê (88,11) | Người dùng tự đặt ưu tiên; xem bảng độ nhạy ở slide 11 |
| 6 | 2:40 | Bấm dòng **Thanh Khê**, mở (+) | Bay tới phường; đóng góp từng chỉ tiêu | Thanh Khê mạnh nhờ dân số, mật độ cao nhất thành phố và gần bưu cục |
| 7 | 3:00 | Bấm **So sánh 3 khu vực này** ở phần Kết luận | MPI 80,3/77,4/61,9; khối thời gian 3/1/2 phút, 3 tuyến WeRouting | Ưu tiên khảo sát Thanh Khê: MPI cao nhất, 2,6 km đường ô tô tới bưu cục; cần kiểm tra đối thủ thực tế |
| 8 | 3:40 | Lên lại phần chọn ngành → **Du lịch – lưu trú** → **Tính** | Sơn Trà 75,67 · Hải Vân 69,69 · Bà Nà 57,61 | Ngành khác → trọng số và đối thủ khác; không so điểm tuyệt đối giữa 2 ngành. Hải Vân cao chủ yếu nhờ điểm ngắm cảnh |
| 9 | 4:10 | **Nguồn** | 5 lớp có nguồn, kỳ | MPI để ưu tiên khảo sát, không dự báo doanh thu |

**Nếu sự cố:**

| Sự cố | Xử lý |
|---|---|
| Mất mạng, nền bản đồ không tải | Tiếp tục bảng xếp hạng, So sánh (tuyến đã lưu); nói rõ WeMap cần mạng |
| Backend lỗi | `http://localhost:8000/docs` → `POST /api/mpi` với `{"ma_tinh":"48","nganh":"my_pham"}` |
| Trang trắng / treo | F5; vẫn lỗi → chuyển sang video dự phòng ngay, không gỡ lỗi trước hội đồng |
| Quá 4:30 | Bỏ bước 2 và 9 |

## 4. Phiếu bấm giờ demo thử

| Phần | Kế hoạch | Thực tế | Ghi chú (vấp, sửa slide, đổi người) |
|---|---:|---:|---|
| Slide 1–3 (TV5) | 1:30 | | |
| Slide 4–5 (TV1) | 1:30 | | |
| Slide 6–7 (TV2) | 1:30 | | |
| Slide 8 (TV3) | 1:00 | | |
| Slide 9–11 (TV4) | 2:00 | | |
| Demo | 4:30 | | |
| Slide 13–15 (TV5) | 1:30 | | |
| **Tổng** | **13:30** | | |

Ngày thử: ……/12/2026 · Máy: …… · Bản: `git log --oneline -1` = …… · Kết luận: ☐ Đạt ☐ Phải tập lại

> Buổi demo thử CN 13/12 theo kế hoạch **chưa có biên bản** trong repo. Nhóm cần chạy lại một lượt có bấm giờ trên `develop` mới nhất trước 21:00 T2 14/12 và điền phiếu này.

## 5. Quay video demo dự phòng (3–5 phút)

**Nội dung:** đúng mục 3 (bước 1–9), có thuyết minh; độ phân giải 1920×1080, cửa sổ trình duyệt toàn màn hình.

**Cách 1 — Xbox Game Bar (có sẵn trên Windows 10/11):**
1. Mở trình duyệt ở `http://localhost:5173/ban-do`, bấm vào cửa sổ trình duyệt.
2. `Win + G` → widget **Capture** → bật micro (biểu tượng mic) nếu thuyết minh trực tiếp.
3. Quay: `Win + Alt + R`; dừng: `Win + Alt + R`. Game Bar chỉ quay **một cửa sổ**, không quay desktop.
4. File nằm ở `Videos\Captures`. Đổi tên `marlens-demo-v1.0.mp4`.

**Cách 2 — OBS Studio:**
1. Settings → Output: Recording Format `mp4`, Encoder phần cứng nếu có; Video: Base/Output 1920×1080, 30 FPS.
2. Sources → **Window Capture** (chọn trình duyệt) + **Audio Input Capture** (micro).
3. **Start Recording**, làm theo mục 3, **Stop Recording**.

**Sau khi quay:** xem lại toàn bộ (đủ 9 bước, nghe rõ, không lộ file `.env` hay token), cắt đầu/cuối bằng Clipchamp hoặc Photos. **Không commit video vào repo** (dung lượng lớn): tải lên Google Drive của nhóm, dán link vào slide 15 và báo cáo; mang thêm một bản trên USB ngày bảo vệ.

## 6. Đóng băng code và phát hành v1.0 (21:00 T2 14/12, TV5)

Điều kiện: biên bản GĐ5 đạt 6/6 tiêu chí trên `develop`; mọi nhánh `fix/*` cần thiết đã gộp; không còn lỗi nghiêm trọng.

```powershell
git checkout develop
git pull
git checkout main
git pull
git merge --no-ff develop -m "release: v1.0 - GĐ5 đóng băng code"
git tag -a v1.0 -m "MarLens v1.0 - bản bảo vệ (GĐ5)"
git push origin develop
git push origin main
git push origin v1.0
```

Sau 21:00: không merge thêm vào `main`. Lỗi phát hiện sau mốc chỉ ghi vào biên bản, sửa khi nhóm đồng ý và gắn `v1.0.1`.
