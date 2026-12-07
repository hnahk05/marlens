# Dàn ý Slide Thuyết trình GĐ2 — MarLens
**10–12 slide | Buổi demo Giai đoạn 2 | Nhóm 5**

---

## Slide 1 — Trang bìa

**Tiêu đề:** MarLens — Hệ thống WebGIS Đánh giá Tiềm năng Thị trường
**Phụ đề:** Demo Giai đoạn 2: Dữ liệu Thật & Xếp hạng MPI
**Nội dung:** Logo nhóm · Tên thành viên & vai trò · Ngày trình bày
**Hình ảnh:** *(Chụp ảnh màn hình app MarLens lúc đang hiển thị bản đồ Hà Nội với 126 xã/phường)*
**Ghi chú người trình bày:** Giới thiệu ngắn gọn: "GĐ2 là bước đầu tiên dùng dữ liệu thật — 34 tỉnh, 126 xã/phường Hà Nội, và thuật toán MPI."

---

## Slide 2 — Bài toán & Mục tiêu

**Tiêu đề:** Bài toán: Chọn điểm giao nhận ở đâu?
**Nội dung trọng tâm:**
- Người kinh doanh nhỏ / đội logistics: quyết định vị trí dựa trên dân số, mật độ, cạnh tranh
- Hiện tại: khảo sát thủ công, không có công cụ trực quan
- **MarLens giải quyết:** Bản đồ + chỉ số MPI theo ngành → xếp hạng xã/phường trong vài giây
**Biểu đồ/hình:** *(Sơ đồ so sánh "Trước MarLens" vs "Sau MarLens" — 2 cột đơn giản)*
**Ghi chú:** Nhấn mạnh kịch bản demo: shop mỹ phẩm online chọn điểm giao nhận ở Hà Nội.

---

## Slide 3 — Những gì đã xây dựng (GĐ1 → GĐ2)

**Tiêu đề:** Từ GĐ1 đến GĐ2: Thêm dữ liệu thật & logic quyết định
**Nội dung:** Bảng 2 cột

| GĐ1 (đã xong) | GĐ2 (buổi hôm nay) |
|---|---|
| App 5 route, bản đồ WeMap 34 tỉnh | Popup tỉnh/xã từ API thật |
| API health, schema DB | 126 xã/phường Hà Nội |
| Tài liệu api.md, mpi.md | Thuật toán MPI xếp hạng |
| | `/api/nganh`, `/api/mpi`, `/api/search` |

**Hình ảnh:** *(Ảnh màn hình GĐ1 bên trái, GĐ2 bên phải — đặt cạnh nhau)*
**Ghi chú:** "Hôm nay không còn dữ liệu giả — mọi con số đều từ Nghị quyết 2025."

---

## Slide 4 — Kiến trúc kỹ thuật

**Tiêu đề:** Stack & Kiến trúc 3 tầng
**Nội dung:** Sơ đồ dọc (vẽ đơn giản hoặc dùng Mermaid):

```
Frontend: React 19 + Vite 8 + Ant Design 6 + WeMap GL JS
         ↕ REST JSON / GeoJSON
Backend:  FastAPI + psycopg3 + pandas (MPI)
         ↕ SQL + PostGIS functions
Database: PostgreSQL 16 + PostGIS 3.4 (Docker)
```

**Điểm nhấn:** `ST_SimplifyPreserveTopology` → GeoJSON < 3 MB; MPI chạy trong memory (pandas), không cần CSDL thêm
**Hình ảnh:** *(Sơ đồ kiến trúc — xuất từ draw.io hoặc vẽ tay chụp lại)*
**Ghi chú:** Giải thích ngắn tại sao dùng PostGIS thay vì file tĩnh: có thể mở rộng lên toàn quốc.

---

## Slide 5 — Demo LIVE: Bản đồ & Popup

**Tiêu đề:** Demo 1 — Bản đồ WeMap với dữ liệu thật
**Nội dung:** *(Slide này chủ yếu là ảnh chụp màn hình)*
1. Mở `http://localhost:5173/ban-do`
2. Bản đồ hiển thị 34 tỉnh với ranh giới thật
3. Click vào Hà Nội → zoom + 126 xã/phường hiện ra
4. Click Ba Đình → popup: "Ba Đình | Mã: 00004 | Dân số: 65.023 | Mật độ: 21.886 người/km²"

**Hình ảnh CẦN CHỤP:**
- *(Ảnh 1: Toàn bộ bản đồ 34 tỉnh)*
- *(Ảnh 2: Zoom vào Hà Nội với 126 xã/phường)*
- *(Ảnh 3: Popup và InfoPanel của quận Ba Đình)*

**Ghi chú:** Bật LayerPanel, tắt rồi bật lại lớp "Xã/phường" để minh họa tính năng toggle.

---

## Slide 6 — Demo LIVE: InfoPanel & Nguồn số liệu

**Tiêu đề:** Demo 2 — Thông tin chi tiết với trích dẫn nguồn
**Nội dung:** Hiển thị InfoPanel với:
- Dân số + mật độ từ `/api/statistics/00004`
- Nguồn: "Nghị quyết 1656/NQ-UBTVQH15 · Kỳ 2025"
- Giá trị `null` → "Chưa có dữ liệu" (thử với tỉnh chưa có POI)

**Hình ảnh CẦN CHỤP:**
- *(InfoPanel đầy đủ với ky + nguon hiển thị)*
- *(Màn hình Nguồn dữ liệu `/nguon-du-lieu`)*

**Ghi chú:** Nhấn mạnh: mọi chỉ tiêu đều có trích dẫn nguồn — đảm bảo tính minh bạch.

---

## Slide 7 — Dữ liệu: Quy trình & Chất lượng (TV1)

**Tiêu đề:** Dữ liệu GĐ2: 34 tỉnh + 126 xã/phường Hà Nội
**Nội dung:**
- **Nguồn:** Nghị quyết 202/2025/QH15 (tỉnh) + Nghị quyết 1656/NQ-UBTVQH15 (xã/phường HN)
- **Quy trình:** GeoJSON → `scripts/load_data.py` → PostGIS (ON CONFLICT DO UPDATE)
- **Chất lượng:** CRS EPSG:4326 · Mã 2/5 ký tự giữ số 0 đầu · Không có giá trị âm

| Bảng | Số dòng | Kích thước GeoJSON gốc | API GeoJSON (simplified) |
|---|---|---|---|
| `tinh` | 34 | 2.19 MB | < 300 kB |
| `xa_phuong` (HN) | 126 | 3.16 MB | < 500 kB |

**Hình ảnh:** *(Terminal output sau khi chạy scripts/load_data.py thành công)*

---

## Slide 8 — Thuật toán MPI (TV4)

**Tiêu đề:** MPI: Công thức & Ví dụ tính tay
**Nội dung:** Công thức min-max + ví dụ 3 khu vực (từ docs/mpi.md):

| Vùng | Dân số | Mật độ | Điểm thành phần | MPI | Hạng |
|---|---|---|---|---|---|
| A | 60.000 | 20.000 | 1 / 1 | **65** | 1 |
| B | 40.000 | 15.000 | 0.5 / 0.5 | **50** | 2 |
| C | 20.000 | 10.000 | 0 / 0 | **35** | 3 |

**Điểm nhấn:**
- Trọng số tổng = 1 (tự chuẩn hóa)
- Thiếu dữ liệu → không xếp hạng (không dùng giá trị giả)
- 38 unit tests pass ✅

**Ghi chú:** Giải thích ngắn: "GĐ2 chỉ có dân số và mật độ. GĐ3 sẽ thêm POI, khoảng cách bưu cục, đối thủ."

---

## Slide 9 — Demo LIVE: Xếp hạng MPI Hà Nội

**Tiêu đề:** Demo 3 — Top 10 xã/phường Hà Nội cho shop mỹ phẩm
**Nội dung:** *(Chủ yếu là ảnh/demo trực tiếp)*

Kịch bản: Chọn Hà Nội + ngành Mỹ phẩm → xem bảng xếp hạng

Top 5 kết quả thực tế (kỳ 2025):

| Hạng | Tên xã/phường | MPI |
|---|---|---|
| 1 | Hoàn Kiếm | 77.6 |
| 2 | Văn Miếu - Quốc Tử Giám | 77.6 |
| 3 | Bạch Mai | 74.2 |
| 4 | Tương Mai | 70.9 |
| 5 | ... | ... |

**Hình ảnh CẦN CHỤP:**
- *(Màn hình Phân tích với bảng xếp hạng 126 xã/phường)*
- *(Lớp MPI tô màu trên bản đồ — nếu đã tích hợp)*

**Ghi chú:** Nhận xét: Hoàn Kiếm và Văn Miếu - Quốc Tử Giám top 2 do mật độ cao nhất nội thành. Hợp lý về địa lý.

---

## Slide 10 — Kết quả kiểm thử (TV5)

**Tiêu đề:** Kết quả QA — 61 unit test pass, 0 lỗi nghiêm trọng
**Nội dung:**

| Loại test | Kết quả |
|---|---|
| `pytest backend/tests/test_mpi.py` (25 test) | ✅ 25 passed |
| `pytest backend/tests/test_indicators.py` (13 test) | ✅ 13 passed |
| `pytest backend/tests/test_mpi_theo_nganh.py` (16 test) | ✅ 16 passed |
| `pytest backend/tests/test_api.py` (4 non-DB test) | ✅ 4 passed |
| `pytest backend/tests/test_do_nhay.py` (3 test) | ✅ 3 passed |
| Checklist 6 tiêu chí (docs/checklist.md) | ⚠️ 4/6 đạt (tiêu chí POI và MPI UI pending) |

**Lỗi đã sửa trong nhánh `docs/qa-gd2`:** BUG-01 (numpy), BUG-02 (/api/nganh+mpi), BUG-06 (/search), BUG-07 (httpx2), BUG-08 (.env), BUG-09 (useEffect)

**Hình ảnh CẦN CHỤP:**
- *(Terminal: `pytest backend/tests -q` — tất cả pass)*

---

## Slide 11 — Lỗi còn lại & Kế hoạch GĐ3

**Tiêu đề:** Hạn chế GĐ2 & Lộ trình GĐ3
**Nội dung:**

**Còn lại (cần TV1 + TV3):**
- BUG-05: `pois.geojson` = 0 bytes → tiêu chí 2 checklist chưa đạt
- BUG-03: `origin/tv4` cần merge PR chính thức

**GĐ3 — Kế hoạch:**
- Tải POI thật từ OpenStreetMap (Overpass API)
- Bổ sung 3 chỉ tiêu còn lại: `so_diem_ban`, `khoang_cach_buu_cuc`, `so_doi_thu`
- Route `/so-sanh`: so sánh 2 kịch bản trọng số
- WeRouting: thời gian đến bưu cục gần nhất
- Mở rộng ra 10+ tỉnh (ngoài Hà Nội)

**Ghi chú:** Nhấn mạnh: kiến trúc hiện tại đã sẵn sàng cho GĐ3 — chỉ cần thêm dữ liệu POI và UI.

---

## Slide 12 — Tổng kết & Cảm ơn

**Tiêu đề:** GĐ2 Hoàn thành — Sẵn sàng cho GĐ3
**Nội dung:**

**Đã đạt được trong GĐ2:**
✅ Dữ liệu thật 34 tỉnh + 126 xã/phường Hà Nội (Nghị quyết 2025)
✅ API đầy đủ: 9 endpoint, GeoJSON < 3 MB
✅ MPI tính đúng, 61 test pass, ví dụ tính tay khớp
✅ Frontend SPA không reload, popup từ API thật, bật/tắt layer

**Phân công GĐ2:**
- TV1 (Data): GeoJSON + CSV dân số
- TV2 (Backend): FastAPI + PostGIS + tests
- TV3 (Frontend): React + WeMap + UI
- TV4 (Decision): MPI algorithm + nganh.json
- TV5 (QA/Slide): Kiểm thử + tài liệu + báo cáo

**Hình ảnh:** *(Ảnh nhóm hoặc logo MarLens)*
**Ghi chú:** Mời câu hỏi. Chuẩn bị demo lại bất kỳ luồng nào nếu được hỏi.

---

## Phụ lục: Checklist chuẩn bị demo

- [ ] Docker Desktop đang chạy (`docker compose up -d`)
- [ ] `python scripts/load_data.py` đã chạy (bảng `tinh` = 34, `xa_phuong` = 126)
- [ ] `uvicorn app.main:app --reload` chạy ở `localhost:8000`
- [ ] `npm run dev` chạy ở `localhost:5173`
- [ ] `frontend/.env` đã điền `VITE_WEMAP_TOKEN`
- [ ] Kiểm tra `http://localhost:8000/api/health` → `{"status":"ok"}`
- [ ] Kiểm tra `http://localhost:8000/docs` → Swagger UI hiển thị 9 endpoint
- [ ] Trình duyệt mở sẵn `http://localhost:5173/ban-do`
- [ ] Các ảnh chụp màn hình đã chèn vào slide (slide 5, 6, 7, 9, 10)
