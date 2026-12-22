# Quản lý đào tạo sau đại học

Ứng dụng theo dõi quá trình học cao học và nghiên cứu sinh, từ lúc tiếp nhận hồ sơ đến khi xét tốt nghiệp. Học viên có thể hỏi **AI Tutor** về quy chế hoặc những việc còn thiếu trong hồ sơ. Phòng đào tạo dùng **bảng phân tích học vụ** để tìm các trường hợp cần hỗ trợ và theo dõi kết quả sau mỗi lần xử lý.

[Chạy thử](#chạy-thử-trên-windows) · [Tài khoản mẫu](#tài-khoản-mẫu) · [Kịch bản DEMO60](#thử-với-hồ-sơ-demo60) · [Cài đặt riêng](#cài-đặt-để-phát-triển) · [Kiểm thử](#kiểm-thử) · [Bảo mật](SECURITY.md)

![Bảng phân tích với số liệu mô phỏng theo chuyên ngành và năm công bố](docs/images/phan-tich.png)

## Chạy thử trên Windows

Cần **Windows x64** và **Node.js từ 22.18** kèm npm. Lần chạy đầu cần Internet để tải thư viện và PostgreSQL nhúng. Bản demo tự tạo cấu hình, không cần cài PostgreSQL, tạo tài khoản dịch vụ AI hay xin khóa API.

```powershell
git clone https://github.com/RaidenEi-Shogunz/Doannganh.git
cd Doannganh
.\CHAY-DEMO.cmd
```

Nếu đã tải **Code → Download ZIP**, giải nén và mở `CHAY-DEMO.cmd` trong thư mục có `package.json`. Kho dùng định dạng Git SHA-256. Nếu Git báo không hỗ trợ định dạng này, hãy cập nhật Git hoặc dùng bản ZIP. Với kho riêng tư, tài khoản GitHub cần được cấp quyền đọc.

- Trình duyệt mở ở [127.0.0.1:5178](http://127.0.0.1:5178). Có thể khởi động bằng `npm.cmd run demo` trong PowerShell.
- Giữ cửa sổ lệnh trong lúc dùng. Nhấn **Ctrl+C** để đóng ứng dụng và PostgreSQL. Dữ liệu được giữ trong `.demo-local/` cho lần sau.
- Để kiểm tra cài đặt, đóng phiên demo rồi chạy `.\CHAY-DEMO.cmd --check`. Lệnh dùng cơ sở dữ liệu tạm, thử đăng nhập, đối chiếu hồ sơ mẫu và tự dừng.

### Tài khoản mẫu

Mật khẩu chung của **riêng bản demo** là `password123`. Các địa chỉ dưới đây là địa chỉ giả.

| Vai trò | Email | Nơi nên xem đầu tiên |
| --- | --- | --- |
| Nghiên cứu sinh | `ncs60@example.test` | Tổng quan, đề tài, AI Tutor |
| Giảng viên hướng dẫn | `gv60@example.test` | Báo cáo tiến độ của DEMO60 |
| Quản trị đào tạo | `admin1@example.test` | Phân tích học vụ, khóa K-DEMO |
| Cán bộ đối chiếu | `doichieu@example.test` | Kiểm tra chéo hồ sơ xét tốt nghiệp |

Không nhập dữ liệu cá nhân thật hoặc mở cổng demo ra Internet. Tài khoản này chỉ được tạo khi chạy bộ dữ liệu mẫu.

### Thử với hồ sơ DEMO60

Mở các vai trò bằng hồ sơ trình duyệt riêng, hoặc đăng xuất trước khi đổi người dùng. Các tab trong cùng một hồ sơ dùng chung phiên đăng nhập.

1. Đăng nhập **quản trị đào tạo**, mở **Phân tích**, chọn khóa `K-DEMO`. Khi dữ liệu vừa khởi tạo, DEMO60 có 10 kỳ chờ duyệt và điểm cảnh báo 93.
2. Đăng nhập **nghiên cứu sinh**. Mở đề tài rồi hỏi Tutor *“Em còn thiếu gì để được bảo vệ?”*. Đối chiếu câu trả lời với danh sách điều kiện trên trang đề tài.
3. Mở hội thoại mới, hỏi *“Theo TT18, nghiên cứu sinh báo cáo tiến độ mấy tháng một lần?”*. Mở thẻ nguồn để kiểm tra Điều 12. Hỏi thêm *“Học phí thạc sĩ năm nay là bao nhiêu?”* để kiểm tra cách Tutor xử lý khi thiếu thông báo của trường.
4. Đăng nhập **giảng viên**, mở báo cáo kỳ 1 của DEMO60, nhập điểm 8 và nhận xét, chọn **Đạt** rồi lưu.
5. Tải lại trang phân tích và hỏi lại Tutor. Khi kỳ đầu được duyệt, có 1/10 kỳ đạt, 9 kỳ chờ và điểm cảnh báo còn 91.

Điểm cảnh báo giúp sắp xếp thứ tự hỗ trợ. [Công thức](backend/src/analytics/risk-rules.ts) cộng điểm thời gian, minh chứng công bố và tiến độ. Trong ví dụ trên, hai phần đầu giữ ở 33 và 35 điểm. Phần tiến độ giảm từ 25 xuống 23. **Điểm 93 không có nghĩa là xác suất trễ hạn 93%.**

<details>
<summary>Xem trang tổng quan của nghiên cứu sinh mẫu</summary>

![Hồ sơ DEMO60 trên trang tổng quan học vụ](docs/images/hoc-vien.png)

</details>

### Demo bằng Docker trên Linux, macOS hoặc Windows

Cần Node.js, npm và Docker có Compose v2. Khởi động Docker trước, sau đó chạy lệnh sau từ thư mục gốc.

```sh
npm run demo -- --docker
```

Mở [127.0.0.1:8080](http://127.0.0.1:8080) sau khi frontend khởi động. Dùng cùng tài khoản mẫu ở trên. PostgreSQL dùng bộ nhớ tạm và được tạo lại mỗi lần chạy. Nhấn **Ctrl+C** để dừng. Để gỡ các container demo, chạy `npm run demo -- --docker --stop`.

## Cách hệ thống hoạt động

```mermaid
flowchart LR
  U["Học viên · Giảng viên · Phòng đào tạo"] --> UI["React + TypeScript"]
  UI -->|"/api/v1"| API["NestJS · xác thực và phân quyền"]
  API --> HV["Hồ sơ, học phần, đề tài và xét tốt nghiệp"]
  API --> AI["AI Tutor"]
  API --> PT["Phân tích học vụ"]
  HV --> DB[("PostgreSQL")]
  AI --> DB
  AI --> VB["Kho điều khoản và liên kết nguồn"]
  PT --> DB
```

| Phân hệ | Mã nguồn | Chức năng chính |
| --- | --- | --- |
| Cổng học vụ | [Giao diện](frontend/src/pages) · [Gọi API](frontend/src/lib/api.ts) | Điều hướng theo vai trò, thông báo, biểu đồ, xuất báo cáo |
| Tài khoản | [Xác thực](backend/src/auth) · [Người dùng](backend/src/users) · [Tệp](backend/src/upload) | Quản lý phiên, kiểm tra vai trò và quyền truy cập |
| Đào tạo | [Hồ sơ](backend/src/ho-so) · [Học phần](backend/src/mon-hoc) · [Đơn học vụ](backend/src/don-hoc-vu) | Chương trình theo khóa, sĩ số, đăng ký, bảng điểm, xét duyệt |
| Nghiên cứu | [Đề tài](backend/src/de-tai) · [Tiến độ](backend/src/tien-do) · [Bài báo](backend/src/bai-bao) · [Hội đồng](backend/src/hoi-dong) | Phân công hướng dẫn, duyệt báo cáo và minh chứng, kiểm tra điều kiện bảo vệ |
| AI Tutor | [Truy xuất](backend/src/ai-tutor/rag.service.ts) · [Kho nguồn](backend/src/ai-tutor/official-regulations.ts) | Tra điều khoản, dẫn nguồn, đọc tiến độ theo quyền, ôn tập quy chế |
| Phân tích | [Cảnh báo và hỗ trợ](backend/src/analytics) · [Đánh giá trên cùng tập hồ sơ](backend/src/analytics/paired-evaluation.ts) | Phân tích theo khóa, theo dõi thời hạn, đối chiếu kết quả cảnh báo |

**Phạm vi Tutor.** Kho ban đầu gồm 19 đoạn tóm tắt từ 4 thông tư. Hệ thống kết hợp ngữ cảnh câu hỏi với tìm kiếm theo từ khóa và độ tương đồng TF-IDF. Khi có pgvector, hệ thống có thể lập chỉ mục véc-tơ trong PostgreSQL. Khi thiếu phần mở rộng này, bản demo vẫn tra cứu trong bộ nhớ. Hãy mở nguồn gốc và kiểm tra quy định áp dụng cho khóa tuyển sinh trước khi ra quyết định.

**Phạm vi số liệu.** Các ảnh và ví dụ dùng dữ liệu mô phỏng. Kết quả trên các bộ câu hỏi cố định cho biết khả năng xử lý những trường hợp đã thử. Độ chính xác trên hồ sơ và câu hỏi mới cần được đánh giá riêng.

## Cài đặt để phát triển

Phần này dành cho người muốn dùng cơ sở dữ liệu riêng và sửa mã. Nếu chỉ xem đồ án, có thể dừng sau phần chạy thử.

### Chạy trực tiếp với PostgreSQL

Dùng Node.js 22.18 trở lên và PostgreSQL 16. Trên macOS hoặc Linux thay `npm.cmd` bằng `npm`. Tại thư mục gốc, cài các gói theo tệp khóa phiên bản.

```powershell
npm.cmd ci
npm.cmd --prefix backend ci
npm.cmd --prefix frontend ci
npm.cmd run setup
```

Lệnh cuối tạo `backend/.env` từ [mẫu cấu hình](backend/.env.example), sinh riêng `DB_PASSWORD` và `JWT_SECRET`, giữ nguyên tệp nếu đã tồn tại.

1. Dùng công cụ quản trị PostgreSQL tạo tài khoản `qldt_dev` với mật khẩu khớp `DB_PASSWORD`. Tạo cơ sở dữ liệu trống `qldt_saudaihoc` thuộc tài khoản đó. Nếu dùng tên hoặc cổng khác, sửa các biến `DB_*` tương ứng.
2. Biên dịch backend và tạo quản trị viên đầu tiên. Lệnh tạo tài khoản chạy các [migration TypeORM](backend/src/migrations) và in mật khẩu khởi tạo trên terminal riêng. Lưu mật khẩu ở nơi an toàn và đổi sau khi đăng nhập.
3. Từ thư mục gốc, chạy lần lượt các lệnh sau.

```powershell
npm.cmd run build:backend
cd backend
node dist/config/create-admin.js admin@example.test
cd ..
npm.cmd run dev
```

| Thành phần | Địa chỉ phát triển |
| --- | --- |
| Giao diện Vite | [localhost:5173](http://localhost:5173) |
| API NestJS | `http://localhost:3000/api/v1` |
| Tài liệu API | [localhost:3000/api/docs](http://localhost:3000/api/docs) |

Giao diện chuyển tiếp các yêu cầu từ `/api` sang backend. Cấu trúc bảng được quản lý bằng migration, `synchronize` được tắt. **Không nhập thủ công** `database/schema.sql` hoặc `database/seed.sql` vào cơ sở dữ liệu này. Tệp đầu dùng để tham khảo, tệp sau dành cho môi trường mô phỏng.

### Docker Compose với dữ liệu lưu lâu dài

Đây là cấu hình riêng cho máy phát triển, dùng tệp `.env` ở **thư mục gốc** và volume riêng cho PostgreSQL cùng tệp tải lên. Dừng bản Docker demo để giải phóng cổng 8080. Cần các cổng 5432, 3000 và 8080 còn trống.

```sh
npm run setup -- compose
docker compose -f docker-compose.yml up -d --build
docker compose -f docker-compose.yml exec backend node dist/config/create-admin.js admin@example.test
```

Mở [localhost:8080](http://localhost:8080) khi API đã sẵn sàng. Chỉ chạy lệnh tạo quản trị viên lần đầu. Dừng bằng `docker compose -f docker-compose.yml down` để giữ volume. Cấu hình này không tự thêm tài khoản mẫu.

### Cấu hình AI Tutor

Bản demo luôn tắt dịch vụ AI bên ngoài. Để thử OpenRouter trong môi trường phát triển riêng, chỉ dùng dữ liệu giả. Đặt `TUTOR_EXTERNAL_ENABLED=true` và `OPENROUTER_API_KEY` trong `backend/.env` rồi khởi động lại backend. Có thể chọn mô hình bằng `OPENROUTER_MODEL`. Đọc [lưu ý về dữ liệu](SECURITY.md) trước khi bật. Các tính năng tra cứu cục bộ chạy được khi không có khóa.

## Kiểm thử

Sau khi cài thư viện, chạy từ thư mục gốc. Dùng `npm.cmd` trong PowerShell để tránh lỗi chặn `npm.ps1`.

| Lệnh | Nội dung kiểm tra |
| --- | --- |
| `npm.cmd run build:all` | Biên dịch API và giao diện |
| `npm.cmd --prefix backend run lint` | Quy tắc mã backend |
| `npm.cmd --prefix backend run typecheck` | Kiểu dữ liệu TypeScript |
| `npm.cmd --prefix backend test -- --runInBand` | Jest, không cần PostgreSQL |
| `npm.cmd run test:review` | Nguồn trích dẫn, từ chối khi thiếu căn cứ, dự báo công bố, xuất CSV |
| `node backend/test/rag-benchmark.js` | So sánh kết quả xếp hạng nguồn trên 24 câu cố định |
| `node backend/test/tutor-cases.js` | Câu hỏi quy chế và cách diễn đạt lại |
| `npm.cmd run check:public` | Tệp trong vùng chờ commit của Git |
| `npm.cmd run check:public -- --history` | Các tệp trong lịch sử Git cục bộ |

Các bài kiểm tra Tutor cần bản build backend. Hai lệnh cuối yêu cầu bản clone có thư mục `.git`.

### Kiểm thử trên Windows x64 với Microsoft Edge

Đóng bản demo trước khi chạy. Lệnh đầu cài các thư viện cần cho demo nếu còn thiếu. Lệnh thứ hai tạo PostgreSQL tạm trên cổng 56598, thử cả cơ sở dữ liệu mới và nâng cấp dữ liệu cũ. Lệnh cuối kiểm tra các vai trò qua trình duyệt và khôi phục bộ dữ liệu thử.

```powershell
.\CHAY-DEMO.cmd --check
npm.cmd run verify:win -- fresh upgrade controls browser integration
node demo-win/run.cjs --check --portal --final --semesters --recovery
```

Xem thêm [quy trình kiểm tra tự động](.github/workflows/verify.yml) và [cách đọc kết quả](docs/kiem-thu.md).

## Khi gặp lỗi

| Hiện tượng | Cách xử lý |
| --- | --- |
| PowerShell chặn chạy `npm.ps1` | Chạy `npm.cmd run demo` hoặc `.\CHAY-DEMO.cmd`. Có thể giữ nguyên chính sách PowerShell. |
| Không tải được thư viện | Kiểm tra kết nối tới npm và `cdn.sheetjs.com`. Chạy lại `npm.cmd ci` trong thư mục gói bị lỗi. |
| Cổng 5178 hoặc 56574 đã được dùng | Đóng phiên demo trước bằng Ctrl+C, sau đó mở lại. |
| Điểm DEMO60 khác 93 khi mở lại | Phiên Windows lưu các quyết định đã thực hiện. Dùng `--check` để kiểm tra bộ dữ liệu mới hoặc đổi tên `.demo-local` sau khi đóng demo để giữ bản cũ. |
| Đăng nhập mẫu bị từ chối | Kiểm tra đúng cổng của bản demo. Cơ sở dữ liệu phát triển riêng cần tài khoản tạo bằng `create-admin.js`. |
| Trình duyệt không lưu phiên | Mở giao diện theo đúng địa chỉ ở trên. Khi triển khai ngoài máy cục bộ cần HTTPS và chuyển tiếp `/api` cùng nguồn với giao diện. |

## Về kho mã nguồn

Bản GitHub được tách từ đồ án đã phát triển và chia commit theo từng phần để tiện đọc. Ngày commit là ngày đưa mã vào kho. Dùng phiên bản mới nhất của nhánh `main` khi cài đặt. Tệp báo cáo cá nhân, khóa dịch vụ và cơ sở dữ liệu trên máy tác giả được giữ riêng.
