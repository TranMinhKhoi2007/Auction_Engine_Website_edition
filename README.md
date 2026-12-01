# AuctionEngine

## Chạy trong VS Code

Mở thư mục chứa `package.json`. Dùng Node.js 24 trở lên. Trong Terminal chạy:

```powershell
npm install
npm run dev -- --host 0.0.0.0
```

Để thử hai máy cùng Wi-Fi, cả hai mở cùng địa chỉ **Network** do Vite in ra. Chủ phòng mở sàn bằng địa chỉ đó trước khi sao chép liên kết mời. Có thể dùng cửa sổ thường và cửa sổ ẩn danh trên một máy để đăng nhập hai tài khoản riêng.

## Dữ liệu và tài khoản

Máy chủ lưu dữ liệu tại `.auction-data/auction.sqlite`. Giữ nguyên thư mục này khi khởi động lại. Có thể cấu hình thư mục bằng `AUCTION_DATA_DIR`. Khi khởi tạo, máy chủ tạo tài khoản quản trị demo (đăng nhập `admin`, mật khẩu mặc định `admin`) và danh mục phiên mẫu. Đặt `AUCTION_ADMIN_PASSWORD` trước lần chạy đầu tiên nếu chia sẻ máy chủ. Thành viên đăng ký qua giao diện. Số dư và giao dịch dùng cho đồ án mô phỏng.

Máy chủ xác nhận lượt trả giá, chốt phiên và quyết toán ví. Trình duyệt nhận cập nhật khoảng mỗi giây. Thành viên có thể ký quỹ trong phòng chờ, chủ phòng bấm bắt đầu rồi các thành viên trả giá. Kết quả được lưu để xem lại sau khi tải lại trang.

## Kiểm tra bản build

```powershell
npm test
npm run build
npm run preview -- --host 0.0.0.0
```

Chế độ preview phục vụ cả trang đã build và API. Nếu muốn bạn bè ngoài mạng nội bộ cùng tham gia, cần chạy ứng dụng trên máy chủ Node có ổ lưu trữ bền vững và dùng chung một địa chỉ truy cập.
