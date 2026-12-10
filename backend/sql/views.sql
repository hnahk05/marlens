-- Hai VIEW cho MPI và bộ lọc (GĐ3) cùng index đi kèm (GĐ4). Chạy sau schema.sql; docker-compose chạy
-- các file trong thư mục này theo thứ tự tên nên lần khởi tạo đầu tự có VIEW.
-- CSDL đã có sẵn thì áp dụng lại bất cứ lúc nào (CREATE OR REPLACE, không mất dữ liệu):
--   docker compose exec -T db psql -U marlens -d marlens -f /docker-entrypoint-initdb.d/views.sql

-- poi_dem: số POI mỗi loại ở mỗi xã/phường. Có đủ mọi tổ hợp (xã, loại) của các loại
-- đã nạp, và ghi 0 tường minh khi xã không có điểm nào. MPI (app/mpi/indicators.py)
-- cần 0 tường minh vì không được suy ra 0 từ dòng bị thiếu.
CREATE OR REPLACE VIEW poi_dem AS
SELECT x.ma_xa, l.loai, COUNT(p.id)::int AS so_luong
FROM xa_phuong x
CROSS JOIN (SELECT DISTINCT loai FROM poi WHERE loai IS NOT NULL) l
LEFT JOIN poi p ON p.ma_xa = x.ma_xa AND p.loai = l.loai
GROUP BY x.ma_xa, l.loai;

-- chi_tieu_xa: so_diem_ban (chợ, siêu thị, TTTM, cửa hàng tiện lợi trong xã) và
-- khoang_cach_buu_cuc (km, từ một điểm nằm trong xã tới bưu cục gần nhất).
-- Chưa nạp POI thì so_diem_ban là NULL (không phải 0); chưa có bưu cục thì khoảng
-- cách NULL. Điểm đại diện dùng ST_PointOnSurface để luôn nằm trong xã (ST_Centroid
-- có thể rơi ra ngoài xã hình lõm). Phép <-> chọn ứng viên theo độ (xấp xỉ), còn
-- khoảng cách thật tính bằng geography (mét) rồi đổi ra km.
CREATE OR REPLACE VIEW chi_tieu_xa AS
SELECT x.ma_xa,
       CASE WHEN EXISTS (SELECT 1 FROM poi) THEN
         (SELECT COUNT(*)::int FROM poi p
          WHERE p.ma_xa = x.ma_xa AND p.loai IN ('cho', 'sieu_thi', 'tttm', 'tien_loi'))
       END AS so_diem_ban,
       bc.km AS khoang_cach_buu_cuc
FROM xa_phuong x
LEFT JOIN LATERAL (
  SELECT (ST_Distance(ST_PointOnSurface(x.geom)::geography, b.geom::geography) / 1000)::float8 AS km
  FROM poi b
  WHERE b.loai = 'buu_cuc'
  ORDER BY b.geom <-> ST_PointOnSurface(x.geom)
  LIMIT 1
) bc ON TRUE;

-- Index phục vụ hai VIEW trên (GĐ4, đo trên 126 xã Hà Nội: chi_tieu_xa 531 ms -> ~30 ms).
-- poi_ma_xa_loai_idx: đếm POI theo xã và loại không phải quét cả bảng poi mỗi xã.
-- poi_buu_cuc_geom_idx: tìm bưu cục gần nhất (<->) chỉ duyệt các điểm bưu cục,
-- không lướt qua hàng nghìn POI loại khác trong index GIST chung.
CREATE INDEX IF NOT EXISTS poi_ma_xa_loai_idx ON poi (ma_xa, loai);
CREATE INDEX IF NOT EXISTS poi_buu_cuc_geom_idx ON poi USING GIST (geom) WHERE loai = 'buu_cuc';
