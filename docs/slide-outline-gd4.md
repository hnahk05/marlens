# Slide nháp GĐ4 — MarLens: Hỗ trợ ra quyết định

**12 slide · ~10 phút (6 phút trình bày + 4 phút demo) · Nhóm 5 · 10/12/2026**
Tổng hợp từ nội dung các thành viên gửi: TV1 (`data/data_quality.md`, `data/sources.md`), TV2 (`docs/api.md`, `backend/README.md`), TV3 (màn hình So sánh), TV4 (`analysis/kich_ban.md`, mục 7.1 báo cáo), TV5 (biên bản kiểm thử). Ảnh lấy từ `docs/screenshots/gd4/`.

---

## Slide 1 — Bìa

**Tiêu đề:** MarLens — Bản đồ thị trường đa ngành trên WeMap
**Phụ đề:** Giai đoạn 4: Hỗ trợ ra quyết định
**Nội dung:** Tên 5 thành viên và vai trò (Huệ – Dữ liệu, Linh – Backend, Thư – Frontend, Mai – MPI, Khánh – QA/Slide)
**Hình:** `07-an-uong-xep-hang-thay-doi.jpg` (bản đồ Hà Nội tô màu MPI)

## Slide 2 — Câu hỏi của người dùng

- Shop mỹ phẩm online: **nên khảo sát xã/phường nào ở Hà Nội để mở điểm giao nhận?**
- Nếu đổi sang mở quán ăn thì ưu tiên thay đổi thế nào?
- MarLens trả lời bằng xếp hạng MPI theo ngành, so sánh phương án và thời gian tới bưu cục.

**Ghi chú:** nói rõ MPI dùng để chọn nơi khảo sát, không dự báo doanh thu.

## Slide 3 — GĐ4 đã làm gì

| Thành viên | Bàn giao GĐ4 |
|---|---|
| TV1 | Kiểm tra lớp dữ liệu, độ phủ đối thủ 6 ngành, bưu cục gần nhất 126/126 xã, `sources.md` có độ tin cậy |
| TV2 | `/api/compare`, `/api/mpi` dưới 1 s (1,5 s → 150 ms), `seed.sql`, hướng dẫn cài từ máy trống |
| TV3 | Màn hình So sánh, tuyến đường tới bưu cục, WeStyleSelector giữ lớp |
| TV4 | Màn hình Phân tích (ngành, trọng số, bảng xếp hạng, lớp MPI), kịch bản Mỹ phẩm/Ăn uống |
| TV5 | Kiểm thử end-to-end 6/6 tiêu chí, sửa 5 lỗi, báo cáo 70%, slide |

## Slide 4 — Kiến trúc

**Sơ đồ 3 tầng:** React + WeMap GL (WeStyleSelector, WeRouting) → FastAPI (10 nhóm API, mới: `/api/compare`) → PostGIS (4 bảng, 2 VIEW, `seed.sql`).
**Ghi chú:** bảng và bản đồ dùng chung một phản hồi `/api/mpi` nên không lệch nhau; bưu cục gần nhất tính trong CSDL, WeRouting chỉ vẽ đường đi thật.

## Slide 5 — Mô hình MPI

- 5 chỉ tiêu: dân số (+), mật độ (+), điểm bán lẻ (+), khoảng cách bưu cục (−), đối thủ cùng ngành (−)
- Chuẩn hóa min–max, `MPI = 100 × Σ wᵢ·xᵢ`, trọng số tự chia lại cho tổng = 1
- Thiếu chỉ tiêu có trọng số > 0 → không xếp hạng, tô xám

**Bảng:** trọng số mặc định Mỹ phẩm 25/25/15/20/15% và Ăn uống 20/30/25/0/25%.

## Slide 6 — Kịch bản Mỹ phẩm

**Hình:** `01-my-pham-bay-toi-hang-1.jpg`

| Hạng | Xã/phường | MPI |
|---:|---|---:|
| 1 | Bạch Mai | 80,33 |
| 2 | Hoàn Kiếm | 78,44 |
| 3 | Tương Mai | 77,61 |
| 4 | Hà Đông | 77,45 |
| 5 | Văn Miếu – Quốc Tử Giám | 76,46 |

**Ghi chú (TV4):** Bạch Mai cao nhờ mật độ, gần bưu cục và ít đối thủ mỹ phẩm trên OSM.

## Slide 7 — So sánh 3 phương án và đường tới bưu cục

**Hình:** `04-so-sanh-3-phuong-werouting.jpg`

| | Bạch Mai | Hoàn Kiếm | Tương Mai |
|---|---:|---:|---:|
| MPI (Mỹ phẩm) | 80,3 | 78,4 | 77,6 |
| Mật độ (người/km²) | 43.922 | 55.131 | 38.284 |
| Điểm bán lẻ | 55 | 95 | 50 |
| WeRouting tới bưu cục | 0,6 km · 1 phút | 0,9 km · 2 phút | 1 km · 2 phút |

**Kết luận đề xuất:** ưu tiên khảo sát Bạch Mai (gần Bưu cục Bách Khoa).

## Slide 8 — Đổi sang Ăn uống

**Hình:** `07-an-uong-xep-hang-thay-doi.jpg`

- Cùng 5 địa bàn dẫn đầu nhưng đổi thứ tự: Bạch Mai 75,96 · **Tương Mai lên 2** · Văn Miếu lên 3 · Hà Đông 4 · **Hoàn Kiếm xuống 5**
- Lý do: Ăn uống bỏ trọng số bưu cục, tăng mật độ, điểm bán và đối thủ. Hoàn Kiếm có số POI Ăn uống ghi nhận cao nhất (895 điểm: nhà hàng, cà phê, đồ ăn nhanh), nên điểm thành phần đối thủ bằng 0 sau khi đảo chiều.

**Bảng bổ sung GĐ5 — Độ nhạy trong ngành Mỹ phẩm:**

| Cấu hình | Trùng top 10 mặc định | Thay đổi chính |
|---|---:|---|
| Mặc định | 10/10 | Bạch Mai hạng 1 (80,33) |
| Ưu tiên dân cư | 10/10 | Hoàn Kiếm lên hạng 1 (78,63) |
| Ưu tiên bưu cục | 9/10 | Ngọc Hà thay Giảng Võ trong top 10 |

**Lời nói:** Trùng thành viên không có nghĩa là trùng thứ hạng. Ba cấu hình đều dùng cùng dữ liệu và ngành. [Số liệu và trọng số đã đối chiếu lại qua API](../analysis/danh_gia_mpi_gd5.md).

## Slide 9 — Dữ liệu và độ tin cậy (TV1)

| Lớp | Nguồn | Kỳ | Độ tin cậy |
|---|---|---|---|
| Ranh giới 34 tỉnh, 126 xã HN | Vietnamese Provinces Database v5.2.0 | 2025 | Cao |
| Dân số, diện tích | NQ 202/2025/QH15, NQ 1656/NQ-UBTVQH15 | 2025 | Cao |
| POI (6.998 điểm, 10 loại) | OpenStreetMap | 12/2026 | Trung bình; thấp ở ngoại thành |

**Cảnh báo:** OSM ghi nhận POI Mỹ phẩm ở 21/126 xã/phường, Nhà cửa 28/126 và Ăn uống 88/126. `0` nghĩa là không ghi nhận POI trong bộ đã nạp, không chứng minh ngoài thực tế không có cửa hàng; `null` mới là thiếu đầu vào tính MPI.

## Slide 10 — Kiểm thử (TV5)

- 147/147 test backend trên CSDL dựng lại từ `seed.sql`; eslint, ruff sạch; build đạt
- Mọi API < 1 giây (`/api/mpi` 151 ms, `/api/compare` 170 ms)
- 6/6 tiêu chí nghiệm thu đạt
- 5 lỗi tìm thấy và đã sửa: tuyến đường lỗi ở 29 xã xa bưu cục, chưa dùng WeRouting, So sánh thiếu MPI, trắng trang khi bản đồ chưa có kích thước, thời gian tới bưu cục bị khung che

**Hình:** `05-bug-g4-01-truoc-khi-sua.jpg` và `06-bug-g4-01-sau-khi-sua.jpg` đặt cạnh nhau.

## Slide 11 — Demo trực tiếp

Theo `docs/demo-script-gd4.md`: Mỹ phẩm → chỉnh trọng số → bay tới Bạch Mai → So sánh 3 phường → thời gian tới bưu cục → đổi kiểu bản đồ → Ăn uống.

## Slide 12 — Hạn chế và GĐ5

- POI OSM thiếu ở ngoại thành; thời gian là ô tô, chưa phải xe máy giao hàng
- Chưa chọn khu vực trực tiếp từ bảng xếp hạng sang So sánh
- GĐ5: hoàn thiện báo cáo, slide chính thức, xử lý 4 tồn tại nhỏ trong biên bản kiểm thử
