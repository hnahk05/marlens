# Kiểm thử cài đặt trên máy sạch (GĐ5)

Mục tiêu GĐ5 của TV2: một bạn **chưa từng chạy MarLens** tự cài toàn bộ hệ thống chỉ bằng README, không có ai nhắc. Bàn giao: "README chạy được trên máy khác".

- **Người thử (chủ máy):** ……………… · **Người quan sát:** TV2 · **Ngày:** ……/12/2026
- **Máy:** Windows …… · RAM …… GB · **Nền mã:** `develop` @ ……… (`git log --oneline -1`)

## Quy tắc

1. Người thử **tự đọc và làm theo** README gốc, rồi tới `backend/README.md`. Người quan sát **không nhắc**, chỉ ghi lại.
2. Mỗi chỗ người thử phải hỏi, đoán hoặc làm khác README đều là **một lỗi tài liệu**, dù cuối cùng vẫn chạy được. Ghi vào bảng ở cuối.
3. Ghi thời gian từng bước. Bước nào kẹt quá 10 phút thì người quan sát mới được gỡ, và ghi lại cách gỡ.
4. Token WeMap gửi qua tin nhắn riêng. Không chụp màn hình file `.env`.

## 0. Chuẩn bị trước buổi thử (chủ máy tự làm ở nhà)

Tải và cài mất 30–60 phút, nên làm trước:

- [ ] Git
- [ ] Python 3.12 trở lên. Khi cài, tick **"Add python.exe to PATH"**.
- [ ] Node.js 22 LTS
- [ ] Docker Desktop. Cài xong khởi động lại máy, mở Docker Desktop và chờ "Engine running". Lần đầu Windows có thể đòi cài WSL; làm theo hướng dẫn trên màn hình.
- [ ] Nếu kịp, chạy trước `docker pull postgis/postgis:16-3.4` (~600 MB) để buổi thử không phải chờ tải.

Kiểm tra (mở PowerShell):

```powershell
git --version; python --version; node --version; docker compose version
```

## 1. Cài và chạy theo README gốc (cách nhanh `run.bat`)

| # | Bước | Kết quả đúng | Thời gian | Đạt? | Ghi chú |
| --- | --- | --- | --- | --- | --- |
| 1.1 | `git clone https://github.com/hnahk05/marlens.git`, `cd marlens`, `git checkout develop` | Có thư mục `marlens`, đang ở nhánh `develop` | | | |
| 1.2 | Tạo `frontend/.env` từ `.env.example`, điền `VITE_WEMAP_TOKEN=` | File có token | | | |
| 1.3 | Bấm đúp `run.bat` | Chạy đủ 6 bước; mở 2 cửa sổ backend/frontend và trình duyệt tới http://localhost:5173 | | | Ghi cổng CSDL script báo (5432 hay 5433) |
| 1.4 | Mở http://localhost:8000/api/health | `{"status":"ok"}` | | | |
| 1.5 | Mở http://localhost:8000/docs | Thấy 13 endpoint, gồm `/api/compare` | | | |

## 2. Thử chức năng (theo kịch bản demo)

| # | Thao tác | Kết quả đúng | Đạt? | Ghi chú |
| --- | --- | --- | --- | --- |
| 2.1 | Trang chủ | Bản đồ WeMap hiện 34 tỉnh tô màu, có chú giải | | |
| 2.2 | Bấm vào Hà Nội | Hiện tên, mã `01`, dân số, mật độ; thấy ranh giới 126 xã/phường | | |
| 2.3 | Tìm "ba dinh" (không dấu) rồi "Ba Đình" | Cả hai đều ra phường Ba Đình | | |
| 2.4 | Lọc phường trên 30.000 dân | Danh sách và bản đồ đổi theo | | |
| 2.5 | Bật lớp điểm bán (POI) | Có điểm trên bản đồ Hà Nội | | |
| 2.6 | Phân tích: ngành Mỹ phẩm, rồi chỉnh trọng số | Bảng xếp hạng MPI và bản đồ đổi màu; đổi sang Ăn uống thì top 10 thay đổi | | |
| 2.7 | So sánh 3 phường (ví dụ Bạch Mai, Ba Đình, Ngọc Hà) | Bảng chỉ tiêu, MPI, biểu đồ; có thời gian và tuyến đường tới bưu cục gần nhất | | |
| 2.8 | Trang Nguồn dữ liệu | 5 lớp, có nguồn và kỳ | | |
| 2.9 | F12 → Console trong lúc làm 2.1–2.8 | Không có lỗi đỏ | | |

## 3. Kiểm tra backend riêng (theo `backend/README.md`)

| # | Bước | Kết quả đúng | Đạt? | Ghi chú |
| --- | --- | --- | --- | --- |
| 3.1 | Mục 3: lệnh đếm `tinh / xa / poi` | `34 \| 126 \| 6998` | | |
| 3.2 | Mục 5: ba lệnh `Invoke-RestMethod` | Có kết quả, không lỗi | | |
| 3.3 | Mục 6: `python -m pytest -q` (trong `backend`, venv đã kích hoạt) | `147 passed`, không có `skipped` | | |
| 3.4 | Mục 7: `docker compose down -v` rồi `docker compose up -d`, chờ 20 giây, lặp lại 3.1 | Vẫn `34 \| 126 \| 6998` (seed tự nạp lại) | | |

Máy đã có PostgreSQL ở cổng 5432: `run.bat` tự chuyển sang 5433, còn các bước tay ở mục 3 phải làm theo dòng đầu bảng "Lỗi thường gặp" của `backend/README.md`. Ghi lại nếu gặp trường hợp này.

## 4. Dọn sau buổi thử

- Chạy `stop.bat`. Dữ liệu vẫn giữ, lần sau chạy lại `run.bat` là được.
- Muốn gỡ hẳn: `docker compose down -v`, xóa thư mục `marlens`, rồi xóa image trong Docker Desktop.

## 5. Lỗi ghi nhận

Mức độ: **Nghiêm trọng** = không chạy được / sai số liệu · **Trung bình** = chạy được nhưng phải hỏi hoặc tự gỡ · **Nhẹ** = câu chữ, thiếu giải thích.

| # | Bước | Hiện tượng (chép nguyên thông báo lỗi) | Mức độ | Cách gỡ tạm | Ai sửa |
| --- | --- | --- | --- | --- | --- |
| 1 | | | | | |
| 2 | | | | | |
| 3 | | | | | |

Lỗi backend hoặc README backend: TV2 sửa trên nhánh `fix/be-*`. Lỗi khác: mở Issue trên GitHub (nhãn `bug`) và gán cho chủ phần đó. Mọi sửa lỗi phải merge vào `develop` **trước 21:00 T2 14/12**.

## Kết luận

- [ ] Cài từ đầu tới lúc web chạy **không cần người quan sát gỡ**. Tổng thời gian: …… phút (không tính bước 0).
- [ ] Không còn lỗi mức "Nghiêm trọng".
