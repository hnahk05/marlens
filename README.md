## Giới thiệu

**MarLens** là web app bản đồ dữ liệu **thành phố Đà Nẵng** (sau sáp nhập 2025), hiển thị bằng **WeMap SDK**. Ngoài việc xem bản đồ, người dùng có thể chọn ngành kinh doanh rồi dùng chỉ số tiềm năng thị trường (MPI) để xếp hạng những khu vực nên ưu tiên khảo sát.

**Sáu lớp dữ liệu**

| Lớp | Dữ liệu | Nguồn |
| --- | --- | --- |
| Địa giới thành phố | 1 đường bao, gồm cả Hoàng Sa | Vietnamese Provinces Database |
| Xã/phường | 94 đơn vị: 23 phường, 70 xã, 1 đặc khu | Vietnamese Provinces Database |
| Đường phố, ngõ ngách | 81.148 đoạn, 21.430 km | OpenStreetMap |
| Điểm POI | 10.175 điểm, 20 loại | OpenStreetMap |
| Dân số theo xã/phường | Số dân và mật độ, 94/94 đơn vị | Cổng sắp xếp ĐVHC sapnhap.bando.com.vn (Bộ NN&MT) |
| Công ty | 5.772 điểm có tọa độ (khoảng 9,5% trong hơn 61.000 doanh nghiệp đang hoạt động), 8 nhóm ngành, ghi nguồn từng điểm | OpenStreetMap, Overture Maps |

Nguồn và hạn chế của từng lớp: [data/sources.md](data/sources.md), [data/data_quality.md](data/data_quality.md). Các báo cáo giai đoạn trong `docs/` và thư mục `analysis/` mô tả bản Hà Nội trước đây.

**Tính năng phân tích**
- 7 ngành: Làm đẹp – mỹ phẩm, Nhà cửa – Đời sống, Thời trang, Bách hóa – Thực phẩm, Điện thoại – Điện tử, Ăn uống, Du lịch – lưu trú (không gồm y tế, dược).
- Chọn ngành thì hệ thống đổi nhóm đối thủ và trọng số mặc định; người dùng có thể chỉnh trọng số 7 chỉ tiêu MPI (dân số, mật độ, điểm bán, bưu cục, đối thủ, sức mua ước lượng, điểm tham quan) để xếp hạng và so sánh khu vực. Sức mua ước lượng từ ngân hàng/ATM, khách sạn 4–5 sao và TTTM ([cách tính](docs/mpi.md)).
- **Vùng phục vụ:** bấm một điểm trên bản đồ để xem vùng đi xe tới được trong 5, 10 hoặc 15 phút, số dân ước tính và đối thủ cùng ngành bên trong.
- **Doanh nghiệp:** lọc công ty theo nhóm ngành, xem cụm tập trung (DBSCAN), bản đồ nhiệt và xã/phường có nhiều công ty nhất.
- Lớp điểm POI xem được dạng chấm hoặc **bản đồ nhiệt** để thấy khu dày đặc.
- **Bản đồ nền:** nút Bản đồ / Vệ tinh ở góc dưới trái. Nền vệ tinh dùng ảnh Esri World Imagery (WeMap chưa có kiểu vệ tinh), bản đồ vẫn chạy trên WeMap SDK; có thể giữ tên đường, địa danh của WeMap trên ảnh.
- **Nhu cầu khách hàng online (cho nhà đầu tư, chỉ cần xem):** quy mô, tăng trưởng, sàn dẫn đầu của 7 ngành (cả nước, có nguồn) kèm gợi ý rút từ số liệu; xu hướng tìm kiếm Google Trends nhóm tải sẵn (`backend/app/thi_truong/google_trends/`); tỉ lệ người mua online theo nhóm hàng (Sách trắng TMĐT 2023) đặt cạnh số cửa hàng đếm được ở Đà Nẵng và từng xã/phường.
- **Gói dịch vụ & Tài khoản:** MarLens như một sản phẩm SaaS, có bảng giá Miễn phí / Pro / Doanh nghiệp, đăng ký, mua gói qua **thanh toán thử** (không kết nối cổng thanh toán, không trừ tiền), xuất báo cáo MPI ra CSV cho gói trả phí ([chi tiết](analysis/thuong_mai_dien_tu.md)).
- Mỗi lớp dữ liệu ghi rõ nguồn và kỳ số liệu.
- Kịch bản demo: shop mỹ phẩm online chọn nơi mở điểm giao nhận, sau đó đổi sang ngành Ăn uống để so sánh.

> MPI dùng để chọn khu vực ưu tiên khảo sát, không dự báo doanh thu.

## Chạy lần đầu

Cài Git, Node.js 22 LTS, Python 3.12 (hoặc 3.11) và Docker Desktop. Các lệnh dưới đây dùng PowerShell. Chạy sau khi nhánh `develop` có Docker Compose, backend và frontend do TV2 và TV3 bàn giao. Repo khởi tạo mới chỉ có cấu trúc thư mục.

```powershell
git clone https://github.com/hnahk05/marlens.git
cd marlens
git checkout develop
docker compose up -d
```

**Cách nhanh trên Windows:** điền token WeMap vào `frontend/.env` (dòng `VITE_WEMAP_TOKEN=`, file được tạo từ `.env.example` ở lần chạy đầu), rồi bấm đúp `run.bat` ở thư mục gốc. Script bật Docker Desktop và PostGIS, tạo `backend/.venv`, cài gói, nạp dữ liệu nếu CSDL trống, mở 2 cửa sổ backend/frontend và trình duyệt. Nếu máy đã có PostgreSQL ở cổng 5432, container tự dùng cổng 5433. Tắt bằng `stop.bat` (dữ liệu vẫn giữ). Các bước thủ công dưới đây vẫn dùng được.

Trong terminal thứ nhất, từ thư mục gốc của repo, khởi động backend.

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn app.main:app --reload --port 8000 --env-file .env
```

Trong terminal thứ hai, cũng từ thư mục gốc, chuẩn bị frontend.

```powershell
cd frontend
npm install
Copy-Item .env.example .env
```

Điền token WeMap của nhóm vào `VITE_WEMAP_TOKEN` trong `frontend/.env`. Đặt `VITE_API_URL=http://localhost:8000/api`, rồi chạy `npm run dev`. Mở [MarLens](http://localhost:5173) và [tài liệu API](http://localhost:8000/docs). Sau khi sửa biến môi trường của Vite, khởi động lại frontend.

Trên macOS/Linux, kích hoạt môi trường bằng `source .venv/bin/activate` và dùng `cp .env.example .env` trong từng thư mục. Nếu dùng PostGIS chung, bỏ qua bước Docker và điền `DATABASE_URL` do TV2 cung cấp vào `backend/.env`. Khi chạy cục bộ, PostGIS dùng cổng 5432 và `CORS_ORIGINS` của backend là `http://localhost:5173`.

## Bản chạy trên mạng

Để mở MarLens bằng một đường link (không cần Docker hay `run.bat`), web và API chạy trên Vercel, CSDL PostGIS chạy trên Neon, đều bằng gói miễn phí. Cấu hình ở `vercel.json`, dữ liệu nạp lên bằng `scripts/nap_csdl_online.py`. Làm theo [hướng dẫn deploy](docs/deploy-vercel.md).

## Làm việc cùng nhóm

| Phần việc | Thành viên | Vị trí chính |
| --- | --- | --- |
| Dữ liệu và GIS | Huệ · TV1 | `data/`, `scripts/` |
| Backend và PostGIS | Linh · TV2 | `backend/`, Docker Compose |
| Giao diện và bản đồ | Thư · TV3 | `frontend/` |
| Chỉ số MPI | Mai · TV4 | `analysis/`, `backend/app/mpi/`, trang Phân tích |
| Tích hợp và kiểm thử | Khánh · TV5 | `docs/`, cấu hình repo, trang Nguồn dữ liệu |

Để thử quyền Write, mỗi thành viên clone repo bằng tài khoản của mình, chuyển sang `develop`, chạy `git pull`, rồi tạo nhánh riêng (ví dụ `docs/thu-pr-tv1`). Thêm một dòng xác nhận tạm trong thư mục mình phụ trách, commit, đẩy nhánh và mở **draft PR vào develop**. Gửi link cho TV5 xác nhận và đóng PR thử.

Với công việc thật, mở PR vào `develop`, ghi cách thử và chọn một người duyệt. TV5 đưa `develop` vào `main` cuối giai đoạn. Cả nhóm dùng PR kể cả khi GitHub chưa bật bảo vệ nhánh. Xem [checklist nghiệm thu](docs/checklist.md).
