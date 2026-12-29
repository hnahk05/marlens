# Hợp đồng API v1

Người giữ: TV2. Đổi hợp đồng phải báo TV3, TV4 và sửa file này trong cùng PR.

- Mọi đường dẫn bắt đầu bằng `/api`, trả JSON UTF-8. Tài liệu tự sinh: http://localhost:8000/docs
- Lỗi trả mã HTTP kèm `{"detail": "..."}` (mặc định của FastAPI).
- Mã hành chính là **chuỗi**: `ma_tinh` 2 ký tự (Đà Nẵng là `"48"`), `ma_xa` 5 ký tự.
- Thiếu dữ liệu: `null`, không bao giờ điền 0. Số liệu mô phỏng: `loai_du_lieu = "mo_phong"`.
- Tọa độ WGS 84, thứ tự `[kinh độ, vĩ độ]`. Đơn vị: km², người/km², km, phút.
- Khi API chưa xong, TV3 dùng JSON giả đúng dạng này trong `frontend/public/mock/`.

## Danh sách endpoint

| Phương thức | Đường dẫn | Tham số | Trả về | Có từ |
| --- | --- | --- | --- | --- |
| GET | `/api/health` | – | `{"status": "ok"}` | GĐ1 |
| GET | `/api/provinces` | – | Danh sách tỉnh: `ma_tinh, ten, loai, dien_tich_km2, dan_so, mat_do` | GĐ2 |
| GET | `/api/provinces/{ma_tinh}/wards` | – | Danh sách xã: `ma_xa, ten, loai, ma_tinh, dien_tich_km2, dan_so, mat_do` | GĐ2 |
| GET | `/api/geo/provinces` | `ma_tinh` (tùy chọn) | GeoJSON FeatureCollection, properties như `/api/provinces` | GĐ2 |
| GET | `/api/geo/wards` | `ma_tinh` (bắt buộc) | GeoJSON xã/phường của tỉnh | GĐ2 |
| GET | `/api/statistics/{ma}` | mã tỉnh hoặc mã xã | `ma, cap ("tinh"\|"xa"), ten, chi_tieu: [{ma_chi_tieu, ten, gia_tri, don_vi, ky, nguon, loai_du_lieu}]`, `so_sanh` (cấp xã: `{ma_chi_tieu: {trung_vi, ty_le, hang, tong}}` so với các xã cùng tỉnh, trừ đặc khu; null với tỉnh) | GĐ2, `so_sanh` thêm sau |
| GET | `/api/search` | `q` (≥ 2 ký tự), `limit` = 10, `ma_tinh` (tùy chọn) | `[{ma, cap, ten, ma_tinh, ten_tinh, bbox: [minLng, minLat, maxLng, maxLat]}]` | GĐ3 |
| GET | `/api/filter` | `ma_tinh, loai, dan_so_min, mat_do_min, chua_co_buu_cuc` | `[{ma, ten, loai, dan_so, mat_do}]` | GĐ3 |
| GET | `/api/pois` | `bbox`, `loai` (`cho, buu_cuc, my_pham, an_uong, ...`) | GeoJSON điểm, properties `id, ten, loai` | GĐ3 |
| GET | `/api/sources` | – | `[{lop, nguon, ky, ghi_chu}]` | GĐ3 |
| GET | `/api/nganh` | – | `[{ma_nganh, ten, trong_so_mac_dinh}]` | GĐ3 |
| POST | `/api/mpi` | body JSON có `nganh` | `trong_so_da_chuan_hoa, xep_hang, geojson` | GĐ3 bản đầu, GĐ4 đủ |
| GET | `/api/compare` | `ma` = 2–3 mã cùng cấp, cách nhau dấu phẩy; `nganh` (tùy chọn) | `nganh, trong_so_da_chuan_hoa, khu_vuc: [{ma, cap, ten, ..., chi_tieu, tam, buu_cuc_gan_nhat, mpi, hang, ...}]` (Ví dụ 4) | GĐ4 |
| GET | `/api/search/places` | `q` (≥ 2 ký tự) | Đường, POI, công ty: `[{cap: "duong"\|"poi"\|"cong_ty", ten, dia_chi, ten_xa, ma_xa, bbox}]` | Đà Nẵng |
| GET | `/api/companies` | – | GeoJSON điểm, properties `id, ten, nhom, dia_chi, nguon, tin_cay, ma_xa` (`tin_cay` là `null` với điểm OpenStreetMap) | Đà Nẵng |
| GET | `/api/tiles/duong/{z}/{x}/{y}` | số ô bản đồ | Vector tile MVT, layer `duong`, thuộc tính `ten, loai, nhom`. Trục chính mọi mức zoom, đường phố từ z11, ngõ/kiệt từ z13 | Đà Nẵng |
| GET | `/api/thi-truong/tong-quan` | `ma_tinh` = 48 | Quy mô (`so_xa, dan_so, so_poi, so_cong_ty, km_duong`), `poi_theo_loai`, `cong_ty_theo_nhom`, `nhu_cau: [{nhom, tong_diem, tren_10k_dan, it_du_lieu}]`, `top_xa_poi` | Thị trường |
| GET | `/api/thi-truong/phan-cum` | `ma_tinh` = 48, `k` = 5 (2–8) | Phân cụm K-means: `cum: [{id, kieu, so_xa, dan_so, trung_vi, z}]`, `xa: [{ma_xa, ten, cum, ...đặc trưng}]`, `silhouette`, `danh_gia: [{k, inertia, silhouette}]` | Thị trường |
| GET | `/api/thi-truong/thieu-cung` | `nhom` (`mua_sam, an_uong, y_te, giao_duc, tai_chinh, thoi_trang, dien_tu, my_pham, nha_cua`), `ma_tinh`, `k` | `tong_diem, tren_10k_dan, it_du_lieu, muc_pho_bien, dem_muc`, `xa: [{ma_xa, ten, dan_so, cum, so_diem, ky_vong, tren_10k_dan, ty_le, khoang_trong, p, muc}]`, xếp theo `khoang_trong` giảm dần | Thị trường |
| GET | `/api/vung-phuc-vu` | `lng`, `lat` (bắt buộc), `phut` = 10 (1–30), `nganh` = `my_pham`, `ma_tinh` = 48 | Vùng đi xe tới được trong `phut` phút: `vung` (GeoJSON MultiPolygon), `dien_tich_km2`, `dan_so_uoc_tinh`, `xa_phuong: [{ma, ten, dan_so, ty_le, dan_so_uoc_tinh}]`, `doi_thu: {so_luong, theo_loai}`, `diem_doi_thu` (GeoJSON), `poi_theo_loai`, `diem_xuat_phat`, `cach_duong_m`, `gia_dinh` | GĐ6 |
| GET | `/api/doanh-nghiep` | `nhom` (mã nhóm công ty, cách nhau dấu phẩy; trống = tất cả), `ban_kinh_m` = 200 (50–2000), `toi_thieu` (3–100; trống = tự chọn), `ma_tinh` = 48 | `tong, tong_tat_ca, theo_nhom, trong_cum, toi_thieu, theo_xa: [{ma, ten, dan_so, dien_tich_km2, so_cong_ty, tren_10k_dan, tren_km2}]`, `cum` (GeoJSON đường bao cụm, properties `hang, so_cong_ty, nhom_chinh, ty_le_nhom_chinh, theo_nhom, ma_xa, ten_xa, tam, dien_tich_km2`) | GĐ6 |
| GET | `/api/goi` | – | Bảng giá: `goi: [{ma, ten, mo_ta, gia_thang, gia_nam, quyen}]`, `quyen: [{ma, ten, co_trong_demo}]`, `khuyen_mai`, `phuong_thuc` (đọc từ `app/saas/goi.json`) | TMĐT |
| GET | `/api/goi/tinh-tien` | `goi` (`pro`\|`doanh_nghiep`), `chu_ky` (`thang`\|`nam`), `ma_khuyen_mai` | `tam_tinh, giam_gia, tong_tien, ma_khuyen_mai`; mã sai trả 422 | TMĐT |
| POST | `/api/tai-khoan/dang-ky` | body `email, mat_khau` (≥ 8 ký tự), `ho_ten`, `doanh_nghiep` | 201 `{token, tai_khoan}`; email trùng trả 409 | TMĐT |
| POST | `/api/tai-khoan/dang-nhap` | body `email, mat_khau` | `{token, tai_khoan}`; sai trả 401 | TMĐT |
| GET | `/api/tai-khoan/toi` | header `Authorization: Bearer <token>` | `id, email, ho_ten, doanh_nghiep, goi` (gói còn hiệu lực), `goi_da_mua, chu_ky, het_han, quyen` | TMĐT |
| POST | `/api/tai-khoan/dang-xuat`, `/api/tai-khoan/ve-mien-phi` | Bearer | Xóa phiên; về gói Miễn phí | TMĐT |
| POST | `/api/don-hang` | Bearer, body `goi, chu_ky, ma_khuyen_mai` | 201 đơn `{ma_don, goi, chu_ky, tam_tinh, giam_gia, tong_tien, trang_thai: "cho_thanh_toan", demo: true}` | TMĐT |
| GET | `/api/don-hang` | Bearer | 50 đơn gần nhất của tài khoản | TMĐT |
| POST | `/api/don-hang/{ma_don}/thanh-toan` | Bearer, body `phuong_thuc` (`the_noi_dia`\|`vi_dien_tu`\|`chuyen_khoan_qr`), `ket_qua` (`thanh_cong`\|`that_bai`) | `{don_hang, tai_khoan}`. **Thanh toán giả lập**, không gọi cổng thanh toán. Thành công thì kích hoạt gói 30/365 ngày, cùng gói thì cộng dồn hạn. Đơn không còn chờ trả 409 | TMĐT |
| POST | `/api/don-hang/{ma_don}/huy` | Bearer | Đơn `da_huy` | TMĐT |
| GET | `/api/saas/thong-ke` | – | Chỉ số từ dữ liệu thử: `so_tai_khoan, theo_goi, ty_le_tra_phi, mrr, doanh_thu_thu, don_hang, ty_le_thanh_toan_thanh_cong` | TMĐT |
| GET | `/api/bao-cao/mpi.csv` | Bearer, `nganh` (mã ngành hoặc `tat_ca`), `ma_tinh` = 48 | File CSV (UTF-8 có BOM) xếp hạng MPI theo trọng số mặc định kèm số liệu gốc. Chưa đăng nhập 401; gói Miễn phí 403; `tat_ca` cần gói Doanh nghiệp | TMĐT |
| GET | `/api/nhu-cau-online` | – | Số liệu mua sắm online cả nước theo 7 ngành: `nguon`, `toan_thi_truong`, `danh_gia_cua_hang`, `nganh: [{ma_nganh, ten, chi_so: [{ten, gia_tri \| gia_tri_chu, don_vi, tang_truong, nguon}], thieu, mua_online: {nhom, ty_le, nam, nguon} \| null, mua_online_thieu}]` (đọc từ `app/thi_truong/thi_truong_online.json`) | TMĐT |
| GET | `/api/nhu-cau-online/cua-hang` | `ma_tinh` = 48 | Số cửa hàng mỗi ngành (loại POI đối thủ trong `nganh.json`) đếm từ VIEW `poi_dem`: `nganh: [{ma_nganh, ten, loai_poi, so_cua_hang}]`, `dan_so`, `theo_xa: [[ma_xa, ten, dan_so, [số cửa hàng theo thứ tự nganh]]]`. Tỉnh chưa có: 404 | TMĐT |
| GET | `/api/nhu-cau-online/xu-huong` | – | Chỉ số Google Trends 0–100 đọc nguyên từ `app/thi_truong/google_trends/<ma_nganh>.csv` (và `so_sanh_nganh.csv`): `co_du_lieu`, `ngay_tai`, `nganh: [{ma_nganh, ten, tu_khoa, khu_vuc, diem: [{ngay, gia_tri}], tu_ngay, den_ngay, tom_tat}]`, `so_sanh_nganh`, `loi`. Chưa có file thì `co_du_lieu = false` | TMĐT |

Trọng số gửi lên `/api/mpi` phải ≥ 0

**Thị trường & nhu cầu** (`app/thi_truong/`). Bỏ đặc khu Hoàng Sa (không có dân thường trú), nên có 93 xã/phường.
- `kieu` của cụm: `loi_do_thi`, `du_lich`, `san_xuat`, `thua_dan`, `dan_cu`, đặt theo tâm cụm (điểm z ≥ 0,5). Đặc trưng: mật độ dân, POI/km², công ty/km² (lấy log), tỉ lệ POI du lịch (`luu_tru, du_lich, giai_tri`), tỉ lệ công ty sản xuất. Hai tỉ lệ được làm trơn về mức chung của thành phố (thêm 20 POI / 10 công ty ảo), rồi chuẩn hóa z-score. K-means chạy 30 lần khởi tạo k-means++ với hạt giống cố định, nên cùng dữ liệu luôn cho cùng kết quả.
- Thiếu cung: `ky_vong` = dân số × trung vị (điểm trên dân) của các xã cùng cụm. `muc` = `thieu` khi thực tế < 80% kỳ vọng và kiểm định Poisson p ≤ 0,05; `du` khi > 125% và p ≤ 0,05; `it_du_lieu` khi kỳ vọng < 2; còn lại `can_bang`. Không so với cả thành phố vì OpenStreetMap ở vùng núi thiếu nhiều điểm (trung vị cả thành phố gần như bằng 0).
- Kết quả được giữ trong bộ nhớ theo tỉnh; nạp lại dữ liệu thì khởi động lại backend. Tỉnh chưa có xã/phường trả 409. và tổng > 0, nếu không trả 422. Mã không tồn tại trả 404.

## Trạng thái (cập nhật 27/12)

Đủ 18 endpoint ở bảng trên, chạy với dữ liệu Đà Nẵng (94 xã/phường, 81.148 đoạn đường, 10.175 POI, 5.772 công ty) và có test trong `backend/tests/`. Máy mới tự có dữ liệu nhờ `schema.sql` → `seed.sql.gz` → `views.sql`, xem `backend/README.md`. Nạp lại ranh giới xã thì khởi động lại backend vì hình học xã được giữ trong bộ nhớ.

Các ví dụ 1–4 phía dưới chụp từ bản Hà Nội, vẫn đúng về **cấu trúc**; số liệu và mã thay bằng Đà Nẵng khi gọi thật.

Ghi chú cho GĐ6:

- **MPI có 7 chỉ tiêu.** Thêm `suc_mua` (sức mua ước lượng, càng cao càng tốt) và `so_diem_tham_quan` (số nơi tham quan: POI loại `du_lich`, các điểm nối nhau dưới 50 m tính là một; càng cao càng tốt), đọc từ VIEW `chi_tieu_xa`. `trong_so_da_chuan_hoa` của `POST /api/mpi` và `/api/compare` luôn có đủ 7 khóa; `trong_so` gửi lên vẫn được bỏ bớt khóa (khóa thiếu là 0). Công thức và trọng số mặc định: [mpi.md](mpi.md).
- **Ngành thứ 7** `du_lich_luu_tru` (Du lịch – lưu trú): đối thủ là POI `luu_tru` (khách sạn, nhà nghỉ, homestay, căn hộ du lịch...).
- `/api/compare`: xã/phường có thêm `suc_mua` (điểm) và `so_diem_tham_quan` (nơi, trường đơn vị vẫn ghi `điểm`) sau `khoang_cach_buu_cuc`; `so_doi_thu` vẫn ở cuối khi có `nganh`.
- CSDL cũ cần chạy lại `backend/sql/schema.sql` (thêm cột `poi.sao`) rồi `backend/sql/views.sql` (hàm `la_ks_cao_cap`, cột mới của `chi_tieu_xa`). `run.bat` tự làm việc này mỗi lần khởi động. Chưa chạy thì `suc_mua`, `so_diem_tham_quan` là `null` và nằm trong `thieu_du_lieu`, không lỗi 500.
- `/api/vung-phuc-vu`:
  - Đồ thị dựng từ bảng `duong` (bỏ bậc thang), giữ trong bộ nhớ sau lần gọi đầu (~0,5 s); nạp lại đường thì khởi động lại backend. Tìm đường bằng Dijkstra có ngưỡng thời gian, tốc độ trung bình theo loại đường (`gia_dinh.toc_do_kmh`: cao tốc 70, quốc lộ 50, đường chính 40, cấp 2 35, cấp 3 30, chưa phân cấp 25, khu dân cư 20, nội bộ và ngõ 15, đường mòn 10–12 km/h). Không xét đường một chiều, đèn tín hiệu, giờ cao điểm.
  - Điểm chọn được nối vào đỉnh đường gần nhất; xa đường hơn 500 m trả 422 (có lời giải thích trong `detail`). Ngành lạ trả 422, tỉnh không có 404, chưa nạp đường 409.
  - `vung` = các đoạn đường tới được, nới thêm 200 m, cắt theo ranh giới thành phố. `dan_so_uoc_tinh` chia dân số mỗi xã theo tỷ lệ diện tích nằm trong vùng (`ty_le`), nên là ước tính. `doi_thu` đếm POI thuộc `loai_doi_thu` của ngành nằm trong `vung`; `poi_theo_loai` đếm mọi loại.
- `/api/doanh-nghiep`: cụm tìm bằng `ST_ClusterDBSCAN` trên tọa độ mét (UTM 49N): một công ty thuộc cụm khi trong bán kính `ban_kinh_m` có ít nhất `toi_thieu` công ty. Bỏ trống `toi_thieu` thì lấy `max(4, round(tong / 250))`, vì ngưỡng cố định không hợp cả khi lọc tất cả (cụm nối nhau thành cả nội thành) lẫn khi lọc một nhóm vài trăm điểm (không có cụm). Đường bao = bao lồi các công ty của cụm nới 60 m. Điểm biên giữa hai cụm chỉ thuộc một cụm, nên cụm còn ít hơn `toi_thieu` công ty bị bỏ. `cum` xếp theo `so_cong_ty` giảm dần; `theo_xa` chỉ gồm xã có công ty; `tong_tat_ca` là số công ty của cả lớp (không lọc nhóm), dùng để nói độ phủ. Nhóm lạ trả 422 kèm danh sách nhóm hợp lệ.
- `/api/pois` không có `bbox` trả toàn bộ ~10 nghìn điểm (~2 MB, nén còn ~0,4 MB); giao diện dùng cho bản đồ nhiệt POI.

Ghi chú cho GĐ3:

- `/api/search`: `q` cắt khoảng trắng hai đầu rồi cần ≥ 2 ký tự (không thì 422), `limit` 1–50. So khớp không phân biệt dấu và hoa thường ("ba dinh" = "Ba Đình"). Tên bắt đầu bằng từ khóa xếp trước, tỉnh xếp trước xã. Kết quả cấp tỉnh có `ten_tinh = null` và `ma_tinh = ma`; kết quả cấp xã có `ma_tinh` của tỉnh chứa xã (thêm 07/12, BUG-G3-07). `bbox` lấy theo mảnh đất liền lớn nhất, nên Đà Nẵng và Khánh Hòa không bị kéo ra Hoàng Sa, Trường Sa.
- `/api/filter`: mọi tham số đều tùy chọn; `loai` = `Phường`, `Xã` hoặc `Đặc khu` (giá trị khác trả 422; thêm 07/12 cho tiêu chí "phường trên 30.000 dân", BUG-G3-01); không truyền `ma_tinh` thì lọc mọi tỉnh có dữ liệu xã. Xã thiếu dân số hoặc diện tích không qua bộ lọc dân số/mật độ. Xếp theo mật độ giảm dần. `chua_co_buu_cuc=true` nghĩa là không có bưu cục nằm trong ranh giới xã; nếu chưa nạp bưu cục nào thì trả 409 thay vì coi mọi xã là "chưa có".
- `/api/pois`: `bbox` = `minLng,minLat,maxLng,maxLat`; `loai` = một hoặc nhiều mã cách nhau dấu phẩy. Sai bbox hoặc mã loại không có trong dữ liệu trả 422 (kèm danh sách loại hợp lệ). Mã loại hiện có: `giao_thong, ngan_hang, y_te, an_uong, tien_loi, giai_tri, du_lich, luu_tru, giao_duc, ton_giao, cho, buu_cuc, cua_hang_khac, thoi_trang, co_quan, sieu_thi, dien_tu, nha_cua, my_pham, tttm`. `ten` là `null` khi OSM không có tên. Trả `application/geo+json`.
- `/api/nganh`: đọc `backend/app/mpi/nganh.json` (TV4 giữ).
- `POST /api/mpi`: `ma_tinh` mặc định `"48"`. Đặc khu Hoàng Sa không xếp hạng. Trọng số âm, tất cả bằng 0 hoặc mã chỉ tiêu lạ, ngành không có: 422. Tỉnh không có: 404. Tỉnh có nhưng chưa có dữ liệu cấp xã: 409. `geojson` là FeatureCollection xã/phường của tỉnh với properties `ma_xa, ten, ma_tinh, mpi, hang` (`mpi`, `hang` là `null` nếu thiếu chỉ tiêu), cùng mức đơn giản hóa với `/api/geo/wards`.

Ghi chú cho GĐ4:

- `/api/compare`:
  - **Tham số `ma`:**
    - 2 hoặc 3 mã khác nhau, cách nhau bằng dấu phẩy. Khoảng trắng quanh mã được bỏ qua.
    - Các mã phải cùng là tỉnh (2 chữ số) hoặc cùng là xã/phường (5 chữ số).
    - Sai số lượng, trùng mã, khác cấp hay sai định dạng đều trả 422. Mã đúng dạng nhưng không có trong CSDL trả 404 (ghi mã đó trong `detail`).
    - Thứ tự `khu_vuc` giữ đúng thứ tự trong `ma`.
  - **Tham số `nganh`** (tùy chọn): mã từ `/api/nganh`; ngành lạ trả 422.
  - **Chỉ tiêu:**
    - Cấp tỉnh có `dan_so, dien_tich_km2, mat_do`.
    - Cấp xã/phường có thêm `so_diem_ban` và `khoang_cach_buu_cuc` (km, 2 chữ số thập phân).
    - Khi có `nganh`, xã/phường có thêm `so_doi_thu`.
    - 3 chỉ tiêu đầu giống hệt `/api/statistics/{ma}`. Hai chỉ tiêu POI lấy từ VIEW `chi_tieu_xa`, với `nguon`, `ky` của lớp POI trong `/api/sources`.
  - **`tam` và `buu_cuc_gan_nhat`:**
    - `tam` là `[lng, lat]`, điểm đại diện luôn nằm trong ranh giới.
    - `buu_cuc_gan_nhat` gồm `{ten, toa_do: [lng, lat], khoang_cach_km}`: bưu cục gần `tam` nhất theo đường chim bay. Đây là cùng số liệu với chỉ tiêu MPI.
    - TV3 dùng hai tọa độ này để gọi WeRouting vẽ đường đi.
    - Cấp tỉnh, hoặc khi chưa nạp bưu cục, thì `buu_cuc_gan_nhat` là `null`.
  - **MPI:**
    - Khi có `nganh`, các trường `mpi, hang, thanh_phan, thieu_du_lieu` lấy từ bảng xếp hạng toàn tỉnh với trọng số mặc định của ngành, khớp đúng `POST /api/mpi` không gửi `trong_so`.
    - `tong_so_xa` là số xã trong bảng xếp hạng đó, để hiển thị kiểu "hạng 11/126".
    - Không có `nganh`, hoặc so sánh cấp tỉnh, thì các trường này và `trong_so_da_chuan_hoa` là `null`.
- `POST /api/mpi`: hợp đồng không đổi. Response vẫn là JSON (`application/json`), chỉ cách dựng bên trong khác đi.

Ghi chú cho frontend:

- `ma_tinh` sai định dạng (không phải 2 chữ số, ví dụ `1`) trả **422**; đúng định dạng nhưng không có trong CSDL (ví dụ `99`) trả **404**.
- Tỉnh có trong CSDL nhưng chưa có dữ liệu cấp xã (mọi tỉnh trừ Đà Nẵng) thì `/wards` và `/geo/wards` trả danh sách rỗng / FeatureCollection rỗng, không phải 404.
- `/api/geo/*` trả `Content-Type: application/geo+json`, đọc bằng `res.json()` hoặc truyền thẳng URL vào source của WeMap. Hình học luôn là `MultiPolygon`, đã đơn giản hóa (tỉnh ~500 m, khoảng 200 kB; xã ~10 m, Đà Nẵng).
- `properties` của `/api/geo/provinces`: `ma_tinh, ten, loai, dien_tich_km2, dan_so, mat_do`. Của `/api/geo/wards`: `ma_xa, ten, loai, ma_tinh, dien_tich_km2, dan_so, mat_do, mpi` (`mpi` là `null` cho tới khi có lớp MPI).
- `/api/statistics/{ma}`: mã 2 ký tự là tỉnh, 5 ký tự là xã. Các chỉ tiêu: `dan_so`, `dien_tich_km2`, `mat_do`, thêm `so_poi`, `so_cong_ty`, `km_duong` cho nơi có dữ liệu; chỉ tiêu thiếu giá trị thì `gia_tri`, `ky`, `nguon`, `loai_du_lieu` đều `null`.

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

## Ví dụ 4: `GET /api/compare`

Kết quả thật của `GET /api/compare?ma=00004,00008&nganh=my_pham`. Ở đây rút gọn: lược khu vực thứ hai (Ngọc Hà, hạng 11/126) và các chỉ tiêu dân số/diện tích/mật độ, vốn giống hệt Ví dụ 3. Số thập phân dài cũng đã cắt bớt.

```json
{"nganh": "my_pham",
 "trong_so_da_chuan_hoa": {"dan_so": 0.25, "mat_do": 0.25, "so_diem_ban": 0.15,
                           "khoang_cach_buu_cuc": 0.2, "so_doi_thu": 0.15},
 "khu_vuc": [
   {"ma": "00004", "cap": "xa", "ten": "Ba Đình", "loai": "Phường",
    "ma_tinh": "01", "ten_tinh": "Hà Nội",
    "tam": [105.836365, 21.039446],
    "chi_tieu": [
      ...,
      {"ma_chi_tieu": "so_diem_ban", "ten": "Số điểm bán lẻ", "gia_tri": 26, "don_vi": "điểm",
       "ky": "12/2026", "nguon": "OpenStreetMap (Overpass Turbo)", "loai_du_lieu": "quan_sat"},
      {"ma_chi_tieu": "khoang_cach_buu_cuc", "ten": "Khoảng cách tới bưu cục gần nhất",
       "gia_tri": 0.51, "don_vi": "km", "ky": "12/2026",
       "nguon": "OpenStreetMap (Overpass Turbo)", "loai_du_lieu": "quan_sat"},
      {"ma_chi_tieu": "so_doi_thu", "ten": "Số đối thủ cùng ngành", "gia_tri": 2, "don_vi": "điểm",
       "ky": "12/2026", "nguon": "OpenStreetMap (Overpass Turbo)", "loai_du_lieu": "quan_sat"}],
    "buu_cuc_gan_nhat": {"ten": "Bưu điện Thanh Niên", "toa_do": [105.836612, 21.04404],
                         "khoang_cach_km": 0.51},
    "mpi": 54.95, "hang": 26, "tong_so_xa": 126,
    "thanh_phan": {"dan_so": 0.33, "mat_do": 0.39, "so_diem_ban": 0.27,
                   "khoang_cach_buu_cuc": 0.97, "so_doi_thu": 0.89},
    "thieu_du_lieu": []},
   {"ma": "00008", "ten": "Ngọc Hà", "mpi": 65.89, "hang": 11, "...": "..."}]}
```
