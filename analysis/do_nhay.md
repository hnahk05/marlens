# Độ nhạy của MPI — Giai đoạn 3

> **Bản cũ (Hà Nội, 5 chỉ tiêu, 6 ngành).** Giữ để đối chiếu với báo cáo các giai đoạn trước. Số liệu hiện tại: [đánh giá MPI Đà Nẵng](danh_gia_mpi_da_nang.md).

**Kịch bản:** Shop mỹ phẩm online khảo sát nơi mở điểm giao nhận ở Hà Nội (`01`). So sánh ba bộ trọng số trên cùng một tập địa bàn, không đổi chỉ tiêu hoặc dữ liệu giữa các lần tính. Thứ tự trọng số: **dân số / mật độ / điểm bán / bưu cục / đối thủ**.

**Cách đọc:** Top 10 gồm tối đa 10 địa bàn có MPI, sắp theo hạng; dùng mã xã để chọn đủ 10 nếu đồng hạng ở ranh giới. Số trùng là số mã xuất hiện trong cả hai nhóm, không yêu cầu giữ nguyên vị trí. `—` nghĩa là không có đủ kết quả để so sánh, khác với `0` vùng trùng.

## Dữ liệu và môi trường chạy

- **Dân cư và địa giới:** 126 xã/phường Hà Nội, số liệu năm 2025 của TV1.
- **POI:** [pois.geojson](../data/processed/pois.geojson) từ commit `303f99f`. Script nạp dữ liệu đã gán mã xã cho **6.998/6.998 POI**, trong đó có **108 bưu cục** và **85 POI mỹ phẩm**. Xem [báo cáo chất lượng dữ liệu](../data/data_quality.md) để biết độ phủ theo loại.
- **Cách chạy:** dùng nguyên hai view `chi_tieu_xa` và `poi_dem` từ commit TV2 `e231643` ([PR #7](https://github.com/hnahk05/marlens/pull/7)) trên PostgreSQL nhúng cục bộ (PGlite 0.6.1, PostGIS 3.7.0). Ba kịch bản dùng chung một bảng chỉ tiêu lấy từ CSDL, không mô phỏng POI và không điền `0` cho dữ liệu thiếu.

## Kết quả trên POI thật

| Kịch bản | Trọng số (%) | Có điểm MPI / tổng số | Số vùng trong top 10 | Trùng top 10 mặc định |
|---|---|---:|---:|---:|
| Mặc định Mỹ phẩm | 25 / 25 / 15 / 20 / 15 | 126/126 | 10 | 10 |
| Ưu tiên dân cư | 40 / 35 / 10 / 10 / 5 | 126/126 | 10 | 10 |
| Ưu tiên bưu cục | 15 / 15 / 10 / 50 / 10 | 126/126 | 10 | 9 |

- **Mặc định:** Bạch Mai đứng đầu (80,33 điểm), tiếp theo là Hoàn Kiếm (78,44) và Tương Mai (77,61).
- **Ưu tiên dân cư:** giữ đủ 10 địa bàn trong danh sách mặc định nhưng thứ tự thay đổi: Hoàn Kiếm lên hạng 1, Bạch Mai xuống hạng 2 và Văn Miếu – Quốc Tử Giám từ hạng 5 lên hạng 3.
- **Ưu tiên bưu cục:** Bạch Mai vẫn đứng đầu, Hà Đông lên hạng 3. Ngọc Hà vào top 10 ở hạng 10, thay Giảng Võ.

| Hạng | Mặc định Mỹ phẩm | Ưu tiên dân cư | Ưu tiên bưu cục |
|---:|---|---|---|
| 1 | Bạch Mai | Hoàn Kiếm | Bạch Mai |
| 2 | Hoàn Kiếm | Bạch Mai | Hoàn Kiếm |
| 3 | Tương Mai | Văn Miếu – Quốc Tử Giám | Hà Đông |
| 4 | Hà Đông | Hà Đông | Tương Mai |
| 5 | Văn Miếu – Quốc Tử Giám | Tương Mai | Văn Miếu – Quốc Tử Giám |
| 6 | Nghĩa Đô | Kim Liên | Nghĩa Đô |
| 7 | Thanh Xuân | Nghĩa Đô | Thanh Xuân |
| 8 | Kim Liên | Thanh Xuân | Kim Liên |
| 9 | Vĩnh Tuy | Vĩnh Tuy | Vĩnh Tuy |
| 10 | Giảng Võ | Giảng Võ | Ngọc Hà |

Các kết quả mô tả độ nhạy của mô hình đối với ba bộ trọng số trên bộ dữ liệu này. POI OpenStreetMap có độ phủ không đồng đều; khoảng cách bưu cục là khoảng cách địa lý do view tính, không phải thời gian giao hàng. Không dùng MPI để suy ra doanh thu hoặc kết luận địa điểm mở điểm giao nhận mà chưa khảo sát.

## Kiểm chứng tích hợp và chạy lại

Hàm `tinh_mpi_theo_nganh()` chạy được với trọng số mặc định của cả 6 ngành; mỗi ngành trả đủ 126 điểm. Kiểm thử trực tiếp router TV2 qua FastAPI TestClient: `GET /api/nganh` trả 6 ngành, `POST /api/mpi` trả danh sách xếp hạng và GeoJSON khớp mã xã ở cả 6 ngành; trọng số tùy chỉnh `2:3` chuẩn hóa thành `0,4:0,6`. Đây là lần chạy tích hợp cục bộ với router từ PR #7, không phải kết quả kiểm thử trên máy chủ của nhóm.

Để tái lập, dùng CSDL đã nạp ranh giới, dân số và POI bằng [script của TV1](../scripts/load_data.py), áp dụng `backend/sql/views.sql` từ PR #7 (nếu chưa có), cấu hình `DATABASE_URL` rồi chạy tại gốc repo:

```text
python -m analysis.do_nhay --database
```

Chế độ không có `--database` chỉ dùng CSV GĐ2 và dữ liệu mô phỏng để kiểm tra quy trình, không tái lập các số liệu trong báo cáo này.
