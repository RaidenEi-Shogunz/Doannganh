# An toàn dữ liệu khi chạy và chia sẻ đồ án

## Chọn đúng môi trường

| Môi trường | Dữ liệu và cấu hình |
| --- | --- |
| Demo Windows | PostgreSQL cục bộ, tài khoản mẫu và tệp thực hành trong `.demo-local/`. Dùng `--check` để kiểm tra với dữ liệu tạm. |
| Demo Docker | Tên dự án Compose `doannganh-demo`. PostgreSQL dùng vùng lưu tạm. Chỉ cổng giao diện 8080 được công bố trên địa chỉ loopback. |
| Phát triển | `npm run setup` tạo `backend/.env` riêng cho máy. Dùng PostgreSQL riêng và tài khoản có quyền phù hợp. |
| Compose có lưu dữ liệu | `npm run setup -- compose` tạo `.env` tại thư mục gốc. Giữ riêng mật khẩu, khóa ký và các volume dữ liệu. |
| Kiểm thử | `verify:win` tạo cụm PostgreSQL tách biệt. Chỉ chạy các bài HTTP thủ công với tài khoản thử được phép tạo và xóa cơ sở dữ liệu tạm. |

Tài khoản demo có mật khẩu công khai để chấm bài. Không đưa dữ liệu thật, thông tin định danh hay tài liệu của người học vào môi trường này. Không dùng dữ liệu mẫu để khởi tạo hệ thống vận hành.

## Cấu hình riêng

- Mỗi môi trường cần `DB_PASSWORD` và `JWT_SECRET` riêng. Lệnh tạo cấu hình không ghi đè tệp cũ. Cấu hình `JWT_EXPIRES_IN` nhận số nguyên dương kèm đơn vị `s`, `m`, `h` hoặc `d`, mặc định `8h`.
- Giữ khóa API ở backend. Không đặt bí mật trong mã React, biến `VITE_*`, đường dẫn Git hoặc ảnh minh họa.
- Để `TUTOR_EXTERNAL_ENABLED=false` khi làm việc với hồ sơ. Chỉ bật nhà cung cấp ngoài khi được phép chuyển nội dung liên quan cho bên thứ ba. Khi thử tích hợp, dùng câu hỏi và lịch sử hội thoại giả.
- Trước khi triển khai cho người dùng thật, cần rà lại quyền truy cập theo đơn vị, cấu hình HTTPS, nguồn CORS, quyền truy cập PostgreSQL, thư mục tệp, thời hạn lưu nhật ký và phương án sao lưu. Thử khôi phục trên môi trường riêng.

## Trước khi đẩy mã

```sh
git status --short
git diff --cached --stat
npm run check:public
npm run check:public -- --history
```

[Tệp loại trừ](.gitignore) giữ cấu hình riêng, dữ liệu chạy, tệp tải lên, tài liệu nộp, log và phần lớn tệp xuất ra khỏi Git. [Bộ kiểm tra](scripts/check-public.cjs) dò tên tệp, một số định dạng khóa, URL có mật khẩu, đường dẫn cá nhân và dữ liệu mẫu. Chế độ mặc định đọc các tệp đã đưa vào Git. Chế độ `--history` đọc các phiên bản tệp có thể truy cập từ các nhánh và thẻ trong bản clone hiện tại.

Cần đọc lại phần thay đổi trước khi commit, kể cả ảnh, tệp nhị phân và siêu dữ liệu tác giả. Kiểm tra mẫu không thể nhận ra mọi thông tin riêng tư. Với máy dùng chung, kiểm tra cấu hình email Git trước khi commit.

## Nếu phát hiện lộ thông tin

Thu hồi hoặc thay khóa liên quan ngay, xác định phạm vi ảnh hưởng rồi phối hợp với chủ kho để xử lý lịch sử và các bản sao. Việc xóa tệp ở commit mới vẫn để lại bản cũ trong lịch sử. Báo riêng cho chủ kho, chỉ nêu phiên bản, đường dẫn, hiện tượng và dữ liệu mô phỏng cần để kiểm tra. Không đăng khóa, cookie phiên hay hồ sơ thật lên Issues.
