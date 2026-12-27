-- Hai VIEW cho MPI và bộ lọc (GĐ3) cùng index đi kèm (GĐ4), hàm la_ks_cao_cap (GĐ6). Chạy sau schema.sql; docker-compose chạy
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

-- la_ks_cao_cap: cơ sở lưu trú được coi là khách sạn 4–5 sao (chỉ tiêu sức mua, GĐ6).
-- Ưu tiên thẻ stars của OpenStreetMap (cột poi.sao). Dữ liệu hiện tại hầu như không có thẻ này,
-- nên dùng thêm quy tắc theo tên: khu nghỉ dưỡng (resort) và thương hiệu khách sạn cao cấp có mặt
-- ở Đà Nẵng, Hội An. Đây là ước lượng: bỏ sót khách sạn 4–5 sao mang tên thường, và có thể tính
-- nhầm vài resort nhỏ. Danh sách và lý do ghi ở docs/mpi.md.
CREATE OR REPLACE FUNCTION la_ks_cao_cap(loai TEXT, ten TEXT, sao SMALLINT) RETURNS BOOLEAN
LANGUAGE sql IMMUTABLE AS $$
  SELECT loai = 'luu_tru' AND (
    COALESCE(sao >= 4, FALSE)
    OR (COALESCE(ten, '') ~* ('resort|marriott|hyatt|intercontinental|sheraton|novotel|pullman|sofitel'
          || '|hilton garden|hilton da ?nang|meli[aá]|radisson|furama|vinpearl|crowne plaza|grand mercure'
          || '|naman|fusion|hoiana|new world|m(ư|u)(ờ|o)ng thanh luxury|(a|à) la carte|wyndham|m(o|ö)venpick'
          || '|ritz-carlton|four seasons|banyan tree|angsana|shilla|tia wellness|anantara|almanity|tapestry'
          || '|premier village')
        AND COALESCE(ten, '') !~* 'motel|hostel|homestay|nh(à|a) ngh(ỉ|i)|tru by hilton'
        AND COALESCE(sao, 4) >= 4)
  )
$$;

-- chi_tieu_xa: so_diem_ban (chợ, siêu thị, TTTM, cửa hàng tiện lợi trong xã) và
-- khoang_cach_buu_cuc (km, từ một điểm nằm trong xã tới bưu cục gần nhất).
-- Chưa nạp POI thì so_diem_ban là NULL (không phải 0); chưa có bưu cục thì khoảng
-- cách NULL. Điểm đại diện dùng ST_PointOnSurface để luôn nằm trong xã (ST_Centroid
-- có thể rơi ra ngoài xã hình lõm). Phép <-> chọn ứng viên theo độ (xấp xỉ), còn
-- khoảng cách thật tính bằng geography (mét) rồi đổi ra km.
-- GĐ6 thêm các cột ở cuối (CREATE OR REPLACE VIEW chỉ cho thêm cột vào cuối):
--   so_ngan_hang, so_ks_cao_cap, so_tttm: ba thành phần của sức mua;
--   suc_mua = so_ngan_hang + 3 × so_ks_cao_cap + 5 × so_tttm (điểm sức mua ước lượng, docs/mpi.md);
--   so_diem_tham_quan: số nơi tham quan, di tích, bảo tàng... (POI loại du_lich). Các điểm nối nhau dưới
--     50 m tính là một nơi: OpenStreetMap vẽ từng ngôi tháp Mỹ Sơn (A1, A2, B1...) thành điểm riêng, nếu
--     đếm thẳng thì xã Thu Bồn có 91 "điểm tham quan", nhiều nhất thành phố. Lý do chọn 50 m: docs/mpi.md.
CREATE OR REPLACE VIEW chi_tieu_xa AS
SELECT x.ma_xa,
       CASE WHEN co_poi.co THEN dem.so_diem_ban END AS so_diem_ban,
       bc.km AS khoang_cach_buu_cuc,
       CASE WHEN co_poi.co THEN dem.so_ngan_hang END AS so_ngan_hang,
       CASE WHEN co_poi.co THEN dem.so_ks_cao_cap END AS so_ks_cao_cap,
       CASE WHEN co_poi.co THEN dem.so_tttm END AS so_tttm,
       CASE WHEN co_poi.co THEN dem.so_ngan_hang + 3 * dem.so_ks_cao_cap + 5 * dem.so_tttm END AS suc_mua,
       CASE WHEN co_poi.co THEN COALESCE(tq.so_noi, 0) END AS so_diem_tham_quan
FROM xa_phuong x
CROSS JOIN (SELECT EXISTS (SELECT 1 FROM poi) AS co) co_poi
LEFT JOIN LATERAL (
  SELECT COUNT(*) FILTER (WHERE p.loai IN ('cho', 'sieu_thi', 'tttm', 'tien_loi'))::int AS so_diem_ban,
         COUNT(*) FILTER (WHERE p.loai = 'ngan_hang')::int AS so_ngan_hang,
         COUNT(*) FILTER (WHERE la_ks_cao_cap(p.loai, p.ten, p.sao))::int AS so_ks_cao_cap,
         COUNT(*) FILTER (WHERE p.loai = 'tttm')::int AS so_tttm
  FROM poi p
  WHERE p.ma_xa = x.ma_xa
    AND p.loai IN ('cho', 'sieu_thi', 'tttm', 'tien_loi', 'ngan_hang', 'luu_tru')
) dem ON TRUE
LEFT JOIN (
  SELECT ma_xa, COUNT(DISTINCT cum)::int AS so_noi
  FROM (
    SELECT ma_xa, ST_ClusterDBSCAN(ST_Transform(geom, 32649), eps := 50, minpoints := 1)
                  OVER (PARTITION BY ma_xa) AS cum
    FROM poi WHERE loai = 'du_lich' AND ma_xa IS NOT NULL
  ) c
  GROUP BY ma_xa
) tq ON tq.ma_xa = x.ma_xa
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
