# Gooo HCM Weekly Planner

Công cụ lịch trình du lịch độc lập trong một tệp HTML. Mở `index.html` trên trình duyệt, không cần cài phần mềm hay kết nối dịch vụ bên ngoài.

## Sử dụng

1. Nhập điểm đến và ngày đi.
   Ngày đi dùng định dạng `dd/mm/yyyy` trong ô textbox nhỏ gọn.
2. Sửa giờ và tên các điểm dừng mẫu; có thể thêm tối đa sáu điểm.
   Giờ nhập dạng chữ số, ví dụ `0830`, và ô sẽ tự chuyển thành `08:30`.
   Dùng một nút `⋯` cạnh địa điểm để mở menu chứa sắp xếp lên, sắp xếp xuống hoặc xóa địa điểm.
3. Nhập ghi chú ở cuối trang.
4. Chọn **Tải ảnh lịch trình** để xuất PNG gồm điểm đến, ngày đi, các địa điểm và ghi chú cá nhân; ảnh không có tên thương hiệu hay tiêu đề mẫu.

Phiên bản thứ hai rút gọn kích thước nút, nhãn và khoảng cách để toàn bộ công cụ vừa một màn hình trên điện thoại. Tiêu đề chính có khoảng cách `12px` với dòng hướng dẫn và `14px` với topbar ở màn hình thường. Lịch tự lưu trên trình duyệt của thiết bị hiện tại để tái sử dụng tuần sau. Không có tài khoản, tải logo, nhập/xuất JSON hay đồng bộ đám mây.

## Triển khai GitHub Pages

Workflow `.github/workflows/pages.yml` triển khai website từ nhánh `travel`: https://gooo-hcm-vn.github.io/website/


