# Script Demo & Quy trình Chốt mốc GĐ2 — MarLens

---

## A. Quy trình chạy demo trên nhánh `develop`

### Bước 1 — Chuẩn bị môi trường (trước buổi demo 15 phút)

```bash
# 1. Đảm bảo đang ở develop mới nhất
git checkout develop
git pull origin develop

# 2. Khởi động PostGIS
docker compose up -d
# Chờ ~10 giây để container sẵn sàng

# 3. Nạp dữ liệu (nếu chưa nạp hoặc sau khi reset volume)
python scripts/load_data.py
# Kết quả mong đợi: "Đã nạp xong: bảng tinh = 34 dòng, xa_phuong (Hà Nội) = 126 dòng."

# 4. Cài backend dependencies (lần đầu hoặc sau khi thay đổi)
cd backend
pip install -r requirements.txt
cd ..

# 5. Khởi động backend
cd backend
uvicorn app.main:app --reload
# Giữ terminal này mở — backend chạy ở http://localhost:8000
```

Mở terminal mới:

```bash
# 6. Cài frontend dependencies (lần đầu)
cd frontend
npm install

# 7. Tạo file .env từ example (nếu chưa có)
copy .env.example .env
# Mở frontend/.env và điền VITE_WEMAP_TOKEN=<token của bạn>

# 8. Khởi động frontend
npm run dev
# Frontend chạy ở http://localhost:5173
```

### Bước 2 — Kiểm tra trước demo (5 phút)

```bash
# Kiểm tra API
curl http://localhost:8000/api/health
# → {"status":"ok"}

curl http://localhost:8000/api/nganh
# → Danh sách 6 ngành

# Kiểm tra kết nối DB (tùy chọn)
curl http://localhost:8000/api/provinces | python -c "import sys,json; d=json.load(sys.stdin); print('Tỉnh:', len(d))"
# → Tỉnh: 34
```

Mở trình duyệt: `http://localhost:5173/ban-do` — bản đồ WeMap phải hiển thị 34 tỉnh.

### Bước 3 — Kịch bản demo (theo slide)

**Kịch bản 1: Bản đồ & popup (Slide 5–6)**
1. Mở `/ban-do` — 34 tỉnh với ranh giới thật ✓
2. Click vào tỉnh Hà Nội → zoom + 126 xã/phường hiện ra
3. Click vào Ba Đình → popup: Mã 00004, Dân số 65.023, Mật độ 21.886 người/km²
4. InfoPanel bên phải hiển thị đầy đủ nguồn + kỳ
5. Bật/tắt lớp "Xã/phường" qua LayerPanel → minh họa toggle

**Kịch bản 2: Xếp hạng MPI (Slide 9)**
1. Vào `/phan-tich` → Chọn Hà Nội + ngành Mỹ phẩm
2. Nhấn Tính MPI → bảng 126 xã/phường sắp theo điểm giảm dần
3. Top 1: Hoàn Kiếm (MPI ~77.6)
4. Thử thay đổi trọng số (ưu tiên dân số hơn) → xếp hạng thay đổi

**Kịch bản 3: Tìm kiếm (nếu có thời gian)**
1. Vào `/tim-kiem` → Gõ "ba dinh" (không dấu) → kết quả "Ba Đình" hiện ra
2. Gõ "hoan kiem" → kết quả "Hoàn Kiếm"

---

## B. Bộ lệnh Git chốt mốc GĐ2

### Bước 1 — Merge `docs/qa-gd2` → `develop`

> **Thực hiện sau khi nhóm review và duyệt PR của TV5.**

```bash
# Tạo PR trên GitHub: docs/qa-gd2 → develop
# Sau khi PR được merge:

git checkout develop
git pull origin develop
```

### Bước 2 — Merge `develop` → `main`

> **Thực hiện sau khi demo thành công và nhóm xác nhận.**

```bash
git checkout main
git pull origin main
git merge --no-ff develop -m "release: GD2 - du lieu that 34 tinh, 126 xa HN, MPI algorithm"
git push origin main
```

### Bước 3 — Gắn tag `v0.2`

```bash
git tag -a v0.2 -m "GD2: du lieu that, API day du, MPI xep hang 126 xa HN"
git push origin v0.2
```

### Bước 4 — Xác nhận tag trên GitHub

```bash
# Kiểm tra tag
git log --oneline -5
git tag -l "v*"

# Tạo GitHub Release (tùy chọn, nếu có gh CLI)
gh release create v0.2 --title "GĐ2 — MarLens v0.2" --notes "
## Thay đổi trong GĐ2
- Dữ liệu thật 34 tỉnh + 126 xã/phường Hà Nội (Nghị quyết 2025)
- API: /api/nganh, /api/mpi, /api/search
- Thuật toán MPI với 6 ngành, 61 unit tests pass
- Frontend: popup API thật, InfoPanel, LayerPanel

## Yêu cầu
- Docker Desktop
- Python 3.11+, Node.js 20+
- WeMap token (đăng ký miễn phí tại developers.wemap.space)
"
```

---

## C. Checklist nghiệm thu cuối GĐ2

Điền vào trước khi merge `develop → main`:

| # | Tiêu chí | Người xác nhận | Kết quả |
|---|---|---|---|
| 1 | `http://localhost:5173` hiển thị app 5 mục, bản đồ WeMap 34 tỉnh | TV3 | ☐ |
| 2 | `http://localhost:8000/api/health` → `{"status":"ok"}` | TV2 | ☐ |
| 3 | Click Hà Nội → 126 xã/phường, popup tên+mã+dân số+mật độ từ API thật | TV3 | ☐ |
| 4 | InfoPanel hiển thị nguồn + kỳ; `null` → "Chưa có dữ liệu" | TV3 | ☐ |
| 5 | `POST /api/mpi` với ngành my_pham → top 1 là Hoàn Kiếm | TV4 | ☐ |
| 6 | `pytest backend/tests -q` → ≥ 61 passed, 0 failed | TV2 | ☐ |
| 7 | `python scripts/load_data.py` trên DB sạch → 34 tỉnh, 126 xã | TV1 | ☐ |
| 8 | Không có lỗi Console trong trình duyệt (ngoại trừ WeMap warnings) | TV3 | ☐ |

---

*TV5 – QA/Slide | docs/demo-script-gd2.md | 2026-12-04*
