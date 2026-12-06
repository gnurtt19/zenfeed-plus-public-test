# Báo cáo lỗi ZenFeed Plus

1. Mở Bảng tin Facebook trên máy tính. Trong popup ZenFeed Plus, kiểm tra công tắc của loại thẻ cần thử. Công tắc quảng cáo áp dụng cho cả bài tài trợ và quảng cáo ở cột phải.
2. Mở **Gỡ lỗi và báo cáo** rồi chọn **Bắt đầu ghi**. Tiếp tục cuộn hoặc tái hiện lỗi trong cùng tab.
3. Nếu thẻ đáng lẽ phải ẩn mà vẫn hiện, chọn **Chọn thẻ trên Facebook** rồi nhấp vào tiêu đề hoặc vùng trống của thẻ trong 20 giây. Popup đóng để bạn chọn. Phím Escape hủy việc chọn. Nếu thẻ đã bị ẩn nhầm, bạn có thể bỏ qua bước này.
4. Mở lại popup, chọn loại lỗi và loại thẻ, rồi chọn **Xuất JSON**. Dừng và xoá phiên khi hoàn tất. Bạn quyết định có gửi tệp đó cho người bảo trì hay không.

Phiên ghi chạy trong bộ nhớ của một tab trong tối đa 10 phút. Tải lại hoặc rời Bảng tin sẽ xoá phiên. Nếu lỗi chỉ xuất hiện lúc tải trang, hãy bắt đầu ghi ngay sau khi tải lại. Công cụ sẽ kiểm tra lại một số thẻ đầu và ghi tiếp các thay đổi về sau.

## Dữ liệu dùng để sửa bộ lọc

- Phiên bản tiện ích và bộ quy tắc, dòng trình duyệt, phiên bản lớn của trình duyệt và Chromium, nhóm hệ điều hành, và ngôn ngữ hiển thị Facebook khi nhận diện được.
- Loại lỗi bạn chọn, công tắc và số lượng đã quét hoặc đã ẩn. Phần chọn thẻ phân biệt Bảng tin và cột phải. Báo cáo đánh dấu nhãn SVG, liên kết chỉ có tham số theo dõi, và tham chiếu trợ năng không tìm thấy.
- Tối đa 64 quyết định gần nhất, thời điểm tương đối trong phiên và tổng số lần gặp từng lý do. Các lý do giúp phân biệt công tắc đang tắt, cấu trúc chưa đủ, bộ lọc đã khớp và thẻ chưa khớp.
- Ví dụ, `pages.missing_controls` cho biết bộ lọc thấy dấu hiệu của mô-đun Trang nhưng thiếu nút cần để nhận diện an toàn. `filter_off` cho biết quy tắc khớp nhưng công tắc đang tắt.
- Khi bạn chọn thẻ, báo cáo thêm cấu trúc rút gọn. Gồm tên thẻ HTML và vai trò đã định sẵn, sự hiện diện của thuộc tính, và số phần tử trong mẫu đã giới hạn. Việc chọn chỉ xem thẻ, không thay đổi quyết định của bộ lọc.
- File JSON không chứa nội dung bài viết, tên người dùng, URL, HTML thô, giá trị thuộc tính, ID tài khoản hay chuỗi user agent. Extension không tự gửi báo cáo. Dữ liệu cho biết DOM của phiên quan sát khác các điều kiện đã biết ở đâu. Nó không xác nhận được nguyên nhân hay ý định của thay đổi phía Facebook.

## Đối chiếu quy tắc

Facebook Plus phân biệt mô-đun đề xuất bạn bè trong Feed với đề xuất ở Story và có quy tắc riêng cho Group và Page. uBlock Origin minh họa cách giới hạn bộ lọc theo mô-đun rồi chọn phần tử bao ngoài. ZenFeed Plus dùng các ý tưởng đó để kiểm tra tiêu đề được bản địa hóa và dấu hiệu cấu trúc trong Bảng tin desktop. Tin nhắn, yêu cầu kết bạn nhận được và các trang Facebook ngoài Bảng tin nằm ngoài phạm vi. [Facebook Plus Feed hooks](https://github.com/shajon-dev/Facebook-Plus/blob/main/src/Features/Feed/FBPFeedHooks.xm) · [uBlock Origin Facebook issue history](https://github.com/uBlockOrigin/uAssets/issues/3367) · [uAssets filter list](https://github.com/uBlockOrigin/uAssetsCDN/blob/main/filters/filters.txt#L243-L246).
