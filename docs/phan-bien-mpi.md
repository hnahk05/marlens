# Câu hỏi phản biện MPI

Dùng để tập trả lời phần Hỗ trợ quyết định. Số liệu dẫn chứng lấy từ [đánh giá MPI GĐ5](../analysis/danh_gia_mpi_gd5.md), không dùng các bảng mô phỏng làm kết quả thực tế.

## 1. Vì sao chọn năm chỉ tiêu này?

Chúng phản ánh ba khía cạnh cần khảo sát: **quy mô dân cư** (dân số, mật độ), **hoạt động bán lẻ** (điểm bán), và **điều kiện vận hành/cạnh tranh** (gần bưu cục, ít đối thủ cùng ngành ghi nhận). Với shop mỹ phẩm online, khoảng cách đến bưu cục liên quan trực tiếp đến kịch bản giao nhận. Đây là biến đại diện chọn theo bài toán và dữ liệu sẵn có. Chúng không đo trực tiếp sức mua, giá thuê hay nhu cầu mỹ phẩm.

## 2. Vì sao cần cả dân số và mật độ?

Dân số đo quy mô, mật độ đo mức tập trung. Hà Đông có dân số lớn, còn Hoàn Kiếm nổi bật về mật độ. Hai chỉ tiêu có thể tương quan, nên dùng chung có thể làm yếu tố dân cư chi phối. Nhóm công bố trọng số và thử một cấu hình ưu tiên dân cư; nếu mở rộng, cần đo tương quan và kiểm tra thứ hạng khi bỏ lần lượt từng biến.

## 3. Vì sao chọn đúng sáu ngành?

Đây là phạm vi thí điểm: năm nhóm hàng phổ biến trong thương mại điện tử Việt Nam theo căn cứ chọn ngành ở mục 7 của đặc tả nhóm (báo cáo Metric) và **Ăn uống** để đối chiếu một mô hình phục vụ tại chỗ. Sáu nhóm có thể ánh xạ sang các loại POI OSM và thiết lập trọng số riêng. Đây không phải tuyên bố sáu ngành lớn nhất ở Hà Nội, cũng không phải mọi ngành có thể áp dụng chung một mô hình.

## 4. Trọng số mặc định có được học từ doanh thu không?

Không. Trọng số là giả định có chủ đích theo kịch bản và được công bố để người dùng chỉnh. Mỹ phẩm dành 20% cho tiếp cận bưu cục; Ăn uống đặt tiêu chí này bằng 0 trong kịch bản mở quán. Bách hóa đặt trọng số điểm bán bằng 0 vì siêu thị/cửa hàng tiện lợi đã xuất hiện trong nhóm đối thủ, tránh tính hai vai trò cho cùng các POI đó. Không gọi bộ trọng số mặc định là tối ưu.

## 5. Vì sao dùng min–max thay cho z-score?

Min–max đưa người, người/km², số điểm và km về cùng thang 0–1, nên dễ giải thích tỷ trọng và đóng góp vào MPI 0–100. Nó giữ thứ tự của chỉ tiêu thuận; chỉ tiêu nghịch dùng `1 − x`, như khoảng cách càng gần thì điểm càng cao. Nếu mọi giá trị hợp lệ giống nhau, dùng 0,5 vì chỉ tiêu đó không phân biệt khu vực. Hạn chế: giá trị cực trị có thể nén điểm của phần lớn địa bàn; đổi tập dữ liệu hoặc kỳ quan sát có thể đổi điểm. Khi mở rộng nên thử chuẩn hóa theo ngưỡng cố định hoặc phân vị và đối chiếu thứ hạng.

## 6. Tại sao nhiều đối thủ lại làm giảm điểm? Có phải ít đối thủ luôn tốt?

Không. Mô hình đặt chiều âm vì đang xét áp lực cạnh tranh cho người mới. Nhiều cửa hàng cũng có thể báo hiệu nhu cầu hoặc cụm thương mại mạnh, điều mà MPI hiện chưa tách ra. Vì vậy dùng điểm đối thủ như một giả định có thể kiểm tra: giảm trọng số, quan sát thay đổi xếp hạng rồi khảo sát thực tế. Hoàn Kiếm có 895 POI Ăn uống được ghi nhận; điểm thành phần đối thủ bằng 0 ở kịch bản đó **không** có nghĩa là có 0 đối thủ.

## 7. OSM thiếu ở đâu? Số 0 có phải là thiếu dữ liệu không?

OSM là dữ liệu cộng đồng, độ phủ không đồng đều. Bộ demo ghi nhận mỹ phẩm ở **21/126** xã/phường, nhà cửa ở **28/126** và ăn uống ở **88/126**. Trong bảng POI, `0` nghĩa là đã nạp loại này nhưng không ghi nhận điểm nào tại xã; không chứng minh ngoài thực tế không có cửa hàng. `null` nghĩa là không có giá trị để tính. Nếu thiếu chỉ tiêu có trọng số dương, app báo thiếu và không xếp hạng; trọng số 0 thì chỉ tiêu không bắt buộc. 126 địa bàn có điểm chỉ chứng minh đầu vào đủ theo hợp đồng tính, không chứng minh độ phủ OSM đầy đủ.

## 8. Kết quả có ổn định khi chỉnh trọng số không?

Trong ba bộ đã thử cho Mỹ phẩm, ưu tiên dân cư giữ **10/10** địa bàn trong top 10 nhưng Hoàn Kiếm lên hạng 1. Ưu tiên bưu cục giữ **9/10**, Ngọc Hà vào thay Giảng Võ. Có thể dùng các địa bàn xuất hiện trong nhiều cấu hình làm danh sách khảo sát trước; không nói kết quả ổn định với mọi bộ trọng số.

## 9. Vì sao đổi sang Ăn uống mà top 5 vẫn là năm địa bàn đó?

Cả hai ngành vẫn ưu tiên dân cư và hoạt động bán lẻ, nên các khu đô thị nổi bật có thể giữ chỗ. Thứ tự vẫn đổi: Hoàn Kiếm từ hạng 2 xuống 5 khi bỏ điểm bưu cục và thay nhóm đối thủ, Tương Mai từ hạng 3 lên 2. Điểm Mỹ phẩm và Ăn uống không đo cùng một cấu hình, vì vậy không dùng chênh lệch giữa hai con số để kết luận ngành nào sinh lời hơn.

## 10. MPI có dự báo doanh thu hay xác suất kinh doanh thành công không?

Không. Đây là tổng điểm có trọng số trên các chỉ tiêu tương đối, không được huấn luyện hay kiểm định bằng doanh thu thực tế. Ví dụ Bạch Mai đạt **80,33 cho Mỹ phẩm** nghĩa là đứng đầu trong cấu hình đang xét; không có nghĩa là cơ hội thành công 80,33%. Sau khi chọn khu vực ưu tiên, cần khảo sát đơn hàng, nhu cầu, mặt bằng, chi phí vận hành và lưu lượng giao nhận.

## 11. Khoảng cách bưu cục trong MPI có phải số phút trên bản đồ không?

Không. SQL chọn một địa điểm đại diện nằm trong xã, chọn ứng viên bưu cục gần theo hình học rồi tính khoảng cách địa lý bằng PostGIS, đơn vị km. WeRouting ở màn hình So sánh tính lộ trình và thời gian di chuyển theo mạng đường; đây là thông tin bổ sung, không phải đầu vào của điểm MPI.

## 12. Làm sao biết số trên slide khớp app?

Dùng cùng `seed.sql`, hai view, mã tỉnh `01`, mã ngành và bộ trọng số. Lần đối chiếu GĐ5 gọi đúng `POST /api/mpi` mà màn hình Phân tích sử dụng, so điểm/hạng từng mã xã giữa bảng và GeoJSON, rồi đối chiếu top 5 hai ngành và top 10 ba kịch bản. Báo cáo ghi phiên bản code và dữ liệu, trình bày hai chữ số thập phân, nhưng xếp hạng bằng điểm chưa làm tròn.
