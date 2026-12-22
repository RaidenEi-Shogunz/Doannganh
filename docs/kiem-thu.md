# Kiểm thử đồ án

Bản dùng để đối chiếu gồm API NestJS 11, cổng React và PostgreSQL 16. Dữ liệu kiểm thử được tạo riêng. Có thể chạy lại theo [hướng dẫn cài đặt](../README.md#kiểm-thử) và xem [GitHub Actions](https://github.com/RaidenEi-Shogunz/Doannganh/actions/workflows/verify.yml) để kiểm tra các lần chạy tiếp theo.

## Kết quả đã ghi nhận

| Phép thử | Kết quả trên Windows x64 |
| --- | --- |
| Cài đặt từ bản clone GitHub trên Node.js 22.18, npm 10.9.3 | Biên dịch hai ứng dụng, mở giao diện, đăng nhập và đọc đúng hồ sơ DEMO60 |
| ESLint và kiểm tra kiểu backend | Đạt |
| Jest chạy riêng | 307/307 ca, 25 bộ |
| Jest kèm quy trình HTTP trên PostgreSQL | 308/308 ca, 26 bộ. Độ phủ dòng 86,31%, nhánh 71,04% |
| Dữ liệu mới và hai đường nâng cấp | 501 lượt đối chiếu HTTP cho mỗi đường chạy |
| Kiểm tra trình duyệt với dữ liệu nâng cấp | 493 lượt đối chiếu HTTP, tiếp theo là thao tác trên Edge |
| Giao diện theo vai trò | 56 lượt kiểm tra bố cục, gồm màn hình rộng 390 px. Không ghi nhận tràn ngang ở các lượt này |
| Khôi phục trên bản sao | Đối chiếu 10 báo cáo, người sở hữu, đường dẫn và mã SHA-256 của tệp |

Các lượt HTTP chạy lại nhiều tình huống trên các trạng thái dữ liệu ban đầu khác nhau. Bộ Jest tích hợp bao gồm các ca Jest chạy riêng. Không cộng các con số trong bảng thành tổng số chức năng.

## Cách đối chiếu AI Tutor

| Bộ thử | Quan sát |
| --- | --- |
| [Xếp hạng nguồn](../backend/test/rag-benchmark.js) | Tỉ lệ đúng ở vị trí đầu là 17/24 với trùng từ, 23/24 với TF-IDF và 24/24 với cơ chế truy xuất của Tutor |
| [Câu hỏi diễn đạt lại](../backend/test/tutor-cases.js) | Đạt 12 tình huống và 4 cách hỏi lại |
| [Bộ exam](../backend/test/tutor-exam.questions.json) | 10/10 câu khớp nguồn đầu và cụm từ cần có, 4/4 tình huống thiếu căn cứ được từ chối |
| [Bộ panel](../backend/test/tutor-panel.questions.json) | 8/8 câu khớp nguồn đầu và cụm từ cần có, 4/4 tình huống thiếu căn cứ được từ chối |

Bước dự đoán nhận tệp câu hỏi. Bước chấm mới dùng nhãn. Ví dụ dưới đây chạy từ thư mục gốc sau khi build. Khi chạy lại, chọn một tên tệp kết quả mới ở cả hai lệnh vì lệnh dự đoán không ghi đè kết quả cũ.

```sh
node backend/test/tutor-exam.cjs predict backend/test/tutor-panel.questions.json tutor-results-panel.json
node backend/test/tutor-exam.cjs grade tutor-results-panel.json backend/test/tutor-panel.labels.json --regression
```

Đây là các bộ hồi quy đã biết. Phép chấm nguồn và cụm từ không đánh giá toàn bộ lập luận. Khi dùng câu hỏi mới, cần đối chiếu thêm nội dung, phạm vi áp dụng, điều khoản chuyển tiếp và mức độ đầy đủ của câu trả lời.

## Các tình huống nên xem trong mã

- [Đăng ký và xét tốt nghiệp](../backend/e2e_real_test.js) kiểm tra quyền của các vai trò, cạnh tranh suất cuối, điều chỉnh điểm, chốt hồ sơ và vô hiệu hóa phiên cũ.
- [Kịch bản trên trình duyệt](../frontend/test/browser-smoke.mjs) theo dõi DEMO60 qua ba phiên. Sau khi giảng viên duyệt kỳ 1, Tutor đọc lại tiến độ và phòng đào tạo thấy điểm ưu tiên giảm từ 93 còn 91.
- [Đối chiếu cảnh báo](../backend/test/paired-outcomes.cjs) so sánh hai quy tắc trên cùng tập hồ sơ giả và cùng khoảng quan sát. Cần dữ liệu nhiều khóa có kết quả thực để đánh giá giá trị dự báo.
- [Kiểm tra khôi phục](../demo-win/recovery-check.cjs) dùng tệp mô phỏng. Mốc thời gian chạy trên một máy phụ thuộc cấu hình và tải hệ thống.
