# Đưa MarLens lên mạng (Vercel + Neon)

Sau các bước dưới đây, MarLens chạy ở một đường link dạng `https://<ten-du-an>.vercel.app`, ai có link cũng mở được, không cần chạy `run.bat`. Bản chạy trên máy (Docker, `run.bat`) vẫn dùng như cũ.

## Chạy ở đâu

| Phần | Dịch vụ | Gói |
| --- | --- | --- |
| Giao diện React (`frontend/`) | Vercel, service `web` | Hobby, miễn phí |
| API FastAPI (`backend/`) | Vercel, service `api` (hàm Python ở cùng tên miền, đường dẫn `/api`) | Hobby, miễn phí |
| PostgreSQL + PostGIS | Neon | Free, miễn phí |

Cả web và API nằm trong **một** dự án Vercel nhờ [Vercel Services](https://vercel.com/docs/services) (cấu hình ở `vercel.json` gốc repo). Trình duyệt gọi `/api/...` cùng tên miền nên không phải cấu hình CORS hay `VITE_API_URL`.

Giới hạn gói miễn phí (đọc trên trang chính thức ngày 29/12/2026):

- **Neon Free**: 1 GB mỗi dự án (dữ liệu MarLens khoảng 55 MB), 100 CU-giờ mỗi tháng, 5 GB dữ liệu truyền ra mỗi tháng. CSDL tự nghỉ sau 5 phút không ai dùng; lần mở đầu tiên sau đó chậm thêm vài giây. Hết CU-giờ thì CSDL tạm dừng đến tháng sau, không mất dữ liệu. ([Neon plans](https://neon.com/docs/introduction/plans))
- **Vercel Hobby**: hàm chạy tối đa 300 giây, 2 GB RAM, phản hồi tối đa 4,5 MB (phản hồi lớn nhất của MarLens là `/api/pois`, 2,4 MB). Hobby dành cho dự án cá nhân, không thương mại. ([Vercel limits](https://vercel.com/docs/functions/limitations))
- Vercel Services đang ở giai đoạn **Beta** (có trên mọi gói).
- Hàm Python khởi động lạnh: lần gọi API đầu tiên sau một lúc không dùng mất vài giây. Màn Vùng phục vụ lần đầu phải dựng mạng đường (thêm khoảng 1–2 giây).

## Bước 0. Gộp nhánh `feat/deploy-vercel`

Nhánh thêm `vercel.json`, `backend/.python-version`, `scripts/nap_csdl_online.py`, tài liệu này, và cho bản build gọi API ở `/api` khi không đặt `VITE_API_URL`.

## Bước 1. Tạo CSDL trên Neon

1. Vào [neon.com](https://neon.com), đăng ký (có thể đăng nhập bằng GitHub).
2. **New project**: đặt tên `marlens`, Postgres version **17**, region **AWS Asia Pacific (Singapore)** cho gần Việt Nam.
3. Ở trang dự án bấm **Connect**, bật **Connection pooling**, chép chuỗi kết nối dạng
   `postgresql://neondb_owner:...@ep-...-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`.
   Chuỗi này có mật khẩu: không gửi lên nhóm chat, không commit.

## Bước 2. Nạp dữ liệu vào Neon (một lần)

Từ thư mục gốc repo trên máy (dùng `.venv` mà `run.bat` đã tạo, không cần Docker):

```powershell
cd D:\MarLens_project\marlens
backend\.venv\Scripts\python scripts\nap_csdl_online.py "DAN_CHUOI_KET_NOI_NEON_VAO_DAY"
```

Script chạy `schema.sql` → `seed.sql.gz` → `views.sql` (giống Docker khi tạo CSDL trên máy) và in số dòng. Kết quả đúng:

```
  tinh                 34
  xa_phuong            94
  poi              10.175
  cong_ty           5.772
  duong            81.148
```

Chạy lại được bất cứ lúc nào (ví dụ khi nhóm cập nhật `seed.sql.gz`): bảng dữ liệu được nạp lại, tài khoản và đơn hàng thử của màn Gói dịch vụ giữ nguyên.

## Bước 3. Fork repo về tài khoản GitHub của mình

Vercel chỉ cho **chủ** repo cá nhân tạo dự án từ repo đó; người cộng tác thì không ([Vercel KB](https://vercel.com/kb/guide/unable-to-find-github-repository)). Repo `hnahk05/marlens` thuộc tài khoản `hnahk05`, nên:

1. Mở `https://github.com/hnahk05/marlens`, bấm **Fork**.
2. Để nguyên tên `marlens`, giữ dấu tích **Copy the main branch only**, bấm **Create fork**.

(Cách khác: chủ repo `hnahk05` tự làm các bước 4–6 bằng tài khoản Vercel của họ, khi đó không cần fork.)

## Bước 4. Tạo dự án trên Vercel

1. Vào [vercel.com](https://vercel.com), **Add New… → Project**, chọn repo `marlens` vừa fork (nếu chưa thấy: **Adjust GitHub App Permissions** và cho Vercel đọc repo này).
2. **Root Directory** để nguyên `./` (gốc repo). Vercel đọc `vercel.json` và nhận ra 2 service `web` và `api`; không cần sửa Build Command hay Output Directory.
3. Mở **Environment Variables**, thêm 2 biến:

   | Tên | Giá trị |
   | --- | --- |
   | `DATABASE_URL` | chuỗi kết nối Neon ở Bước 1 |
   | `VITE_WEMAP_TOKEN` | token WeMap của nhóm (giống trong `frontend/.env`) |

   Không thêm `VITE_API_URL`.
4. Bấm **Deploy**, chờ build xong (vài phút).

## Bước 5. Cho API chạy ở Singapore

Mặc định hàm chạy ở Mỹ (`iad1`), xa CSDL ở Singapore nên mỗi lần gọi API chậm hơn. Vào **Settings → Functions → Function Regions**, chọn **Singapore (sin1)**, lưu, rồi vào **Deployments**, bấm **⋯ → Redeploy** ở bản mới nhất.

## Bước 6. Kiểm tra

- `https://<ten-du-an>.vercel.app/api/health` → `{"status":"ok"}`
- `https://<ten-du-an>.vercel.app/` → giao diện MarLens, các màn Phân tích, Thị trường, Doanh nghiệp có số liệu.

Nếu giao diện có nhưng **bản đồ không hiện** trong khi trên máy vẫn hiện: token WeMap có thể chỉ cho phép `localhost`. Nhờ thầy hoặc bên WeMap thêm tên miền `<ten-du-an>.vercel.app` cho token. Token này nằm trong mã JavaScript gửi về trình duyệt, ai mở web cũng xem được (bình thường với khóa bản đồ phía trình duyệt).

Nếu API báo lỗi: **Deployments → bản mới nhất → Logs** xem lỗi; thường do sai `DATABASE_URL` hoặc chưa nạp dữ liệu (Bước 2).

## Cập nhật về sau

- Nhóm gộp code mới vào `main` của `hnahk05/marlens` → mở repo fork, bấm **Sync fork → Update branch**. Vercel tự build lại.
- Đổi dữ liệu (`backend/sql/seed.sql.gz`) → chạy lại Bước 2.
- Đổi biến môi trường trên Vercel → phải **Redeploy** mới có hiệu lực (biến `VITE_...` được gắn vào lúc build).
