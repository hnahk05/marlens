# Hợp đồng API v1

Người giữ: TV2. Đổi hợp đồng phải báo TV3, TV4 và sửa file này trong cùng PR.

- Mọi đường dẫn bắt đầu bằng `/api`, trả JSON UTF-8. Tài liệu tự sinh: http://localhost:8000/docs
- Lỗi trả mã HTTP kèm `{"detail": "..."}` (mặc định của FastAPI).
- Mã hành chính là **chuỗi**: `ma_tinh` 2 ký tự (Hà Nội là `"01"`), `ma_xa` 5 ký tự.
- Thiếu dữ liệu: `null`, không bao giờ điền 0. Số liệu mô phỏng: `loai_du_lieu = "mo_phong"`.
- Tọa độ WGS 84, thứ tự `[kinh độ, vĩ độ]`. Đơn vị: km², người/km², km, phút.
- Khi API chưa xong, TV3 dùng JSON giả đúng dạng này trong `frontend/public/mock/`.

## Danh sách endpoint

| Phương thức | Đường dẫn | Tham số | Trả về | Có từ |
| --- | --- | --- | --- | --- |
| GET | `/api/health` | – | `{"status": "ok"}` | GĐ1 |
| GET | `/api/provinces` | – | Danh sách tỉnh: `ma_tinh, ten, loai, dien_tich_km2, dan_so, mat_do` | GĐ2 |
| GET | `/api/provinces/{ma_tinh}/wards` | – | Danh sách xã: `ma_xa, ten, loai, ma_tinh, dien_tich_km2, dan_so, mat_do` | GĐ2 |
| GET | `/api/geo/provinces` | – | GeoJSON FeatureCollection, properties như `/api/provinces` | GĐ2 |
| GET | `/api/geo/wards` | `ma_tinh` (bắt buộc) | GeoJSON xã/phường của tỉnh | GĐ2 |
| GET | `/api/statistics/{ma}` | mã tỉnh hoặc mã xã | `ma, cap ("tinh"\|"xa"), ten, chi_tieu: [{ma_chi_tieu, ten, gia_tri, don_vi, ky, nguon, loai_du_lieu}]` | GĐ2 |
| GET | `/api/search` | `q` (≥ 2 ký tự), `limit` = 10 | `[{ma, cap, ten, ma_tinh, ten_tinh, bbox: [minLng, minLat, maxLng, maxLat]}]` | GĐ3 |
| GET | `/api/filter` | `ma_tinh, loai, dan_so_min, mat_do_min, chua_co_buu_cuc` | `[{ma, ten, loai, dan_so, mat_do}]` | GĐ3 |
| GET | `/api/pois` | `bbox`, `loai` (`cho, buu_cuc, my_pham, an_uong, ...`) | GeoJSON điểm, properties `id, ten, loai` | GĐ3 |
| GET | `/api/sources` | – | `[{lop, nguon, ky, ghi_chu}]` | GĐ3 |
| GET | `/api/nganh` | – | `[{ma_nganh, ten, trong_so_mac_dinh}]` | GĐ3 |
| POST | `/api/mpi` | body JSON có `nganh` | `trong_so_da_chuan_hoa, xep_hang, geojson` | GĐ3 bản đầu, GĐ4 đủ |
| GET | `/api/compare` | `ma` = 2–3 mã, cách nhau dấu phẩy | Thống kê và MPI từng khu vực | GĐ4 |

Trọng số gửi lên `/api/mpi` phải ≥ 0 và tổng > 0, nếu không trả 422. Mã không tồn tại trả 404.

## Trạng thái (cập nhật GĐ3, 05/12)

Đã chạy với dữ liệu thật (34 tỉnh, 126 xã/phường Hà Nội, 6.998 POI Hà Nội): `/api/health`, `/api/provinces`, `/api/provinces/{ma_tinh}/wards`, `/api/geo/provinces`, `/api/geo/wards`, `/api/statistics/{ma}`, `/api/search`, `/api/filter`, `/api/pois`, `/api/sources`, `/api/nganh`, `POST /api/mpi` (đủ dạng ở Ví dụ 2). `/api/compare` làm ở GĐ4.

CSDL cần thêm hai VIEW `poi_dem` và `chi_tieu_xa` (`backend/sql/views.sql`). Máy đã có CSDL từ trước chạy một lần: `docker compose exec -T db psql -U marlens -d marlens < backend/sql/views.sql`.

Ghi chú cho GĐ3:

- `/api/search`: `q` cắt khoảng trắng hai đầu rồi cần ≥ 2 ký tự (không thì 422), `limit` 1–50. So khớp không phân biệt dấu và hoa thường ("ba dinh" = "Ba Đình"). Tên bắt đầu bằng từ khóa xếp trước, tỉnh xếp trước xã. Kết quả cấp tỉnh có `ten_tinh = null` và `ma_tinh = ma`; kết quả cấp xã có `ma_tinh` của tỉnh chứa xã (thêm 07/12, BUG-G3-07). `bbox` lấy theo mảnh đất liền lớn nhất, nên Đà Nẵng và Khánh Hòa không bị kéo ra Hoàng Sa, Trường Sa.
- `/api/filter`: mọi tham số đều tùy chọn; `loai` = `Phường` hoặc `Xã` (giá trị khác trả 422; thêm 07/12 cho tiêu chí "phường trên 30.000 dân", BUG-G3-01); không truyền `ma_tinh` thì lọc mọi tỉnh có dữ liệu xã. Xã thiếu dân số hoặc diện tích không qua bộ lọc dân số/mật độ. Xếp theo mật độ giảm dần. `chua_co_buu_cuc=true` nghĩa là không có bưu cục nằm trong ranh giới xã; nếu chưa nạp bưu cục nào thì trả 409 thay vì coi mọi xã là "chưa có".
- `/api/pois`: `bbox` = `minLng,minLat,maxLng,maxLat`; `loai` = một hoặc nhiều mã cách nhau dấu phẩy. Sai bbox hoặc mã loại không có trong dữ liệu trả 422 (kèm danh sách loại hợp lệ). Mã loại hiện có: `an_uong, tien_loi, thoi_trang, sieu_thi, dien_tu, cho, buu_cuc, nha_cua, my_pham, tttm`. `ten` là `null` khi OSM không có tên. Trả `application/geo+json`.
- `/api/nganh`: đọc `backend/app/mpi/nganh.json` (TV4 giữ).
- `POST /api/mpi`: `ma_tinh` mặc định `"01"`. Trọng số âm, tất cả bằng 0 hoặc mã chỉ tiêu lạ, ngành không có: 422. Tỉnh không có: 404. Tỉnh có nhưng chưa có dữ liệu cấp xã: 409. `geojson` là FeatureCollection xã/phường của tỉnh với properties `ma_xa, ten, ma_tinh, mpi, hang` (`mpi`, `hang` là `null` nếu thiếu chỉ tiêu), cùng mức đơn giản hóa với `/api/geo/wards`.

Ghi chú cho frontend:

- `ma_tinh` sai định dạng (không phải 2 chữ số, ví dụ `1`) trả **422**; đúng định dạng nhưng không có trong CSDL (ví dụ `99`) trả **404**.
- Tỉnh có trong CSDL nhưng chưa có dữ liệu cấp xã (mọi tỉnh trừ Hà Nội) thì `/wards` và `/geo/wards` trả danh sách rỗng / FeatureCollection rỗng, không phải 404.
- `/api/geo/*` trả `Content-Type: application/geo+json`, đọc bằng `res.json()` hoặc truyền thẳng URL vào source của WeMap. Hình học luôn là `MultiPolygon`, đã đơn giản hóa (tỉnh ~500 m, khoảng 200 kB; xã ~10 m, khoảng 450 kB cho Hà Nội).
- `properties` của `/api/geo/provinces`: `ma_tinh, ten, loai, dien_tich_km2, dan_so, mat_do`. Của `/api/geo/wards`: `ma_xa, ten, loai, ma_tinh, dien_tich_km2, dan_so, mat_do, mpi` (`mpi` là `null` cho tới khi có lớp MPI).
- `/api/statistics/{ma}`: mã 2 ký tự là tỉnh, 5 ký tự là xã. Hiện có 3 chỉ tiêu `dan_so`, `dien_tich_km2`, `mat_do`; chỉ tiêu thiếu giá trị thì `gia_tri`, `ky`, `nguon`, `loai_du_lieu` đều `null`.

## Ví dụ 1: một Feature trong `/api/geo/wards`

```json
{"type": "Feature",
 "geometry": {"type": "MultiPolygon", "coordinates": [...]},
 "properties": {"ma_xa": "00004", "ten": "Phường A", "ma_tinh": "01",
                "dan_so": 48200, "mat_do": 12400.5, "mpi": null}}
```

## Ví dụ 2: `POST /api/mpi`

Gửi lên (bỏ trống `trong_so` thì dùng trọng số mặc định của ngành):

```json
{"ma_tinh": "01", "nganh": "my_pham",
 "trong_so": {"dan_so": 3, "mat_do": 2, "so_diem_ban": 2,
              "khoang_cach_buu_cuc": 1.5, "so_doi_thu": 1.5}}
```

Nhận về (trọng số đã chia lại để tổng = 1):

```json
{"trong_so_da_chuan_hoa": {"dan_so": 0.3, "mat_do": 0.2, "so_diem_ban": 0.2,
                           "khoang_cach_buu_cuc": 0.15, "so_doi_thu": 0.15},
 "xep_hang": [
   {"ma": "00004", "ten": "Phường A", "mpi": 81.75, "hang": 1,
    "thanh_phan": {"dan_so": 0.9, "mat_do": 0.8}, "thieu_du_lieu": []}],
 "geojson": {"type": "FeatureCollection", "features": []}}
```

## Ví dụ 3: `GET /api/statistics/{ma}`

Kết quả thật của `GET /api/statistics/00004`:

```json
{"ma": "00004", "cap": "xa", "ten": "Ba Đình",
 "chi_tieu": [
   {"ma_chi_tieu": "dan_so", "ten": "Dân số", "gia_tri": 65023, "don_vi": "người",
    "ky": "2025", "nguon": "Nghị quyết 1656/NQ-UBTVQH15", "loai_du_lieu": "quan_sat"},
   {"ma_chi_tieu": "dien_tich_km2", "ten": "Diện tích", "gia_tri": 2.97, "don_vi": "km²",
    "ky": "2025", "nguon": "Nghị quyết 1656/NQ-UBTVQH15", "loai_du_lieu": "quan_sat"},
   {"ma_chi_tieu": "mat_do", "ten": "Mật độ dân số", "gia_tri": 21893.3, "don_vi": "người/km²",
    "ky": "2025", "nguon": "Tính từ dân số và diện tích (Nghị quyết 1656/NQ-UBTVQH15)",
    "loai_du_lieu": "quan_sat"}]}
```

Chỉ tiêu chưa có dữ liệu có dạng `{"ma_chi_tieu": "so_diem_ban", ..., "gia_tri": null, "ky": null, "nguon": null, "loai_du_lieu": null}`.
