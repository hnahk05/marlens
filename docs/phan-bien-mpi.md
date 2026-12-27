# Câu hỏi phản biện MPI

Dùng để tập trả lời phần Hỗ trợ quyết định. Số liệu lấy từ [đánh giá MPI Đà Nẵng](../analysis/danh_gia_mpi_da_nang.md) (93 xã/phường có hạng, 7 chỉ tiêu, 7 ngành).

## 1. Vì sao chọn bảy chỉ tiêu này?

Chúng phản ánh bốn khía cạnh: **dân cư** (dân số, mật độ), **hoạt động thương mại** (điểm bán, sức mua ước lượng), **vận hành và cạnh tranh** (gần bưu cục, số đối thủ), và **du lịch** (điểm tham quan). Mỗi ngành dùng trọng số riêng, chỉ tiêu không liên quan có trọng số 0. Đây là biến đại diện chọn theo bài toán và dữ liệu sẵn có, không đo trực tiếp nhu cầu, thu nhập hay giá thuê.

## 2. Vì sao cần cả dân số và mật độ?

Dân số đo quy mô, mật độ đo mức tập trung. Ngũ Hành Sơn có 115.944 người nhưng chỉ khoảng 2.885 người/km²; An Hải ít dân hơn (82.635) nhưng khoảng 11.212 người/km². Hai chỉ tiêu tương quan cao (Spearman 0,90), nên yếu tố dân cư bị tính nặng hơn. Nhóm đã thử bỏ từng chỉ tiêu ở ngành Mỹ phẩm: top 10 vẫn giữ 9–10 khu vực, nhưng hạng 1 chuyển từ Thanh Khê sang Hải Châu.

## 3. Vì sao chọn bảy ngành này?

Đây là phạm vi thí điểm: năm nhóm hàng phổ biến trong thương mại điện tử, **Ăn uống** để đối chiếu mô hình phục vụ tại chỗ, và **Du lịch – lưu trú** vì hợp với Đà Nẵng. Cả bảy ánh xạ được sang loại điểm trên OpenStreetMap. Nhóm không nói đây là bảy ngành lớn nhất.

## 4. Trọng số mặc định có được học từ doanh thu không?

Không. Trọng số là giả định theo kịch bản, công bố để người dùng chỉnh. Mỹ phẩm dành 20% cho bưu cục; Ăn uống đặt bằng 0. Bách hóa đặt điểm bán bằng 0 vì siêu thị, cửa hàng tiện lợi đã là đối thủ. Du lịch đặt sức mua bằng 0 vì khách sạn 4–5 sao vừa nằm trong sức mua, vừa là đối thủ. Không gọi bộ trọng số này là tối ưu.

## 5. Vì sao dùng min–max thay cho z-score?

Min–max đưa người, người/km², số điểm và km về cùng thang 0–1, nên dễ giải thích đóng góp vào MPI 0–100. Chỉ tiêu nghịch dùng `1 − x`. Nếu mọi giá trị bằng nhau thì gán 0,5. Hạn chế: giá trị cực trị nén điểm của phần còn lại. Ví dụ Hải Châu có sức mua 203, Thanh Khê đứng thứ hai với 101, còn 66/94 xã/phường bằng 0. Khi mở rộng nên thử phân vị hoặc ngưỡng cố định.

## 6. Có phải ít đối thủ luôn tốt?

Không. Mô hình đặt chiều âm vì xét áp lực cạnh tranh với người mới, nhưng nhiều cửa hàng cũng có thể báo hiệu nhu cầu lớn. MPI chưa tách được hai ý này. Khi bỏ hẳn chỉ tiêu đối thủ ở ngành Mỹ phẩm, Thanh Khê vẫn hạng 1 và top 10 giữ 9/10. Ngược lại, điểm thành phần đối thủ bằng 0 nghĩa là **nhiều đối thủ nhất**, không phải không có đối thủ: Hội An có 572 điểm ăn uống.

## 7. OSM thiếu ở đâu? Số 0 có phải là thiếu dữ liệu không?

OSM là dữ liệu cộng đồng, độ phủ không đều. Chỉ **5/93** khu vực có ghi nhận cửa hàng mỹ phẩm, nhà cửa 9/93, ăn uống 51/93. `0` nghĩa là đã nạp loại này nhưng không ghi nhận điểm nào, không chứng minh thực tế không có cửa hàng. `null` nghĩa là không có giá trị để tính; thiếu chỉ tiêu có trọng số dương thì không xếp hạng. Vì vậy app ghi "chưa ghi nhận đối thủ trên bản đồ (có thể thiếu dữ liệu)" thay vì khen "ít đối thủ".

## 8. Nếu số 0 có thể là thiếu dữ liệu, sao vẫn cộng điểm đối thủ?

Đây là hạn chế thật: cả Thanh Khê và Hải Châu đang nhận trọn 10 điểm đối thủ ở ngành Mỹ phẩm. Nhóm giữ công thức để mọi khu vực tính cùng một cách, hiện cảnh báo, và kiểm tra bằng cách bỏ chỉ tiêu này (câu 6). Với Mỹ phẩm và Nhà cửa, nên xem chỉ tiêu đối thủ là chưa đủ tin cậy cho tới khi khảo sát hoặc bổ sung nguồn.

## 9. Kết quả có ổn định khi chỉnh trọng số không?

Trong 8 cấu hình đã thử cho Mỹ phẩm, Thanh Khê và Hải Châu luôn ở hai hạng đầu, top 10 giữ 8–10 khu vực. Hạng 1 có đổi: ưu tiên bưu cục hoặc sức mua thì Hải Châu dẫn đầu. Không nói kết quả ổn định với mọi bộ trọng số.

## 10. Vì sao Mỹ phẩm và Ăn uống có cùng top 5?

Cả hai đều ưu tiên dân cư và hoạt động bán lẻ, nên các phường trung tâm nổi bật. Khác biệt nằm ở khoảng cách: Hải Châu hơn An Hải 15,49 điểm ở Mỹ phẩm nhưng chỉ 0,58 điểm ở Ăn uống, vì Hải Châu đã có 499 điểm ăn uống. Ngành khác hẳn là Du lịch, với Sơn Trà dẫn đầu.

## 11. Vì sao sức mua dùng hệ số 3 và 5?

Không có số liệu thu nhập theo xã/phường, nên nhóm ước lượng: số ngân hàng/ATM + 3 × khách sạn 4–5 sao + 5 × trung tâm thương mại. Khách sạn cao cấp (63) và trung tâm thương mại (11) hiếm hơn nhiều so với ngân hàng/ATM (510) nên được hệ số lớn hơn. **3 và 5 là lựa chọn của nhóm, không phải hệ số đo được.** Khi bỏ hẳn sức mua ở ngành Mỹ phẩm, Thanh Khê vẫn hạng 1 và top 10 giữ 9/10.

## 12. Vì sao gộp điểm tham quan trong 50 m?

OSM vẽ từng ngôi tháp Mỹ Sơn thành một điểm, khiến Thu Bồn có 91 điểm và đứng đầu ngành Du lịch. Sau khi gộp, Thu Bồn còn 16 nơi và xuống hạng 7. Top 3 (Sơn Trà, Hải Vân, Bà Nà) giống nhau khi thử từ 30 đến 150 m. Hạn chế còn lại: nhiều điểm ở Hải Vân chỉ là điểm ngắm cảnh, và MPI chưa phân biệt nơi nổi tiếng với nơi ít người biết.

## 13. MPI có dự báo doanh thu hay xác suất thành công không?

Không. Thanh Khê đạt **80,28 cho Mỹ phẩm** nghĩa là đứng đầu trong cấu hình đang xét, không phải cơ hội thành công 80,28%. Mô hình chưa được kiểm định bằng doanh thu. Sau khi chọn khu vực, cần khảo sát nhu cầu, mặt bằng, chi phí và đối thủ thực tế.

## 14. Khoảng cách bưu cục có phải số phút trên bản đồ không?

Không. SQL lấy một điểm đại diện trong xã rồi tính khoảng cách địa lý tới bưu cục gần nhất, đơn vị km. Thời gian di chuyển ở màn hình So sánh là thông tin bổ sung, không vào điểm MPI.

## 15. Đề tài này liên quan gì tới thương mại điện tử?

MarLens giúp người bán online chọn nơi đặt kho hoặc điểm giao nhận: xếp hạng khu vực, xem vùng giao được trong 5–15 phút, rồi thử tính số đơn cần để hòa vốn theo từng kênh bán. Đà Nẵng đứng thứ 3 cả nước về chỉ số thương mại điện tử 2025. Chi tiết và nguồn: [MarLens trong thương mại điện tử](../analysis/thuong_mai_dien_tu.md).

## 16. Sao không đưa đơn hàng, phí giao, Shopee, TikTok Shop vào điểm MPI?

Nhóm chưa tìm được số liệu công khai theo xã/phường. Dùng một số chung cả nước thì thứ hạng không đổi, tự đặt số thì không có căn cứ. Vì vậy các yếu tố này nằm trong công cụ ước tính riêng, người dùng nhập số của shop mình. Phí giao lấy từ bảng giá GrabExpress (giao gần) và GHTK (cả nước), phí sàn lấy theo ngành của Shopee, TikTok Shop, tỷ lệ mua online 60% là mức cả nước. Số đơn, tiền bán, tiền nhập hàng là ví dụ để người dùng thay.

## 17. Khách ở cách 5–15 phút thì sao còn đặt online?

Một số mặt hàng vẫn hợp: đồ ăn, tạp hóa, hàng cần gấp, hoặc khi khách ngại đi. Vùng 5–15 phút chỉ dùng cho kiểu **Giao quanh shop**. Shop bán trên Shopee, TikTok Shop phục vụ khách cả nước nên app có kiểu **Bán cả nước**, tính phí theo nơi khách ở và không phụ thuộc vị trí trên bản đồ. Nhóm chưa có số liệu khảo sát về lý do khách ở gần đặt online.

## 18. Làm sao biết số trên slide khớp app?

Dùng cùng `seed.sql.gz`, `views.sql`, mã tỉnh `48`, mã ngành và bộ trọng số, rồi so với bảng ở màn hình Phân tích. Số trình bày hai chữ số thập phân, nhưng xếp hạng dùng điểm chưa làm tròn.
