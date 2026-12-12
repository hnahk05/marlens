# Phần báo cáo: Backend, cơ sở dữ liệu và API

**Người viết:** TV2 (Backend) · **Cập nhật:** 12/12/2026 · **Nền mã:** `develop` @ `4245397`

> Phần này dành để TV5 ghép vào báo cáo cuối, thay cho mục 3.3–3.4 của bản GĐ4. Các phần đã có ở chỗ khác chỉ được dẫn tới, không chép lại: hướng dẫn cài từng bước ở `backend/README.md` (Chương 5 của báo cáo), công thức MPI ở `docs/mpi.md` (TV4), hợp đồng API đầy đủ ở `docs/api.md`. Mọi số liệu dưới đây đo trên mã và dữ liệu thật của nhóm.

## 1. Vai trò của backend

Backend nằm giữa giao diện web và cơ sở dữ liệu không gian, làm bốn việc:

1. Lưu dữ liệu địa lý và thống kê (34 tỉnh, 126 xã/phường Hà Nội, 6.998 điểm POI) trong PostgreSQL/PostGIS.
2. Trả ranh giới hành chính dạng GeoJSON đã đơn giản hóa, đủ nhẹ để vẽ trên WeMap.
3. Tính các chỉ tiêu không gian: số điểm bán trong xã, khoảng cách tới bưu cục gần nhất, số đối thủ theo ngành.
4. Phục vụ chức năng hỗ trợ quyết định: gọi module MPI của TV4 để xếp hạng, và so sánh 2–3 khu vực.

Các dịch vụ WeMap (nền bản đồ, WeGeocoder, WeRouting) được trình duyệt gọi trực tiếp bằng token của nhóm. Backend không giữ token này.

## 2. Công nghệ và lý do chọn

| Thành phần | Công nghệ | Lý do |
| --- | --- | --- |
| CSDL | PostgreSQL 16 + PostGIS 3.4, extension `unaccent` | PostGIS có sẵn kiểu hình học, chỉ mục không gian GIST, phép tính khoảng cách trên mặt cầu và hàm xuất GeoJSON. `unaccent` cho phép tìm tiếng Việt không dấu ngay trong SQL. |
| Chạy CSDL | Docker Compose, image `postgis/postgis:16-3.4` | Cả nhóm và máy demo dùng đúng một phiên bản; không phải cài PostgreSQL vào máy. |
| Web framework | FastAPI + Uvicorn | Tự sinh tài liệu OpenAPI tại `/docs` (frontend tra cứu, thầy chấm thử trực tiếp được). Pydantic kiểm tra tham số và trả lỗi 422 đồng nhất. |
| Truy cập CSDL | psycopg 3, SQL viết tay, không dùng ORM | Hầu hết logic là hàm không gian của PostGIS (`ST_Intersects`, `ST_Distance`, toán tử `<->`...), viết SQL trực tiếp rõ và nhanh hơn qua ORM. Mọi giá trị đều truyền bằng tham số (`%(ten)s`), không ghép chuỗi. |
| Tính toán MPI | pandas, numpy (module `app/mpi/` của TV4) | Chuẩn hóa min–max và xếp hạng trên bảng chỉ tiêu. |
| Kiểm thử, chất lượng mã | pytest, httpx (`TestClient`), ruff | Test gọi API thật trên CSDL thật; ruff kiểm tra quy tắc mã. |

Phiên bản các gói Python được ghim trong `backend/requirements.txt` (bản đã kiểm thử ở GĐ4), để máy mới cài ra đúng bản như máy demo.

## 3. Kiến trúc backend

### 3.1 Cấu trúc mã nguồn

```
backend/
├── app/
│   ├── main.py            tạo ứng dụng FastAPI, CORS, gắn 8 router dưới tiền tố /api
│   ├── db.py              get_conn(): mở kết nối psycopg từ biến DATABASE_URL
│   ├── routers/           mỗi file một nhóm endpoint
│   │   ├── provinces.py   danh sách tỉnh, xã
│   │   ├── geo.py         GeoJSON ranh giới
│   │   ├── statistics.py  chỉ tiêu một đơn vị hành chính
│   │   ├── search.py      tìm kiếm, lọc
│   │   ├── pois.py        điểm bán (POI)
│   │   ├── sources.py     nguồn dữ liệu
│   │   ├── mpi.py         danh mục ngành, xếp hạng MPI
│   │   └── compare.py     so sánh 2–3 khu vực
│   └── mpi/               module MPI (TV4): indicators.py, mpi.py, nganh.json
├── sql/
│   ├── schema.sql         bảng và chỉ mục không gian
│   ├── seed.sql           dữ liệu demo cố định (sinh tự động)
│   └── views.sql          2 VIEW chỉ tiêu và 2 chỉ mục bổ sung
├── tools/tao_seed.py      sinh lại seed.sql từ CSDL
└── tests/                 8 file, 147 test
```

Toàn bộ backend khoảng 1.100 dòng Python và SQL. Mỗi router độc lập, chỉ dùng chung `get_conn()` và vài hàm nhỏ (`tinh_ton_tai`, `chi_tieu`). Nhờ vậy các thành viên làm song song mà ít đụng file của nhau.

### 3.2 Luồng xử lý một yêu cầu

```
Trình duyệt ──HTTP──▶ FastAPI: kiểm tra tham số (Pydantic) ──sai──▶ 422
                         │ đúng
                         ▼
                      Router: mở kết nối, chạy SQL có tham số
                         │
                         ▼
                      PostGIS: lọc bằng chỉ mục GIST/B-tree, tính hình học,
                               dựng sẵn GeoJSON khi cần
                         │
                         ▼
                      Router: ghép kết quả (MPI: gọi module TV4),
                              mã không có ─▶ 404, thiếu dữ liệu ─▶ 409
                         │
                         ▼
Trình duyệt ◀──JSON / GeoJSON (UTF-8)──
```

Nguyên tắc chung là **để PostGIS làm phần nặng**. Ví dụ, với `/api/geo/*`, PostgreSQL dựng toàn bộ chuỗi GeoJSON (`json_build_object`, `ST_AsGeoJSON`), còn backend trả nguyên chuỗi đó, không parse rồi mã hóa lại trong Python.

### 3.3 Quy ước dữ liệu

Các quy ước này áp dụng cho mọi endpoint và được ghi thành "hợp đồng API" (`docs/api.md`), để TV3 và TV4 làm giao diện song song từ GĐ1:

- **Mã hành chính là chuỗi:** tỉnh 2 ký tự (Hà Nội là `"01"`), xã 5 ký tự. Lưu kiểu số thì mất số 0 ở đầu.
- **Thiếu dữ liệu trả `null`, không bao giờ điền 0.** Với bài toán chọn địa điểm, "không có điểm bán" và "chưa có số liệu" là hai chuyện khác nhau.
- **Mỗi chỉ tiêu đi kèm nguồn và kỳ số liệu:** `{ma_chi_tieu, gia_tri, don_vi, ky, nguon, loai_du_lieu}`.
- **Tọa độ** là WGS 84 (EPSG:4326), thứ tự `[kinh độ, vĩ độ]`, như GeoJSON và WeMap. Tên trường viết tiếng Việt không dấu, dạng snake_case.

## 4. Cơ sở dữ liệu

### 4.1 Mô hình dữ liệu

```
tinh (34)                          xa_phuong (126, Hà Nội)
──────────────────────            ─────────────────────────────
ma_tinh  CHAR(2)  PK  ◀────────── ma_tinh  CHAR(2)  FK
ten, loai                          ma_xa    CHAR(5)  PK  ◀──┐
dien_tich_km2, dan_so              ten, loai                 │ gán bằng ST_Within
ky, nguon                          dien_tich_km2, dan_so     │ khi nạp dữ liệu
geom  MultiPolygon 4326            ky, nguon                 │
                                   geom  MultiPolygon 4326   │
                                                             │
poi (6.998)                        nguon_du_lieu (5)         │
──────────────────────            ─────────────────────     │
id  SERIAL PK                      lop, nguon, ky, ghi_chu   │
ten, loai (10 mã)                                            │
ma_xa  CHAR(5)  ─────────────────────────────────────────────┘
geom  Point 4326
```

| Bảng | Nội dung | Số dòng | Dung lượng |
| --- | --- | ---: | ---: |
| `tinh` | Ranh giới 34 tỉnh/thành sau sắp xếp 2025, dân số, diện tích | 34 | 1,6 MB |
| `xa_phuong` | Ranh giới 126 xã/phường Hà Nội, dân số, diện tích | 126 | 2,5 MB |
| `poi` | Điểm bán lẻ, bưu cục và cửa hàng theo ngành từ OpenStreetMap (10 mã `loai`: `an_uong, tien_loi, thoi_trang, sieu_thi, dien_tu, cho, buu_cuc, nha_cua, my_pham, tttm`) | 6.998 | 1,3 MB |
| `nguon_du_lieu` | Nguồn, kỳ và ghi chú chất lượng của từng lớp dữ liệu | 5 | — |

Một số lựa chọn thiết kế:

- **Dân số và diện tích lưu thành cột của bảng hành chính**, không tách thành bảng chỉ tiêu dạng dài. MVP chỉ có hai chỉ tiêu quan sát, nên cách này đơn giản và truy vấn nhanh hơn. Mật độ không lưu mà tính khi truy vấn (`dan_so / NULLIF(dien_tich_km2, 0)`), để không bao giờ lệch với hai cột gốc.
- **`poi.ma_xa` được tính một lần lúc nạp dữ liệu** (`ST_Within(điểm, ranh giới xã)`), không tính lại mỗi lần truy vấn. Đếm POI theo xã nhờ vậy chỉ còn là phép lọc B-tree.
- **Hình học dùng kiểu `MultiPolygon` thống nhất,** vì nhiều tỉnh có đảo, và Đà Nẵng, Khánh Hòa còn gồm Hoàng Sa, Trường Sa.

### 4.2 VIEW chỉ tiêu

Hai VIEW trong `views.sql` gom các phép tính không gian mà cả API và module MPI cùng cần, để hai nơi luôn ra cùng một con số:

| VIEW | Cột | Cách tính |
| --- | --- | --- |
| `poi_dem` | `ma_xa, loai, so_luong` | Đếm POI theo từng cặp (xã, loại). `CROSS JOIN` mọi loại đã nạp với mọi xã, nên xã không có điểm nào vẫn có dòng `so_luong = 0` **tường minh** (1.260 dòng = 126 × 10). Module MPI dựa vào điều này để phân biệt "0 điểm" với "chưa nạp loại đó". |
| `chi_tieu_xa` | `ma_xa, so_diem_ban, khoang_cach_buu_cuc` | `so_diem_ban` = số chợ, siêu thị, TTTM, cửa hàng tiện lợi trong xã; là `NULL` nếu chưa nạp POI. `khoang_cach_buu_cuc` = km từ một điểm nằm trong xã (`ST_PointOnSurface`, luôn nằm trong ranh giới, khác `ST_Centroid` có thể rơi ra ngoài xã hình lõm) tới bưu cục gần nhất. Toán tử `<->` chọn bưu cục gần nhất qua chỉ mục, rồi `ST_Distance` trên kiểu `geography` tính khoảng cách thật theo mét trên mặt cầu. |

### 4.3 Chỉ mục

| Chỉ mục | Loại | Phục vụ |
| --- | --- | --- |
| `tinh`, `xa_phuong`, `poi` (`geom`) | GIST | Lọc theo khung nhìn (`/api/pois?bbox=`), phép không gian |
| `poi_ma_xa_loai_idx (ma_xa, loai)` | B-tree | Đếm POI theo xã và loại (VIEW, `/api/filter`) |
| `poi_buu_cuc_geom_idx` (`geom`, chỉ các dòng `loai = 'buu_cuc'`) | GIST một phần | Tìm bưu cục gần nhất: chỉ duyệt 108 bưu cục, không lướt qua gần 7.000 POI khác |

Hai chỉ mục cuối được thêm ở GĐ4 sau khi đo bằng `EXPLAIN ANALYZE` (mục 6).

### 4.4 Khởi tạo và dữ liệu demo cố định

Khi Docker tạo volume mới, image PostGIS tự chạy các file trong `backend/sql/` theo thứ tự tên:

1. `schema.sql`: bật extension `postgis`, `unaccent`; tạo bảng và chỉ mục không gian.
2. `seed.sql` (5,2 MB): nạp toàn bộ dữ liệu demo bằng lệnh `COPY`, mất khoảng 5 giây.
3. `views.sql`: tạo VIEW và chỉ mục bổ sung. Có thể chạy lại bất cứ lúc nào mà không mất dữ liệu (`CREATE OR REPLACE`, `IF NOT EXISTS`).

`seed.sql` được sinh tự động bằng `tools/tao_seed.py` từ CSDL đã nạp qua `scripts/load_data.py` (TV1). Hình học ghi dạng văn bản EWKT với 6 chữ số thập phân (khoảng 0,1 m), bằng độ chính xác của dữ liệu nguồn. Nhờ vậy file nhỏ hơn bản dump nhị phân (7,8 MB) mà không mất thông tin: so mã băm md5 của từng bảng giữa CSDL gốc và CSDL dựng từ seed thì trùng khớp hoàn toàn. Seed giúp máy mới hoặc máy demo không cần chạy script xử lý dữ liệu; làm lại CSDL chỉ cần `docker compose down -v` rồi `docker compose up -d`.

## 5. API

### 5.1 Danh sách endpoint

13 endpoint, cùng tiền tố `/api`. Tài liệu tương tác ở `http://localhost:8000/docs`, hợp đồng và ví dụ ở `docs/api.md`.

| Nhóm | Endpoint | Chức năng |
| --- | --- | --- |
| Hệ thống | `GET /api/health` | Kiểm tra dịch vụ |
| Hành chính | `GET /api/provinces` · `GET /api/provinces/{ma_tinh}/wards` | Danh sách tỉnh, xã kèm dân số, diện tích, mật độ |
| Bản đồ | `GET /api/geo/provinces` · `GET /api/geo/wards?ma_tinh=` | GeoJSON ranh giới đã đơn giản hóa |
| Thống kê | `GET /api/statistics/{ma}` | Chỉ tiêu của một tỉnh hoặc xã, kèm nguồn và kỳ |
| Tìm kiếm | `GET /api/search?q=` · `GET /api/filter` | Tìm theo tên (không dấu); lọc xã theo dân số, mật độ, loại, "chưa có bưu cục" |
| Điểm bán | `GET /api/pois?bbox=&loai=` | GeoJSON điểm POI trong khung nhìn |
| Nguồn | `GET /api/sources` | Nguồn và kỳ của 5 lớp dữ liệu |
| Quyết định | `GET /api/nganh` · `POST /api/mpi` · `GET /api/compare?ma=&nganh=` | 6 ngành và trọng số mặc định; xếp hạng MPI kèm GeoJSON tô màu; so sánh 2–3 khu vực |

### 5.2 Mã lỗi

| Mã | Khi nào | Ví dụ |
| --- | --- | --- |
| 422 | Tham số sai định dạng hoặc giá trị không hợp lệ | `ma_tinh=1`; từ khóa dưới 2 ký tự; `bbox` không đủ 4 số; trọng số âm hoặc tổng bằng 0; ngành không có; so sánh 1 hoặc 4 mã, trùng mã, khác cấp |
| 404 | Mã đúng định dạng nhưng không có trong CSDL | `/api/statistics/99999` |
| 409 | Yêu cầu hợp lệ nhưng dữ liệu cần thiết chưa có | MPI cho tỉnh chưa có dữ liệu cấp xã; lọc "chưa có bưu cục" khi chưa nạp bưu cục (tránh kết luận sai rằng mọi xã đều chưa có) |

Mọi lỗi trả `{"detail": "..."}` bằng tiếng Việt, để giao diện hiện thẳng cho người dùng.

### 5.3 Các kỹ thuật xử lý chính

- **Đơn giản hóa ranh giới** (`/api/geo/*`, `POST /api/mpi`): `ST_SimplifyPreserveTopology` với sai số 0,005° (khoảng 500 m) cho tỉnh và 0,0001° (khoảng 10 m) cho xã. Phép này giữ đúng quan hệ kề nhau, nên bản đồ không bị hở hay chồng ranh giới. Kết quả: 34 tỉnh còn 206 kB, 126 xã Hà Nội còn 451 kB. Bản gốc của xã là 3 MB.
- **Tìm kiếm tiếng Việt không dấu** (`/api/search`): so khớp `unaccent(lower(ten)) LIKE '%từ khóa%'`, nên "ba dinh", "Ba Đình", "BA ĐÌNH" cho cùng kết quả. Ký tự đặc biệt của `LIKE` (`%`, `_`) trong từ khóa được escape. Kết quả sắp theo: tên bắt đầu bằng từ khóa trước, tỉnh trước xã. Mỗi kết quả kèm `bbox` để bản đồ bay tới; `bbox` lấy theo mảnh đất liền lớn nhất (`ST_Dump`), nên tìm "Đà Nẵng" không bị kéo ra Hoàng Sa.
- **Điểm bán theo khung nhìn** (`/api/pois`): lọc bằng `ST_Intersects(geom, ST_MakeEnvelope(...))` trên chỉ mục GIST. Frontend gọi lại sau mỗi lần kéo hoặc zoom bản đồ.
- **Xếp hạng MPI** (`POST /api/mpi`): backend kiểm tra tỉnh, gọi `tinh_mpi_theo_nganh()` của TV4, rồi ghép điểm MPI vào ranh giới từng xã. Kết quả là một phản hồi dùng cho cả bảng xếp hạng lẫn lớp tô màu bản đồ. Lỗi trọng số từ module MPI được chuyển thành 422.
- **So sánh khu vực** (`/api/compare`): một truy vấn lấy chỉ tiêu, điểm đại diện `tam` và bưu cục gần nhất của 2–3 khu vực. Nếu có `nganh`, backend tính MPI một lần cho mỗi tỉnh liên quan rồi lấy hạng của từng khu vực trong bảng xếp hạng toàn tỉnh, nên số liệu khớp đúng màn hình Phân tích. Tọa độ `tam` và bưu cục được trả kèm để trình duyệt gọi WeRouting vẽ đường đi; khoảng cách dùng cùng cách tính với VIEW `chi_tieu_xa`.

## 6. Hiệu năng

Mục tiêu GĐ4 là mọi API phản hồi dưới 1 giây. Kết quả đo trên máy của nhóm (CSDL Docker cục bộ, trung vị các lần gọi sau lần đầu):

| Endpoint | Kích thước | Thời gian |
| --- | ---: | ---: |
| `/api/provinces`, `/api/statistics/{ma}`, `/api/search`, `/api/sources`, `/api/nganh` | ≤ 4 kB | 10–60 ms |
| `/api/filter` (lọc "chưa có bưu cục") | 6 kB | 70 ms |
| `/api/pois` (toàn bộ 6.998 điểm) | 1,1 MB | 90 ms |
| `/api/geo/provinces` | 206 kB | 140–270 ms |
| `/api/geo/wards?ma_tinh=01` | 451 kB | 230–330 ms |
| `POST /api/mpi` (Hà Nội, 126 xã) | 472 kB | **150 ms** (trước tối ưu: 1.500 ms) |
| `/api/compare` (3 xã, có ngành) | 5 kB | 170–190 ms |

TV5 đo độc lập trong biên bản kiểm thử GĐ4 và ra số tương tự: chậm nhất là `/api/geo/wards` với 228 ms.

`POST /api/mpi` ban đầu mất 1,5 giây. Đo từng bước rồi xử lý từng chỗ:

1. **VIEW `chi_tieu_xa` mất 531 ms.** `EXPLAIN ANALYZE` cho thấy hai nguyên nhân: mỗi xã phải quét cả bảng `poi` để đếm điểm bán, và phép tìm bưu cục gần nhất lướt qua mọi loại POI. Thêm `poi_ma_xa_loai_idx` và chỉ mục GIST một phần cho bưu cục đưa VIEW xuống **26 ms**, không phải sửa câu SQL.
2. **Đơn giản hóa 126 ranh giới xã mất khoảng 200 ms mỗi lần.** Ranh giới không đổi khi ứng dụng chạy, nên kết quả được giữ trong bộ nhớ backend sau lần tính đầu.
3. **Python mã hóa lại khoảng 470 kB tọa độ thành JSON mất khoảng 600 ms.** Backend giữ hình học ở dạng chuỗi GeoJSON do PostGIS sinh ra rồi ghép thẳng vào phản hồi.

Sau tối ưu, lần gọi đầu tiên sau khi bật backend mất khoảng 560 ms (vì phải nạp bộ nhớ đệm); các lần sau khoảng 150 ms.

## 7. Kiểm thử

### 7.1 Kiểm thử tự động

147 test pytest gọi API qua `TestClient` của FastAPI, chạy trên CSDL thật:

| File | Số test | Nội dung | Người viết |
| --- | ---: | --- | --- |
| `test_api.py` | 16 | API GĐ2: tỉnh, xã, GeoJSON, thống kê | TV2 |
| `test_api_gd3.py` | 41 | Tìm kiếm có/không dấu, lọc, POI, nguồn, ngành, MPI, các trường hợp 404/409/422 | TV2, TV5 bổ sung |
| `test_api_gd4.py` | 23 | `/api/compare` (đối chiếu với `/api/statistics`, VIEW, `POST /api/mpi`), chỉ mục, thời gian dưới 1 s | TV2 |
| `test_tich_hop_gd3.py` | 10 | Tích hợp dữ liệu TV1 – CSDL – API | TV5 |
| `test_mpi.py`, `test_mpi_theo_nganh.py`, `test_indicators.py`, `test_do_nhay.py` | 57 | Module MPI: chuẩn hóa, trọng số, độ nhạy | TV4 |

Test cần CSDL sẽ tự **bỏ qua** (không báo lỗi giả) khi CSDL chưa chạy hoặc chưa có dữ liệu. Nhiều test đối chiếu chéo thay vì chỉ kiểm tra mã 200. Ví dụ: MPI và hạng trong `/api/compare` phải trùng `POST /api/mpi`; số đối thủ phải trùng VIEW `poi_dem`; kết quả tìm "ba dinh" phải trùng "Ba Đình".

Kết quả ngày 12/12/2026 trên `develop` @ `4245397`: **147/147 đạt**, `ruff check` sạch.

### 7.2 Kiểm thử cài đặt từ đầu

- **10/12:** dựng một container PostGIS tạm với volume trống, chỉ từ thư mục `backend/sql`. CSDL tự có đủ 34 / 126 / 6.998 / 5 dòng cùng 2 VIEW, và 147/147 test đạt trên CSDL đó.
- **12/12:** giả lập máy mới trên chính máy nhóm. Clone repo từ GitHub vào thư mục trống, dựng CSDL bằng container và volume riêng, tạo môi trường Python mới (cài gói mất 47 giây), chạy test (147/147), cài và build frontend (`npm ci`, `npm run build`, không lỗi).
  - Buổi thử này phát hiện việc cài mới kéo về phiên bản gói khác máy nhóm (FastAPI 0.168 so với 0.165).
  - Nhóm đã ghim phiên bản trong `requirements.txt` để bản demo không thay đổi theo thời gian.
- **Trên máy một thành viên khác** theo checklist `backend/kiem-thu-may-sach.md`: *(TV2 điền kết quả sau buổi thử: ngày, thời gian cài, số lỗi theo mức độ, cách sửa)*.

## 8. Bảo mật và vận hành

- **Truy vấn có tham số:** mọi giá trị người dùng nhập đều truyền qua tham số của psycopg, không ghép vào chuỗi SQL, nên tránh được SQL injection. Tham số còn được kiểm tra định dạng trước khi chạm CSDL (mã tỉnh `^\d{2}$`, `bbox` 4 số trong khoảng hợp lệ, `limit` 1–50).
- **Cấu hình qua biến môi trường:** `DATABASE_URL` và `CORS_ORIGINS` đặt trong `backend/.env`, không commit. CORS chỉ cho phép địa chỉ frontend (mặc định `http://localhost:5173`).
- **Không giữ bí mật:** backend không cần token WeMap hay khóa dịch vụ nào.
- **Chỉ đọc:** API không có thao tác ghi; dữ liệu chỉ thay đổi qua `seed.sql` hoặc script nạp của TV1.

## 9. Hạn chế và hướng phát triển

| Hạn chế | Ảnh hưởng | Hướng phát triển |
| --- | --- | --- |
| Dữ liệu cấp xã mới có Hà Nội | MPI, lọc, so sánh cấp xã chỉ dùng được cho Hà Nội; tỉnh khác trả danh sách rỗng hoặc 409 | Nạp thêm tỉnh: schema và API đã thiết kế theo `ma_tinh`, không phải sửa mã |
| Khoảng cách tới bưu cục tính theo đường chim bay | Ở xã ngoại thành, đường đi thực tế có thể dài hơn nhiều | Tính sẵn thời gian di chuyển bằng WeRouting cho 126 xã và lưu vào CSDL (hiện WeRouting chỉ được gọi để hiển thị) |
| Mỗi yêu cầu mở một kết nối CSDL mới (~30 ms) | Không đáng kể với một người dùng demo; sẽ thành nút thắt khi nhiều người truy cập | Dùng connection pool (`psycopg_pool`) |
| Hình học xã được giữ trong bộ nhớ backend | Sau khi nạp lại ranh giới phải khởi động lại backend | Xóa bộ nhớ đệm theo phiên bản dữ liệu, hoặc lưu sẵn cột hình học đã đơn giản hóa trong CSDL |
| Dữ liệu POI từ OpenStreetMap không đầy đủ | Một số ngành ít điểm ở ngoại thành (mỹ phẩm có ở 21/126 xã, nhà cửa ở 28/126 xã). Ghi chú này hiện trong `/api/sources` | Bổ sung nguồn POI thương mại hoặc khảo sát thực địa |
| Không có xác thực người dùng và giới hạn tần suất | Chấp nhận được với bản demo chạy cục bộ | Thêm xác thực và rate limit trước khi đưa lên Internet |
