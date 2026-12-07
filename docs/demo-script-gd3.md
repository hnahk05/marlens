# Kịch bản demo và chốt mốc GĐ3

Chủ trì: TV5. Mục tiêu: demo đạt tiêu chí 1–4 của `docs/checklist.md`, sau đó merge `develop → main` và gắn tag `v0.3`.

## 1. Chuẩn bị (máy có token WeMap)

```powershell
git switch develop
git pull
docker compose up -d
Get-Content backend/sql/views.sql | docker compose exec -T db psql -U marlens -d marlens
$env:PYTHONIOENCODING = "utf-8"
python scripts/load_data.py
```

Terminal 2 (backend) và 3 (frontend) theo README. Kiểm tra nhanh:

```powershell
cd backend
python -m pytest tests -q
```

Kỳ vọng: 122 passed (khi đã merge nhánh `tv5`).

## 2. Kịch bản demo (~8 phút)

| # | Thao tác | Kết quả mong đợi | Tiêu chí |
|---|---|---|---|
| 1 | Mở http://localhost:5173 → Bản đồ | 34 tỉnh, menu 5 mục | 1 |
| 2 | Chọn Hà Nội, bấm phường Ba Đình | Zoom, 126 xã/phường, popup tên/mã/dân số/mật độ, bảng thông tin có nguồn + kỳ, biểu đồ so với TB tỉnh | 1 |
| 3 | Lớp: tô màu Mật độ, rồi Dân số | Thang màu + chú giải, xám cho vùng thiếu dữ liệu | GĐ3 |
| 4 | Bật lớp Điểm bán, zoom ≥ 11, lọc loại Mỹ phẩm, Bưu cục; tắt lớp ranh giới | Điểm màu theo loại, mỗi lớp ẩn/hiện độc lập | 2 |
| 5 | Tìm kiếm: gõ “ba dinh”, rồi “Ba Đình” | Cùng kết quả, bấm thì bay tới | 3 |
| 6 | Bấm “Tìm địa chỉ”, nhập một địa chỉ (WeGeocoder) | Bản đồ tới đúng vị trí | 3 |
| 7 | Lọc: “Phường trên 30.000 dân” → Lọc | Danh sách + viền cam (lưu ý BUG-G3-01: đang gồm cả xã) | GĐ3 |
| 8 | Mở Nguồn dữ liệu, gõ “dan so” | Dòng “Dân số và diện tích (126 xã/phường Hà Nội)”, nguồn NQ 1656, kỳ 2025 — khớp nguồn/kỳ đã ghi ở bước 2 | 4 |
| 9 | (API) `POST /api/mpi {"nganh":"my_pham"}` tại /docs | Trọng số tổng = 1, Bạch Mai hạng 1 | chuẩn bị GĐ4 |

Ghi biên bản lượt thử ở cuối `docs/checklist.md` (commit, trình duyệt, người thử, số tiêu chí đạt). Chụp ảnh vào `docs/screenshots/gd3/`.

## 3. Chốt mốc (chỉ làm khi nhóm đã duyệt PR `tv5 → develop` và demo đạt)

`main` đang lệch `develop` (BUG-G3-02), merge sẽ xung đột 8 file. Cách xử lý đề xuất: giữ bản của `develop`.

```powershell
git switch main
git pull
git merge --no-ff develop -m "Chốt GĐ3: merge develop vào main"
```

Khi báo xung đột, lấy bản `develop` cho 8 file và xóa 2 file cũ:

```powershell
git checkout --theirs analysis/do_nhay.md analysis/do_nhay.py backend/app/main.py backend/app/mpi/indicators.py backend/app/mpi/mpi.py backend/app/routers/search.py backend/tests/test_do_nhay.py backend/tests/test_mpi_theo_nganh.py
```

```powershell
git rm backend/app/mpi/nganh.py backend/app/routers/mpi_router.py
```

```powershell
git add -A; git commit --no-edit
```

Chạy lại `python -m pytest tests -q` trong `backend` và `npm run build` trong `frontend` trên `main`, rồi:

```powershell
git tag -a v0.3 -m "MarLens GĐ3: trực quan hóa, tìm kiếm, POI, nguồn dữ liệu"
git push origin main --follow-tags
```

Sau đó merge ngược `main → develop` để hai nhánh cùng gốc trước GĐ4.
