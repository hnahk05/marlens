// Tên tiếng Anh cho các mã dữ liệu do API trả (tên tiếng Việt lấy từ CSDL).
// Tên tỉnh, xã/phường giữ nguyên tiếng Việt (tên riêng).

const EN = {
  // chỉ tiêu (ma_chi_tieu) và thành phần MPI
  chiTieu: {
    dan_so: 'Population',
    mat_do: 'Population density',
    dien_tich_km2: 'Area',
    so_diem_ban: 'Retail points',
    khoang_cach_buu_cuc: 'Distance to post office',
    so_doi_thu: 'Same-industry competitors',
    mpi: 'MPI',
  },
  donVi: {
    'người': 'people',
    'người/km²': 'people/km²',
    'km²': 'km²',
    'điểm': 'points',
    km: 'km',
  },
  nganh: {
    my_pham: 'Beauty – cosmetics',
    nha_cua: 'Home & living',
    thoi_trang: 'Fashion',
    bach_hoa: 'Grocery – food',
    dien_tu: 'Phones – electronics',
    an_uong: 'Food & beverage',
  },
  poi: {
    cho: 'Market',
    sieu_thi: 'Supermarket',
    tttm: 'Shopping mall',
    tien_loi: 'Convenience store',
    buu_cuc: 'Post office',
    my_pham: 'Cosmetics',
    nha_cua: 'Home goods',
    thoi_trang: 'Fashion',
    dien_tu: 'Electronics',
    an_uong: 'Food & drink',
  },
  // bảng nguồn dữ liệu (/api/sources), khóa theo cột "lop"
  lop: {
    'Ranh giới 34 tỉnh/thành phố': 'Boundaries of 34 provinces/cities',
    'Ranh giới 126 xã/phường Hà Nội': 'Boundaries of 126 Hà Nội communes/wards',
    'Dân số và diện tích (34 tỉnh)': 'Population and area (34 provinces)',
    'Dân số và diện tích (126 xã/phường Hà Nội)': 'Population and area (126 Hà Nội communes/wards)',
    'Điểm bán lẻ, bưu cục và đối thủ (POI Hà Nội)': 'Retail points, post offices and competitors (Hà Nội POI)',
  },
  ghiChu: {
    'Địa giới 2 cấp theo QĐ 19/2025/QĐ-TTg; CRS EPSG:4326; gồm Hoàng Sa, Trường Sa.':
      'Two-level boundaries per Decision 19/2025/QĐ-TTg; CRS EPSG:4326; includes Hoàng Sa and Trường Sa.',
    'Thí điểm cấp xã tại Hà Nội (ma_tinh = 01); CRS EPSG:4326.':
      'Commune-level pilot in Hà Nội (ma_tinh = 01); CRS EPSG:4326.',
    'Tổng hợp 34 tỉnh/TP ~113,6 triệu người (bao gồm dân số quản lý hành chính/tạm trú tại địa phương).':
      '34 provinces/cities, ~113.6 million people (including registered and temporary residents).',
    'Khớp 126/126 đơn vị và tổng dân số 8.807.523 người của TP Hà Nội.':
      'Matches all 126 units and Hà Nội’s total population of 8,807,523.',
    '6.998 điểm (Point, 10 mã loại); độ phủ OSM không đều ở ngoại thành (my_pham 21/126 xã, nha_cua 28/126 xã).':
      '6,998 points (10 categories); OSM coverage is uneven in suburban areas (my_pham 21/126, nha_cua 28/126 communes).',
  },
};

/** Tên theo ngôn ngữ: term(lang, 'nganh', 'my_pham', 'Làm đẹp – mỹ phẩm'). Không có bản dịch thì giữ tiếng Việt. */
export function term(lang, kind, code, vi) {
  if (lang !== 'en') return vi ?? code;
  return EN[kind]?.[code] ?? vi ?? code;
}

/** Đơn vị hành chính đứng trước tên: "Phường", "Xã" */
export function loaiDonVi(lang, loai) {
  if (lang !== 'en') return loai;
  return { 'Phường': 'Ward', 'Xã': 'Commune' }[loai] ?? loai;
}
