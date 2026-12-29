# Slide bản 2 (GĐ5) — MarLens: Bản đồ thị trường đa ngành trên WeMap

**15 slide · 13:30 + 1:30 dự trữ · Nhóm 5 · 14/12/2026** · Phân vai và thời lượng: `docs/demo-script-gd5.md` mục 1
**Khác bản 1 (`slide-outline-gd4.md`):** thêm slide Dữ liệu – mô hình địa lý (TV1), Backend (TV2), Giao diện (TV3), Kết quả 6 ngành và Kiểm thử GĐ5; mọi số liệu đã đối chiếu lại với app ngày 14/12. Ảnh: `docs/screenshots/gd4/`, `docs/screenshots/gd5/`.

---

## Slide 1 — Bìa *(TV5)*
**MarLens — Bản đồ thị trường đa ngành trên WeMap**
Phụ đề: Hỗ trợ chọn khu vực ưu tiên khảo sát cho doanh nghiệp nhỏ · Nhóm 5
Thành viên: Huệ (Dữ liệu/GIS) · Linh (Backend) · Thư (Frontend) · Mai (Hỗ trợ quyết định) · Khánh (QA/Slide)
**Hình:** `gd5/04-phan-tich-my-pham.jpg`

## Slide 2 — Bài toán *(TV5)*
- Shop mỹ phẩm online ở Hà Nội: **nên khảo sát xã/phường nào trước để mở điểm giao nhận?**
- Đổi sang mở quán ăn thì ưu tiên thay đổi ra sao?
- Hiện nay: dựa vào kinh nghiệm, khảo sát thủ công; dữ liệu phân tán, địa giới vừa đổi (2025)

## Slide 3 — Mục tiêu và phạm vi *(TV5)*
- Bản đồ 34 tỉnh/thành sau sắp xếp 2025; thí điểm 126 xã/phường Hà Nội
- 5 chức năng: Bản đồ · Tìm kiếm & Lọc · Phân tích MPI · So sánh · Nguồn dữ liệu
- 6 ngành: Mỹ phẩm, Nhà cửa, Thời trang, Bách hóa, Điện tử, Ăn uống
- **MPI để ưu tiên khảo sát, không dự báo doanh thu**

## Slide 4 — Dữ liệu và nguồn *(TV1)*
| Lớp | Nguồn | Kỳ | Quy mô |
|---|---|---|---|
| Ranh giới tỉnh, xã | Vietnamese Provinces DB v5.2.0 (sapnhap.bando.com.vn) | 2025 | 34 tỉnh · 126 xã HN |
| Dân số, diện tích | NQ 202/2025/QH15 · NQ 1656/NQ-UBTVQH15 | 2025 | 34/34 · 126/126 |
| POI | OpenStreetMap (Overpass, ODbL) | 12/2026 | 6.998 điểm, 10 loại |

Tiền xử lý: chuẩn EPSG:4326, **ghép theo mã** (giữ số 0 đầu), POI ép về Point, gán xã bằng `ST_Within`.

## Slide 5 — Mô hình dữ liệu địa lý và kiểm chứng *(TV1)*
- PostGIS: `tinh`, `xa_phuong` (MultiPolygon), `poi` (Point), `nguon_du_lieu`; VIEW `poi_dem`, `chi_tieu_xa`; chỉ mục GIST
- Kiểm chứng: **160/160** khu vực app khớp nguồn; 10 khu vực ngẫu nhiên khớp (Sơn La, Huế, Quảng Ngãi, Việt Hưng, Cửa Nam…)
- Hạn chế: tổng dân số 34 tỉnh 113,6 triệu (dân số quản lý) ≠ 102,3 triệu (GSO); OSM thưa ở ngoại thành (Mỹ phẩm chỉ 21/126 xã có điểm)

## Slide 6 — Kiến trúc *(TV2)*
Sơ đồ 3 tầng: React 19 + WeMap GL (WeStyleSelector, WeGeocoder, WeRouting) → FastAPI (13 endpoint, `/docs`) → PostgreSQL 16 + PostGIS 3.4 (Docker, `seed.sql`)
Ghi chú: trình duyệt gọi WeMap bằng token nhóm; backend không giữ bí mật; SQL có tham số.

## Slide 7 — Backend: hiệu năng và cài đặt *(TV2)*
| | Trước | Sau |
|---|---:|---:|
| `POST /api/mpi` | 1.500 ms | **150 ms** |
| VIEW `chi_tieu_xa` | 531 ms | 26 ms |
- 3 bước tối ưu: chỉ mục `(ma_xa, loai)` + GIST bưu cục; cache ranh giới đơn giản hóa; ghép GeoJSON dạng chuỗi
- Máy mới: `docker compose up` tự nạp `seed.sql`; phiên bản gói ghim, chạy được Python 3.11 và 3.12

## Slide 8 — Giao diện và bản đồ *(TV3)*
**Hình:** `gd5/01-ban-do-ha-noi-cua-nam.jpg` + `gd5/02-dien-thoai-tim-kiem.jpg`
- Bản đồ tạo một lần, dùng chung giữa 5 màn hình; đổi kiểu bản đồ không mất lớp
- Tô màu 5 bậc; thiếu dữ liệu tô xám “Chưa có dữ liệu”, không điền 0
- Tìm không dấu + WeGeocoder; bố cục điện thoại (thanh tab dưới)

## Slide 9 — Mô hình MPI *(TV4)*
- 7 chỉ tiêu: dân số (+), mật độ (+), điểm bán (+), khoảng cách bưu cục (−), đối thủ cùng ngành (−), sức mua ước lượng (+), nơi tham quan (+)
- Min–max về 0–1, chỉ tiêu nghịch `1 − x`; `MPI = 100 × Σ wᵢxᵢ`, trọng số tự chuẩn hóa, mỗi ngành một bộ
- Thiếu chỉ tiêu có trọng số > 0 → không xếp hạng, tô xám; 0 đối thủ → ghi “chưa ghi nhận”, không coi là điểm mạnh

## Slide 10 — Kết quả MPI 7 ngành (Đà Nẵng, trọng số mặc định) *(TV4)*
| Ngành | Hạng 1 | MPI |
|---|---|---:|
| Làm đẹp – mỹ phẩm | Thanh Khê | 80,28 |
| Nhà cửa – Đời sống | Hải Châu | 77,20 |
| Thời trang | Thanh Khê | 77,34 |
| Bách hóa – Thực phẩm | Thanh Khê | 93,43 |
| Điện thoại – Điện tử | Hải Châu | 71,98 |
| Ăn uống | Thanh Khê | 62,95 |
| Du lịch – lưu trú | Sơn Trà | 75,67 |

Mỹ phẩm top 5: Thanh Khê 80,28 · Hải Châu 77,37 · An Hải 61,88 · Ngũ Hành Sơn 57,89 · Hoà Cường 55,78. Du lịch khác hẳn: **Sơn Trà, Hải Vân, Bà Nà** dẫn đầu. *(Tính lại bằng API của app 27/12.)*

## Slide 11 — Độ nhạy trọng số (Mỹ phẩm) *(TV4)*
| Cấu hình (dân số/mật độ/điểm bán/bưu cục/đối thủ/sức mua/tham quan) | Trùng top 10 | Hạng 1 |
|---|---:|---|
| Mặc định 20/20/15/20/10/15/0 | 10/10 | Thanh Khê 80,28 |
| Ưu tiên dân cư 35/30/10/10/5/10/0 | 9/10 | Thanh Khê 86,93 |
| Ưu tiên bưu cục 10/10/10/50/10/10/0 | 10/10 | Hải Châu 87,09 |
| Ưu tiên sức mua 10/10/15/15/10/40/0 | 8/10 | Hải Châu 84,07 |

Lời nói: Thanh Khê và Hải Châu luôn ở hai hạng đầu trong các cấu hình đã thử; hạng 1 và ranh giới top 10 có thể đổi, nên khảo sát cả hai.

## Slide 12 — Demo trực tiếp *(TV3 thao tác, TV4 thuyết minh)*
Theo `docs/demo-script-gd5.md` mục 3. Dự phòng: video 3–5 phút (link Drive).
**Hình nền nếu cần:** `gd5/05-so-sanh-werouting.jpg` — Bạch Mai 1 phút · 0,6 km tới Bưu cục Bách Khoa.

## Slide 13 — Kiểm thử *(TV5)*
- 147/147 test tự động, cả trên CSDL dựng mới từ `seed.sql`
- 6/6 tiêu chí nghiệm thu trên **bản build** (`npm run build` + `preview`)
- Đối chiếu: 160/160 khu vực khớp nguồn; số MPI báo cáo khớp app
- GĐ5 tìm và sửa 5 lỗi: không cài được trên Python 3.11 (nghiêm trọng), lỗi đọc `requirements.txt`, CORS bản build, WeGeocoder không trả kết quả, bản đồ không co giãn khi chuyển sang điện thoại
**Hình:** `gd5/03-wegeocoder-cho-bach-khoa.jpg`

## Slide 14 — Hạn chế *(TV5)*
- POI OSM thiếu ở ngoại thành → chỉ tiêu đối thủ có thể “cộng điểm” sai cho xã thiếu dữ liệu
- MPI dùng khoảng cách đường chim bay; thời gian WeRouting là ô tô, chưa phải xe máy
- Cấp xã mới có Hà Nội; MPI chưa kiểm định bằng doanh thu thật

## Slide 15 — Kết luận và hướng phát triển *(TV5)*
- MarLens thu hẹp danh sách khu vực cần khảo sát, minh bạch nguồn và giả định
- Hướng phát triển: thêm tỉnh, thời gian di chuyển xe máy, chỉ tiêu sức mua/giá thuê, hiệu chỉnh trọng số bằng dữ liệu đơn hàng
- Mã nguồn: github.com/hnahk05/marlens (tag `v1.0`) · Video demo: *(link Drive)*
- **Cảm ơn hội đồng — mời đặt câu hỏi**

---

### Phụ lục slide dự phòng cho hỏi đáp
Lấy từ `docs/phan-bien-mpi.md`: (1) vì sao 7 chỉ tiêu, (3) vì sao 7 ngành, (5) vì sao min–max, (7) OSM thiếu, (11) hệ số sức mua, (12) gộp điểm tham quan, (13) MPI không dự báo doanh thu, (14) khoảng cách bưu cục không phải số phút.
