# Backend MarLens: cài từ đầu trên máy mới

Hướng dẫn này đưa backend (FastAPI + PostgreSQL/PostGIS) từ máy trống tới lúc API trả dữ liệu thật. Không cần chạy script nạp dữ liệu: CSDL tự nạp bộ dữ liệu demo cố định trong `sql/seed.sql`. Các lệnh dùng PowerShell trên Windows; macOS/Linux xem ghi chú ở từng bước. Người giữ: TV2.

Muốn chạy cả web (backend + frontend) bằng một cú bấm đúp thì dùng `run.bat` ở thư mục gốc (xem README gốc). Tài liệu này dành cho việc dựng và kiểm tra riêng phần backend.

## 1. Cài phần mềm

| Phần mềm | Phiên bản | Ghi chú |
| --- | --- | --- |
| Git | bất kỳ | |
| Python | 3.12 trở lên (3.11 vẫn cài được) | Khi cài trên Windows, tick "Add python.exe to PATH" |
| Docker Desktop | bản mới | Windows cần WSL 2. Lần đầu mở Docker Desktop, chờ tới khi góc dưới báo "Engine running" |

Kiểm tra:

```powershell
git --version
python --version
docker compose version
```

## 2. Lấy mã nguồn

```powershell
git clone https://github.com/hnahk05/marlens.git
cd marlens
git checkout develop
```

## 3. Bật PostGIS (tự nạp dữ liệu)

```powershell
docker compose up -d
```

Lần đầu Docker tải image `postgis/postgis:16-3.4` (~600 MB), rồi tạo volume `pgdata` và chạy lần lượt các file trong `backend/sql/`:

1. `schema.sql`: tạo bảng `tinh`, `xa_phuong`, `poi`, `cong_ty`, `duong`, `duong_xa`, `nguon_du_lieu`.
2. `seed.sql.gz`: nạp 34 tỉnh, 94 xã/phường Đà Nẵng, 81.148 đoạn đường, 10.175 POI, 5.772 công ty và bảng nguồn.
3. `views.sql`: tạo hàm `la_ks_cao_cap`, VIEW `poi_dem`, `chi_tieu_xa` (có sức mua ước lượng, điểm tham quan từ GĐ6) và index.

Kiểm tra (chờ ~15 giây sau lệnh trên):

```powershell
docker compose exec db psql -U marlens -d marlens -c "SELECT (SELECT count(*) FROM tinh) tinh, (SELECT count(*) FROM xa_phuong) xa, (SELECT count(*) FROM poi) poi, (SELECT count(*) FROM duong) duong, (SELECT count(*) FROM cong_ty) cong_ty"
```

Kết quả đúng: `34 | 94 | 10175 | 81148 | 5772`.

> Các file trên **chỉ chạy khi volume mới được tạo**. Máy đã từng chạy `docker compose up` trước khi có `seed.sql.gz` sẽ không tự nạp lại. Xem mục 7.

## 4. Chạy backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn app.main:app --reload --port 8000 --env-file .env
```

- macOS/Linux: `source .venv/bin/activate` và `cp .env.example .env`.
- PowerShell báo "running scripts is disabled": chạy một lần `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, rồi kích hoạt lại.
- `.env` có `DATABASE_URL` (mặc định `postgresql://marlens:marlens@localhost:5432/marlens`) và `CORS_ORIGINS` (mặc định `http://localhost:5173`). Không commit file `.env`.

## 5. Kiểm tra API

Mở http://localhost:8000/docs để thử mọi endpoint, hoặc chạy trong một terminal khác:

```powershell
Invoke-RestMethod http://localhost:8000/api/health
Invoke-RestMethod "http://localhost:8000/api/compare?ma=20242,20209&nganh=my_pham" | ConvertTo-Json -Depth 5
Invoke-RestMethod http://localhost:8000/api/mpi -Method Post -ContentType application/json -Body '{"ma_tinh":"48","nganh":"my_pham"}' | Select-Object -ExpandProperty xep_hang | Select-Object -First 5
```

Hợp đồng đầy đủ và ví dụ của từng endpoint ở [docs/api.md](../docs/api.md).

## 6. Chạy test

Đứng trong `backend/` với venv đã kích hoạt, CSDL đang chạy:

```powershell
python -m pytest -q
ruff check app tests
```

Kết quả mong đợi khi CSDL đã có dữ liệu: toàn bộ test pass (15/12: 157 test). Nếu CSDL tắt hoặc trống, các test cần dữ liệu tự **bỏ qua** (skipped) chứ không báo lỗi. Thấy nhiều `s` nghĩa là chưa bật Docker hoặc chưa có dữ liệu.

## 7. Làm lại CSDL từ đầu

Xóa sạch CSDL rồi tạo lại từ `seed.sql.gz`. Đây cũng là cách cho máy có volume cũ:

```powershell
docker compose down -v     # -v xóa volume pgdata, MẤT toàn bộ dữ liệu trong CSDL
docker compose up -d
```

Nạp lại dữ liệu mà không xóa volume (giữ cấu trúc, thay toàn bộ dữ liệu các bảng; chạy từ thư mục gốc, cần gói trong `backend/.venv`):

```powershell
docker compose exec -T db psql -U marlens -d marlens -v ON_ERROR_STOP=1 -f /docker-entrypoint-initdb.d/schema.sql
python scripts/load_data.py
```

Sau khi nạp lại, khởi động lại backend (backend giữ hình học xã trong bộ nhớ để `POST /api/mpi` nhanh).

## 8. Cập nhật bộ dữ liệu demo (TV1 + TV2)

`seed.sql.gz` sinh tự động, không sửa tay. Khi TV1 cập nhật `data/processed/`:

```powershell
python scripts/load_data.py          # từ thư mục gốc: nạp dữ liệu mới vào CSDL
cd backend
python tools/tao_seed.py             # ghi lại sql/seed.sql.gz từ CSDL
```

Sau đó chạy lại mục 7 và 6 để chắc chắn seed mới dựng được CSDL đầy đủ, rồi commit `backend/sql/seed.sql.gz`.

## 9. Lỗi thường gặp

| Hiện tượng | Cách xử lý |
| --- | --- |
| `docker compose up` báo cổng 5432 đã dùng (máy có cài PostgreSQL) | `$env:DB_PORT=5433; docker compose up -d` và sửa `DATABASE_URL` trong `.env` thành cổng `5433`. `run.bat` tự làm việc này. |
| Docker Desktop báo "Virtualization support not detected" dù BIOS đã bật ảo hóa | Mở PowerShell **Run as administrator**: `dism /online /enable-feature /featurename:VirtualMachinePlatform /all /norestart`, `dism /online /enable-feature /featurename:Microsoft-Windows-Subsystem-Linux /all /norestart`, `wsl --update`, rồi khởi động lại máy. Lỗi này hay gặp sau khi cài phần mềm thi cử/bảo mật tắt Virtual Machine Platform. |
| `psycopg.OperationalError: connection refused` | Docker Desktop hoặc container `db` chưa chạy: `docker compose ps`, `docker compose up -d`. |
| API trả 409 "chưa nạp bưu cục" hoặc test bị skip "Chưa có VIEW" | CSDL thiếu POI hoặc VIEW: làm mục 7. |
| `/api/mpi` chậm (> 1 s) trên CSDL cũ | CSDL thiếu index mới của GĐ4: chạy lại `views.sql` (lệnh ở mục 7). |
| MPI báo thiếu dữ liệu `suc_mua`, `so_diem_tham_quan` trên CSDL cũ | Chạy lại `schema.sql` rồi `views.sql` (lệnh ở mục 7) để có cột `poi.sao`, hàm `la_ks_cao_cap` và cột mới của `chi_tieu_xa`. `run.bat` tự chạy hai file này mỗi lần khởi động. |
| Lỗi tiếng Việt (`UnicodeEncodeError`) khi in ra console | `$env:PYTHONIOENCODING="utf-8"`. |
