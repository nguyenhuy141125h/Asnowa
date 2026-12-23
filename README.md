# SNOWA · Demo giao diện từ Laravel

Bản demo này lấy **HTML render từ Blade, CSS, JavaScript, hình ảnh và các breakpoint responsive** của dự án `C:\xampp\htdocs\laravelpro\snowa`. Giao diện máy tính và điện thoại dùng chung tài nguyên gốc tại `public/admin`, bao gồm sidebar thu gọn, menu trượt, POS, bảng dữ liệu và hộp thoại.

## Mở demo

Chạy trong `D:\Asnowa`:

```powershell
npm start
```

Mở **http://127.0.0.1:4173/sales.html** để xem POS hoặc **http://127.0.0.1:4173/** để xem tổng quan. Không cần `npm install`, PHP hay MySQL để chạy bản demo đã xuất. Nên mở qua máy chủ này thay vì `file://` để các bộ lọc AJAX và dữ liệu trình duyệt hoạt động nhất quán.

Trên điện thoại có thể xem bằng công cụ responsive của Chrome/Edge: nhấn F12 rồi Ctrl+Shift+M, chọn chiều rộng 390 hoặc 320 px. Máy chủ xem trước mặc định chỉ phục vụ trên máy này.

## Phạm vi

- Các trang chính: tổng quan, POS, đơn hàng, sản phẩm, danh mục, topping, kho, cảnh báo, phiếu nhập/xuất, khách hàng, khuyến mãi, báo cáo, nhân viên, quản lý, vai trò, bài viết, liên hệ, nhật ký, cài đặt và hồ sơ cá nhân.
- Các trang chi tiết/chỉnh sửa, phân trang và một số kỳ báo cáo được xuất sẵn trong `demo-snapshots`. Danh sách đầy đủ nằm ở `interface-manifest.json`.
- Giữ nguyên giao diện và JavaScript gốc. `public/js/laravel-demo.js` chỉ thay các lời gọi máy chủ bằng xử lý phục vụ trình diễn, tìm khách mẫu, trạng thái, lưu nội dung biểu mẫu, và thanh toán demo.
- Đơn mới tạo ở POS được lưu trong trình duyệt và xem được ở danh sách/chi tiết đơn. Các biểu đồ/báo cáo là ảnh chụp dữ liệu mẫu tại thời điểm xuất; chúng không tự tổng hợp lại các giao dịch demo mới.
- MoMo chỉ là mô phỏng, không kết nối ví hoặc tạo giao dịch thật. Màn hình đăng nhập giữ giao diện gốc; có thể nhập email đúng định dạng và mật khẩu bất kỳ để vào demo. Mật khẩu không được lưu.
- Các biểu mẫu quản trị lưu nội dung để trình diễn trên trình duyệt; không thực hiện nghiệp vụ backend, cập nhật MySQL hay thay đổi mã nguồn XAMPP. In phiếu và xuất CSV dùng dữ liệu mẫu.
- Đường dẫn cũ `tables.html` chuyển về POS vì bản Laravel hiện tại không có phân hệ bàn.

MySQL tại cổng cấu hình của XAMPP chưa chạy trong lúc đồng bộ. Vì vậy dữ liệu hiển thị được dựng từ migrations/seeders gốc trong một SQLite riêng tại `.export-cache/sample.sqlite`; không phải bản sao dữ liệu kinh doanh thật. Cache và database này không nằm trong gói website tĩnh.

## Đồng bộ lại từ XAMPP

```powershell
C:\xampp\php\php.exe scripts\export-laravel.php C:/xampp/htdocs/laravelpro/snowa --sample
node scripts/sync-interface.cjs
```

Lệnh đầu dùng dữ liệu mẫu riêng trong workspace. Lệnh thứ hai sao chép tài nguyên gốc và chuyển các đường dẫn Laravel thành đường dẫn HTML cục bộ. Các file HTML xuất ra sẽ được ghi lại khi đồng bộ. Không sửa trực tiếp `.export-cache` hoặc các bản chụp trong `demo-snapshots` nếu muốn giữ thay đổi qua lần đồng bộ tiếp theo.

Font Montserrat, Quicksand, DM Sans, Playfair Display cùng Font Awesome, QRCode.js và TinyMCE đã được đóng gói trong `public/vendor`. Nếu cần tải lại thư viện, dùng `node scripts/download-vendor.cjs`; gói TinyMCE được tải vào `.export-cache/tinymce.tgz` để giải nén vào `public/vendor/tinymce`.

## Kiểm tra và đóng gói

```powershell
npm run check
npm test
npm run build
```

`check` xác nhận tài nguyên cục bộ và CSS/JS khớp nguồn Laravel (chỉ chuyển URL font sang cục bộ). `test` dùng Chrome/Edge headless có sẵn trên Windows để kiểm tra các kích thước màn hình, đối chiếu bố cục với HTML Blade nguồn và chạy luồng POS. Kết quả/chụp màn hình nằm trong `artifacts`.

`build` tạo `.site`, chỉ chứa website tĩnh. Workflow GitHub Pages dùng thư mục này; không đưa công cụ xuất, cache hay SQLite lên website. Khi đẩy nhánh `main` lên GitHub, workflow tự cập nhật bản demo trên GitHub Pages.
