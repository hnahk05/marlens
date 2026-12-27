-- Chạy lại nhiều lần được (run.bat chạy mỗi lần khởi động để nâng cấp CSDL cũ).
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS unaccent;

CREATE TABLE IF NOT EXISTS tinh (
  ma_tinh CHAR(2) PRIMARY KEY, ten TEXT NOT NULL, loai TEXT,
  dien_tich_km2 NUMERIC, dan_so INTEGER, ky TEXT, nguon TEXT,
  geom geometry(MultiPolygon, 4326));

CREATE TABLE IF NOT EXISTS xa_phuong (
  ma_xa CHAR(5) PRIMARY KEY, ten TEXT NOT NULL, loai TEXT,
  ma_tinh CHAR(2) REFERENCES tinh(ma_tinh),
  dien_tich_km2 NUMERIC, dan_so INTEGER, ky TEXT, nguon TEXT,
  geom geometry(MultiPolygon, 4326));

CREATE TABLE IF NOT EXISTS poi (id SERIAL PRIMARY KEY, ten TEXT, loai TEXT, ma_xa CHAR(5),
  geom geometry(Point, 4326));
ALTER TABLE poi ADD COLUMN IF NOT EXISTS dia_chi TEXT;
ALTER TABLE poi ADD COLUMN IF NOT EXISTS nguon TEXT;
-- Hạng sao của cơ sở lưu trú (thẻ stars của OpenStreetMap), NULL khi nguồn không ghi.
ALTER TABLE poi ADD COLUMN IF NOT EXISTS sao SMALLINT;

-- Công ty: gộp OpenStreetMap và Overture Maps, mỗi điểm ghi nguồn và mã gốc.
-- tin_cay: độ tin cậy 0-1 do Overture cung cấp, NULL với điểm OpenStreetMap.
CREATE TABLE IF NOT EXISTS cong_ty (
  id INTEGER PRIMARY KEY, ten TEXT NOT NULL, nhom TEXT NOT NULL, dia_chi TEXT,
  nguon TEXT NOT NULL, ma_goc TEXT, tin_cay REAL, ma_xa CHAR(5),
  geom geometry(Point, 4326));

-- Đường: id là mã way của OpenStreetMap; nhom: truc_chinh, duong_pho, ngo_hem.
CREATE TABLE IF NOT EXISTS duong (
  id BIGINT PRIMARY KEY, ten TEXT, loai TEXT, nhom TEXT NOT NULL,
  geom geometry(LineString, 4326));

-- Tổng chiều dài đường trong từng xã/phường, tính sẵn khi nạp (cắt theo ranh giới).
CREATE TABLE IF NOT EXISTS duong_xa (
  ma_xa CHAR(5), nhom TEXT, km REAL NOT NULL, PRIMARY KEY (ma_xa, nhom));

CREATE TABLE IF NOT EXISTS nguon_du_lieu (lop TEXT, nguon TEXT, ky TEXT, ghi_chu TEXT);

CREATE INDEX IF NOT EXISTS tinh_geom_idx ON tinh USING GIST (geom);
CREATE INDEX IF NOT EXISTS xa_phuong_geom_idx ON xa_phuong USING GIST (geom);
CREATE INDEX IF NOT EXISTS poi_geom_idx ON poi USING GIST (geom);
CREATE INDEX IF NOT EXISTS cong_ty_geom_idx ON cong_ty USING GIST (geom);
CREATE INDEX IF NOT EXISTS cong_ty_ma_xa_idx ON cong_ty (ma_xa);
CREATE INDEX IF NOT EXISTS duong_geom_idx ON duong USING GIST (geom);
