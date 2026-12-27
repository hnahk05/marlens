# MarLens trong thương mại điện tử

Viết ngày 27/12/2026. Mục này trả lời: người bán online dùng MarLens để làm gì, và nên bán qua kênh nào.

## Bối cảnh thị trường

| Số liệu | Giá trị | Nguồn |
|---|---|---|
| Quy mô bán lẻ thương mại điện tử Việt Nam 2025 | 31 tỷ USD, khoảng 11% tổng mức bán lẻ hàng hóa | [Thời báo Tài chính Việt Nam](https://thoibaotaichinhvietnam.vn/quy-mo-ban-le-linh-vuc-thuong-mai-dien-tu-uoc-dat-31-ty-usd-trong-nam-2025-191725.html) |
| Tỷ lệ dân mua sắm trực tuyến, cả nước, 2025 | khoảng 60% | Như trên |
| Chỉ số thương mại điện tử (EBI) 2025 của Đà Nẵng | hạng 3 cả nước, 28,1 điểm; Hà Nội 74,7, TP.HCM 73,5, trung bình 9,3 | [Việt Nam News](https://vietnamnews.vn/economy/1732784/ha-noi-tops-2025-e-business-index.html) |
| Giá trị giao dịch 4 sàn Shopee, TikTok Shop, Lazada, Tiki, 2025 | khoảng 458.160 tỷ đồng, tăng 26% | YouNet ECI, theo [Nhà đầu tư](https://nhadautu.vn/tiktok-shop-tang-truong-93-cuoc-dua-song-ma-voi-shopee-ngay-cang-ro-net-d103507.html) |
| Doanh số ngành làm đẹp trên sàn, 2025 | gần 74.400 tỷ đồng, tăng khoảng 30% | Metric, theo [Việt Nam News](https://vietnamnews.vn/economy/1778206/vietnamese-spend-nearly-3-billion-on-beauty-products-via-e-commerce-in-2025.html) |

Các đơn vị đo khác phạm vi và phương pháp nên không cộng hoặc so trực tiếp số của YouNet ECI với số của Metric.

Thị phần theo ngành năm 2025 (YouNet ECI, cùng nguồn Nhà đầu tư):

| Ngành | Shopee | TikTok Shop |
|---|---:|---:|
| Làm đẹp | 54,4% | 44,1% |
| Thời trang, phụ kiện | 46,1% | 53,1% |
| Điện tử, điện gia dụng | 73% | bài báo không nêu |
| Hàng tiêu dùng nhanh | 57% | 37% |

## Chọn kênh bán

| Kênh | Lợi thế | Chi phí, rủi ro | Hợp với |
|---|---|---|---|
| Shopee | Nhiều người mua sẵn, thị phần lớn nhất ở điện tử, hàng tiêu dùng | Phí sàn cao, cạnh tranh giá | Hàng tiêu chuẩn, khách tìm theo tên sản phẩm |
| TikTok Shop | Video ngắn, livestream; dẫn đầu ngành thời trang | Phí sàn cao, tốn công làm nội dung | Hàng cần xem dùng thử: thời trang, mỹ phẩm |
| Website, Facebook riêng | Không mất phí sàn, giữ được dữ liệu khách | Tự trả quảng cáo, tự lo giao hàng và niềm tin | Shop đã có khách quen |
| Điểm bán, điểm giao nhận | Khách nhận nhanh, xem hàng trực tiếp | Mặt bằng, nhân viên | Khu đông dân, đơn hàng dày |

Lợi thế và "hợp với" là nhận định của nhóm, dựa trên thị phần ở trên và đặc điểm từng kênh.

**Phí sàn:** tổng chi phí trên Shopee, TikTok Shop vào khoảng 23–24% doanh thu, tính thêm quảng cáo có thể vượt 25% ([VnBusiness](https://vnbusiness.vn/hai-ong-lon-shopee-va-tiktok-shop-cung-day-phi-san-cham-nguong-ky-luc-25-doanh-thu.html), 2026). Công ty chứng khoán SHS ước tính cao hơn, khoảng 32% ([VCCI](https://vcci.com.vn/tin-tuc/shopee-tiktok-shop-tang-manh-phi-san-nhieu-shop-cang-ban-cang-lo)), vì tính cả hỗ trợ phí vận chuyển và voucher. Phí thay đổi theo ngành hàng và thời điểm, người bán cần xem biểu phí chính thức của sàn.

## MarLens giúp gì cho người bán online

1. **Chọn khu vực đặt kho hoặc điểm giao nhận:** màn hình Phân tích xếp hạng xã/phường theo dân cư, bưu cục, đối thủ.
2. **Biết giao nhanh được tới đâu:** màn hình Vùng phục vụ vẽ vùng đi xe 5, 10, 15 phút và ước tính số dân trong vùng.
3. **Ước tính có đủ đơn để hòa vốn không:** công cụ **Ước tính bán online và giao hàng**, cùng màn hình.

### Cách tính của công cụ

```text
số đơn            = dân trong vùng × % mua online × % mua của shop × đơn mỗi khách
doanh thu         = số đơn × (1 − % giao không thành công) × giá trị đơn
còn lại mỗi đơn   = (1 − % giao không thành công) × giá trị đơn × (% lãi − % phí kênh) − phí giao
còn lại mỗi tháng = số đơn × còn lại mỗi đơn − chi phí cố định
đơn hòa vốn       = chi phí cố định / còn lại mỗi đơn
```

Đơn giao không thành công vẫn mất phí giao, không có doanh thu và phí kênh; giả định hàng nhận lại bán tiếp được.

Ví dụ với bộ số mặc định, bán qua sàn: mỗi đơn 250.000 đồng, lãi 40%, phí kênh 25%, phí giao 20.000 đồng, 5% giao không thành công. Còn lại mỗi đơn là `0,95 × 250.000 × 15% − 20.000 = 15.625` đồng. Với chi phí cố định 10 triệu đồng mỗi tháng, cần **640 đơn** để hòa vốn.

### Số nào là dữ liệu, số nào là giả định

| Số | Loại |
|---|---|
| Dân trong vùng | Ước tính từ dân số xã/phường và mạng đường |
| 60% dân mua online | Mức cả nước 2025, chưa có số riêng cho từng xã/phường |
| Phí sàn 25% | Mức chung theo báo chí, đổi theo ngành hàng |
| Tỷ lệ mua của shop, giá trị đơn, lãi, phí giao, tỷ lệ hoàn, chi phí cố định | **Ví dụ để minh họa**, người dùng phải thay bằng số của mình |

## Vì sao không đưa vào điểm MPI

Nhóm chưa tìm được nguồn công khai về đơn hàng, doanh số trên sàn hay hành vi mua online theo xã/phường. Dùng một con số chung cả nước cho mọi xã thì thứ hạng không đổi, còn tự đặt số cho từng xã thì không có căn cứ. Vì vậy công cụ này tách riêng và không ảnh hưởng điểm MPI.

Nếu có dữ liệu đơn hàng thật của một shop theo xã/phường, có thể dùng để kiểm tra lại trọng số MPI và thay các giả định trên.

## Giới hạn

- Tỷ lệ mua online ở vùng núi nhiều khả năng thấp hơn mức cả nước, nên công cụ có thể ước tính quá cao ở đó.
- Thời gian đi xe chưa gồm chuẩn bị hàng, kẹt xe và ghép nhiều đơn một chuyến.
- Không dùng cho ngành Du lịch – lưu trú, vì khách không phải dân trong vùng.
- Kết quả là phép tính thử, không phải dự báo doanh thu.
