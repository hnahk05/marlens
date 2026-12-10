# Kịch bản demo và chốt mốc GĐ4 (v0.4)

## 1. Danh sách tính năng chốt lúc 21:00 T5 10/12/2026

Sau mốc này chỉ sửa lỗi. Các tính năng có trong `v0.4`:

| Màn hình / API | Tính năng | Người làm |
|---|---|---|
| Bản đồ | 34 tỉnh, 126 xã/phường HN, popup, tô màu dân số/mật độ, lớp điểm bán, WeStyleSelector giữ lớp | TV3 |
| Tìm kiếm & Lọc | Tìm không dấu, WeGeocoder, lọc dân số/mật độ/bưu cục | TV3 |
| Phân tích | Chọn ngành, 5 trọng số + tỷ lệ chuẩn hóa, Tính, bảng xếp hạng có đóng góp và Thiếu dữ liệu, lớp MPI, bay tới | TV4 |
| So sánh | 2–3 xã/phường, bảng + biểu đồ cột, MPI theo ngành vừa tính, tuyến WeRouting tới bưu cục gần nhất | TV3 (TV5 sửa lỗi) |
| Nguồn dữ liệu | Bảng nguồn, kỳ, ghi chú | TV5 |
| API | `/api/mpi` (422 khi trọng số sai), `/api/compare`, mọi API < 1 s | TV2 |
| Dữ liệu | `seed.sql`, độ phủ đối thủ 6 ngành, bưu cục gần nhất, `sources.md` | TV1, TV2 |

Không có trong `v0.4` (chuyển GĐ5): chọn khu vực từ bảng xếp hạng sang So sánh, Error Boundary.

## 2. Chuẩn bị máy demo

1. `git checkout develop`, `git pull`.
2. Có token WeMap trong `frontend/.env`. Bấm đúp `run.bat`, chờ trình duyệt mở `http://localhost:5173`.
3. Mở trước `/so-sanh?ma=00292,00070,00322` một lần khi có mạng để lưu tuyến WeRouting vào bộ nhớ trình duyệt (demo vẫn chạy nếu mạng chập chờn).
4. Cửa sổ trình duyệt ≥ 1280 px để thấy cả bảng và bản đồ.

## 3. Kịch bản (~4 phút)

| # | Thao tác | Kết quả mong đợi |
|---|---|---|
| 1 | Menu **Phân tích**, ngành **Làm đẹp – mỹ phẩm** (mặc định) | Trọng số 25/25/15/20/15% |
| 2 | Bấm **Tính** | 126/126 xã có điểm; bản đồ tô màu MPI; Bạch Mai hạng 1 (80,33) |
| 3 | Kéo thanh “Đối thủ cùng ngành”, quan sát tỷ lệ; bấm **Về mặc định**, **Tính** | Tỷ lệ tự chuẩn hóa; bảng và bản đồ đổi cùng lúc |
| 4 | Bấm **Bạch Mai** | Bản đồ bay tới phường; mở dòng (+) để đọc đóng góp từng chỉ tiêu |
| 5 | Menu **So sánh**, gõ “bach mai”, “hoan kiem”, “tuong mai” (đợi gợi ý rồi chọn) | Thẻ “MPI theo ngành: Làm đẹp – mỹ phẩm”; MPI 80,3 / 78,4 / 77,6 |
| 6 | Xem khối **Thời gian tới bưu cục gần nhất** (ngay dưới ô chọn) và bản đồ | 3 tuyến màu, 0,6 km · 1 phút / 0,9 km · 2 phút / 1 km · 2 phút, ghi “WeRouting” |
| 7 | Nút kiểu bản đồ (góc phải dưới) → **TomTom** | Tuyến đường và ranh giới còn nguyên |
| 8 | Quay lại **Phân tích**, chọn **Ăn uống**, bấm **Tính** | Trọng số 20/30/25/0/25%; Tương Mai lên 2, Hoàn Kiếm xuống 5 |
| 9 | Giải thích (theo `analysis/kich_ban.md`) | Ăn uống bỏ trọng số bưu cục; Hoàn Kiếm nhiều quán ăn nên điểm cạnh tranh bằng 0 |

**Phương án dự phòng:** mất mạng → nền bản đồ WeMap có thể không tải; bảng xếp hạng, So sánh và tuyến đã lưu vẫn chạy. Backend lỗi → mở `http://localhost:8000/docs` và chạy `POST /api/mpi` trực tiếp.

## 4. Chốt mốc (chỉ làm khi nhóm đã duyệt PR sửa lỗi của TV5 và demo đạt)

```powershell
git checkout develop
git pull
git checkout main
git pull
git merge --no-ff develop -m "release: v0.4 GĐ4 Hỗ trợ ra quyết định"
git tag -a v0.4 -m "MarLens v0.4 - GĐ4: Phân tích, So sánh, WeRouting"
git push origin main
git push origin v0.4
```

Ghi chú: repo hiện chưa có tag `v0.2`, `v0.3`; nếu nhóm cần đủ mốc, gắn bù trên commit chốt của từng giai đoạn trước khi gắn `v0.4`.
