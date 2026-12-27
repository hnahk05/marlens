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
    suc_mua: 'Estimated spending power',
    so_diem_tham_quan: 'Attractions',
    so_poi: 'POIs',
    so_cong_ty: 'Companies',
    km_duong: 'Road length',
    mpi: 'MPI',
  },
  donVi: {
    'người': 'people',
    'người/km²': 'people/km²',
    'km²': 'km²',
    'điểm': 'points',
    'công ty': 'companies',
    km: 'km',
  },
  nganh: {
    my_pham: 'Beauty – cosmetics',
    nha_cua: 'Home & living',
    thoi_trang: 'Fashion',
    bach_hoa: 'Grocery – food',
    dien_tu: 'Phones – electronics',
    an_uong: 'Food & beverage',
    du_lich_luu_tru: 'Tourism – lodging',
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
    cua_hang_khac: 'Other shops and services',
    luu_tru: 'Hotels, lodging',
    du_lich: 'Attractions, heritage',
    giai_tri: 'Leisure, sports, parks',
    giao_duc: 'Schools, libraries',
    y_te: 'Health, pharmacies',
    ngan_hang: 'Banks, ATMs',
    ton_giao: 'Places of worship',
    co_quan: 'Public offices',
    giao_thong: 'Stops, parking, fuel',
  },
  // bảng nguồn dữ liệu (/api/sources), khóa theo cột "lop"
  lop: {
    'Địa giới tỉnh/thành phố': 'Province/city boundary',
    'Ranh giới 94 xã/phường/đặc khu': 'Boundaries of 94 communes/wards/special zone',
    'Dân số và diện tích toàn thành phố': 'City population and area',
    'Dân số và diện tích theo xã/phường': 'Population and area by commune/ward',
    'Đường phố, ngõ/kiệt': 'Streets and alleys',
    'Điểm tiện ích, bán lẻ, bưu cục và đối thủ (POI)': 'Amenities, retail, post offices and competitors (POI)',
    'Công ty': 'Companies',
  },
  // Ghi chú có số đếm do scripts/load_data.py sinh ra nên dịch theo lớp, không kèm số
  ghiChu: {
    'Địa giới tỉnh/thành phố': 'Two-level boundaries after the 2025 reorganisation. The Đà Nẵng outline is built from its 94 units and includes Hoàng Sa.',
    'Ranh giới 94 xã/phường/đặc khu': '23 wards, 70 communes and 1 special zone (Hoàng Sa).',
    'Dân số và diện tích toàn thành phố': '3,065,628 people, 11,859.59 km².',
    'Dân số và diện tích theo xã/phường': 'Figures from the 2025 commune-level reorganisation plans, published on the Ministry of Agriculture and Environment portal. The 94 units add up to about 1.9% more than Resolution 202/2025/QH15. Values that lost their trailing zero on the portal were corrected.',
    'Đường phố, ngõ/kiệt': 'Alleys nobody has mapped on OpenStreetMap are missing.',
    'Điểm tiện ích, bán lẻ, bưu cục và đối thủ (POI)': 'Dense in the inner city, sparse in mountain areas.',
    'Công ty': 'Each point records its source. Only companies mapped on open data, about 9.5% of the more than 61,000 active businesses (Đà Nẵng Department of Finance, Tuổi Trẻ, 17 Apr 2026). Sectors come from names and source categories. This is not a business registry.',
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
  return { 'Phường': 'Ward', 'Xã': 'Commune', 'Đặc khu': 'Special zone' }[loai] ?? loai;
}
