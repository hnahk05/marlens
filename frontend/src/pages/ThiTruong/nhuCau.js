// Nhãn song ngữ và màu cho màn Thị trường & Nhu cầu. Backend chỉ trả mã (kieu, nhom, dac_trung).

// Kiểu khu vực (cụm). Chỉ 3 kiểu đặc thù có màu riêng: bản đồ nhiều hơn 3 màu thì người mù màu
// khó phân biệt; 2 kiểu "bình thường" dùng hai bậc xám, kèm tên trên thẻ và bấm thẻ để làm nổi.
// Phần "nhu cầu" là giả thuyết suy ra từ đặc trưng của cụm, cần khảo sát để kiểm chứng.
export const KIEU = {
  loi_do_thi: {
    color: '#257de0',
    vi: 'Lõi đô thị – thương mại',
    en: 'Urban core – commercial',
    moTa: ['Đông dân, dày đặc cửa hàng và doanh nghiệp.', 'Dense population, many shops and companies.'],
    nhuCau: [
      'Khách đa dạng, sức mua cao nhưng cạnh tranh gay gắt và mặt bằng đắt. Hợp cửa hàng chuyên biệt: thời trang, mỹ phẩm, điện tử.',
      'Diverse customers with strong spending power, but fierce competition and high rents. Suits specialty stores: fashion, beauty, electronics.',
    ],
  },
  du_lich: {
    color: '#f47230',
    vi: 'Du lịch – lưu trú',
    en: 'Tourism – hospitality',
    moTa: ['Nhiều khách sạn, điểm tham quan, vui chơi so với các loại điểm khác.', 'High share of hotels, attractions and leisure.'],
    nhuCau: [
      'Khách vãng lai và du khách: ăn uống, quà lưu niệm, cửa hàng tiện lợi mở khuya. Doanh thu theo mùa du lịch.',
      'Visitors and tourists: food, souvenirs, late-night convenience stores. Revenue follows the tourist season.',
    ],
  },
  san_xuat: {
    color: '#00b894',
    vi: 'Sản xuất – công nghiệp',
    en: 'Industrial',
    moTa: ['Tỉ lệ công ty sản xuất, chế biến cao.', 'High share of manufacturing companies.'],
    nhuCau: [
      'Công nhân, người lao động: bữa ăn giá rẻ, bách hóa, nhà trọ, điện thoại phổ thông. Mua sắm theo ca và dịp nhận lương.',
      'Factory workers: cheap meals, groceries, rental rooms, budget phones. Shopping follows shifts and paydays.',
    ],
  },
  dan_cu: {
    color: '#8a94a3',
    vi: 'Dân cư – ven đô',
    en: 'Residential – suburban',
    moTa: ['Mật độ dân trung bình, ít cửa hàng hơn trung tâm.', 'Medium density, fewer shops than the centre.'],
    nhuCau: [
      'Hộ gia đình: bách hóa, chợ, trường học, y tế, đồ gia dụng. Cơ hội cho cửa hàng tiện lợi và chuỗi bách hóa.',
      'Households: groceries, markets, schools, health care, home goods. Room for convenience stores and grocery chains.',
    ],
  },
  thua_dan: {
    color: '#d5dae1',
    vi: 'Miền núi – thưa dân',
    en: 'Mountain – sparse',
    moTa: ['Dân thưa, rất ít điểm bán trên bản đồ.', 'Sparse population, very few mapped shops.'],
    nhuCau: [
      'Nhu cầu thiết yếu, khoảng cách xa. Bán qua bưu cục và thương mại điện tử hợp hơn mở cửa hàng.',
      'Basic needs over long distances. Selling via post offices and e-commerce fits better than opening a store.',
    ],
  },
};

// Nhóm nhu cầu của chỉ số thiếu cung (khớp NHOM_NHU_CAU ở backend)
export const NHOM = {
  mua_sam: ['Mua sắm hằng ngày (chợ, siêu thị, tiện lợi)', 'Daily shopping (markets, supermarkets, convenience)'],
  an_uong: ['Ăn uống', 'Food & drink'],
  y_te: ['Y tế, nhà thuốc', 'Health, pharmacies'],
  giao_duc: ['Giáo dục', 'Education'],
  tai_chinh: ['Ngân hàng, ATM', 'Banks, ATMs'],
  thoi_trang: ['Thời trang', 'Fashion'],
  dien_tu: ['Điện thoại – điện tử', 'Phones – electronics'],
  my_pham: ['Mỹ phẩm', 'Cosmetics'],
  nha_cua: ['Nhà cửa – đời sống', 'Home & living'],
};

// Đặc trưng dùng để phân cụm, kèm cách hiện giá trị
export const DAC_TRUNG = {
  mat_do: { label: ['Mật độ dân', 'Population density'], unit: ['người/km²', 'people/km²'], digits: 0 },
  poi_km2: { label: ['Điểm POI trên km²', 'POIs per km²'], unit: ['', ''], digits: 2 },
  cong_ty_km2: { label: ['Công ty trên km²', 'Companies per km²'], unit: ['', ''], digits: 3 },
  ty_le_du_lich: { label: ['POI du lịch, lưu trú', 'Tourism POIs'], unit: ['%', '%'], pct: true },
  ty_le_san_xuat: { label: ['Công ty sản xuất', 'Manufacturing firms'], unit: ['%', '%'], pct: true },
};

// Mức thiếu cung: hai cực đỏ (thiếu) – xanh (dư), giữa là xám; luôn đi kèm chữ và biểu tượng.
export const MUC = {
  thieu: { color: '#dc3c3d', vi: 'Thiếu cung', en: 'Under-supplied' },
  can_bang: { color: '#c4c9cf', vi: 'Cân bằng', en: 'Balanced' },
  du: { color: '#257de0', vi: 'Dư cung (cạnh tranh)', en: 'Over-supplied (competitive)' },
  it_du_lieu: { color: '#eef0f3', vi: 'Chưa đủ dữ liệu', en: 'Not enough data' },
};
