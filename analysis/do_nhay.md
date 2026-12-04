# Độ nhạy của MPI — Giai đoạn 3

**Kịch bản:** Shop mỹ phẩm online khảo sát nơi mở điểm giao nhận ở Hà Nội (`01`). So sánh ba bộ trọng số trên cùng một tập địa bàn, không đổi chỉ tiêu hoặc dữ liệu giữa các lần tính. Thứ tự trọng số: **dân số / mật độ / điểm bán / bưu cục / đối thủ**.

**Cách đọc:** Top 10 gồm tối đa 10 địa bàn có MPI, sắp theo hạng; dùng mã xã để chọn đủ 10 nếu đồng hạng ở ranh giới. Số trùng là số mã xuất hiện trong cả hai nhóm, không yêu cầu giữ nguyên vị trí. `—` nghĩa là không có đủ kết quả để so sánh, khác với `0` vùng trùng.

## Dữ liệu thật hiện có: dân số và mật độ

Nguồn: [CSV GĐ2](ket_qua_gd2.csv), số liệu 2025 của TV1. Lần chạy này không kết nối PostGIS và không có dữ liệu được xác nhận cho `so_diem_ban`, `khoang_cach_buu_cuc`, `so_doi_thu`. Cả ba kịch bản đều dùng các chỉ tiêu đó với trọng số dương, nên không khu vực nào có điểm MPI. Không thay dữ liệu thiếu bằng 0 hoặc tự bỏ các chỉ tiêu này.

| Kịch bản | Trọng số (%) | Có điểm MPI / tổng số | Số vùng trong top 10 | Trùng top 10 mặc định |
|---|---|---:|---:|---:|
| Mặc định Mỹ phẩm | 25 / 25 / 15 / 20 / 15 | 0/126 | 0 | — |
| Ưu tiên dân cư | 40 / 35 / 10 / 10 / 5 | 0/126 | 0 | — |
| Ưu tiên bưu cục | 15 / 15 / 10 / 50 / 10 | 0/126 | 0 | — |

## Mô phỏng để kiểm tra cách đếm top 10

Giữ phân bố dân số và mật độ của CSV GĐ2, thay tên và mã địa bàn, rồi gán **ba chỉ tiêu POI mô phỏng** dùng seed `20261203`. Không dùng bảng này để nhận định về POI hay vị trí kinh doanh thực tế ở Hà Nội.

| Kịch bản | Trọng số (%) | Có điểm MPI / tổng số | Số vùng trong top 10 | Trùng top 10 mặc định |
|---|---|---:|---:|---:|
| Mặc định Mỹ phẩm | 25 / 25 / 15 / 20 / 15 | 126/126 | 10 | 10 |
| Ưu tiên dân cư | 40 / 35 / 10 / 10 / 5 | 126/126 | 10 | 8 |
| Ưu tiên bưu cục | 15 / 15 / 10 / 50 / 10 | 126/126 | 10 | 5 |

- **Ưu tiên dân cư:** Vào nhóm: Vùng mô phỏng 033 (hạng 9), Vùng mô phỏng 021 (hạng 10). Rời nhóm: Vùng mô phỏng 032 (hạng cũ 7), Vùng mô phỏng 025 (hạng cũ 8).
- **Ưu tiên bưu cục:** Vào nhóm: Vùng mô phỏng 105 (hạng 5), Vùng mô phỏng 086 (hạng 6), Vùng mô phỏng 067 (hạng 8), Vùng mô phỏng 039 (hạng 9), Vùng mô phỏng 104 (hạng 10). Rời nhóm: Vùng mô phỏng 019 (hạng cũ 2), Vùng mô phỏng 023 (hạng cũ 4), Vùng mô phỏng 022 (hạng cũ 5), Vùng mô phỏng 068 (hạng cũ 9), Vùng mô phỏng 018 (hạng cũ 10).

## Chạy lại khi TV2 đã nạp POI

Tại gốc repo, với `app.db.get_conn()` đã cấu hình, dữ liệu đã nạp và hai view `chi_tieu_xa`, `poi_dem` đã có:

```text
python -m analysis.do_nhay --database
```

Lệnh in báo cáo từ CSDL ra màn hình. Sau khi xác nhận số vùng đủ dữ liệu và kết quả top 10, đối chiếu lại các địa bàn vào/rời nhóm trước khi dùng kết quả cho demo. Để tái lập báo cáo ngoại tuyến này, chạy `python -m analysis.do_nhay`.
