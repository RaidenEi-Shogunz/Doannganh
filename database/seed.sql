-- =====================================================================
-- seed.sql — Dữ liệu mẫu chuẩn học thuật Sau Đại học đa ngành
-- Chạy trên CSDL thử sau các migration TypeORM. Xem README.md.
-- Mật khẩu mẫu cho tất cả tài khoản demo: "password123"
-- (hash bcrypt bên dưới tương ứng với "password123", cost factor 10)
-- =====================================================================

-- 1. NGƯỜI DÙNG & TÀI KHOẢN DEMO ĐA NGÀNH
INSERT INTO nguoi_dung (ma_nd, ho_ten, email, mat_khau_hash, vai_tro, sdt) VALUES
  -- Quản trị viên
  ('0ad6f6cc-c904-4e7f-bda0-905e830989b1', 'Quản trị viên Hệ thống', 'admin1@example.test',
   '$2a$10$guUavIegxHBKkY8qwlivzOnoWkrsp8eFlzXeQH9ErrF5S0JGSIFj2', 'Admin', NULL),

  -- Giảng viên đa ngành
  ('6d7713bc-7ea6-417e-95d7-f2640746e6c5', 'Giảng viên mẫu 01', 'gv1@example.test',
   '$2a$10$guUavIegxHBKkY8qwlivzOnoWkrsp8eFlzXeQH9ErrF5S0JGSIFj2', 'GiangVien', NULL),
  ('e1a2b3c4-5d6e-7f8a-9b0c-1d2e3f4a5b6c', 'Giảng viên mẫu 02', 'gv2@example.test',
   '$2a$10$guUavIegxHBKkY8qwlivzOnoWkrsp8eFlzXeQH9ErrF5S0JGSIFj2', 'GiangVien', NULL),
  ('f2b3c4d5-6e7f-8a9b-0c1d-2e3f4a5b6c7d', 'Giảng viên mẫu 03', 'gv3@example.test',
   '$2a$10$guUavIegxHBKkY8qwlivzOnoWkrsp8eFlzXeQH9ErrF5S0JGSIFj2', 'GiangVien', NULL),
  ('d3c4b5a6-7f8e-9a0b-1c2d-3e4f5a6b7c8d', 'Giảng viên mẫu 04', 'gv4@example.test',
   '$2a$10$guUavIegxHBKkY8qwlivzOnoWkrsp8eFlzXeQH9ErrF5S0JGSIFj2', 'GiangVien', NULL),
  ('a4b5c6d7-8e9f-0a1b-2c3d-4e5f6a7b8c9d', 'Giảng viên mẫu 05', 'gv5@example.test',
   '$2a$10$guUavIegxHBKkY8qwlivzOnoWkrsp8eFlzXeQH9ErrF5S0JGSIFj2', 'GiangVien', NULL),
  ('b5c6d7e8-9f0a-1b2c-3d4e-5f6a7b8c9d0e', 'Giảng viên mẫu 06', 'gv6@example.test',
   '$2a$10$guUavIegxHBKkY8qwlivzOnoWkrsp8eFlzXeQH9ErrF5S0JGSIFj2', 'GiangVien', NULL),
  ('c6d7e8f9-0a1b-2c3d-4e5f-6a7b8c9d0e1f', 'Giảng viên mẫu 07', 'gv7@example.test',
   '$2a$10$guUavIegxHBKkY8qwlivzOnoWkrsp8eFlzXeQH9ErrF5S0JGSIFj2', 'GiangVien', NULL),
  ('d7e8f9a0-1b2c-3d4e-5f6a-7b8c9d0e1f2a', 'Giảng viên mẫu 08', 'gv8@example.test',
   '$2a$10$guUavIegxHBKkY8qwlivzOnoWkrsp8eFlzXeQH9ErrF5S0JGSIFj2', 'GiangVien', NULL),

  -- Học viên / NCS đa ngành
  ('c0d512ec-86b1-4acb-81c9-c3fce887cf08', 'Học viên mẫu 01', 'sv1@example.test',
   '$2a$10$guUavIegxHBKkY8qwlivzOnoWkrsp8eFlzXeQH9ErrF5S0JGSIFj2', 'HocVien', NULL),
  ('a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d', 'Học viên mẫu 02', 'sv2@example.test',
   '$2a$10$guUavIegxHBKkY8qwlivzOnoWkrsp8eFlzXeQH9ErrF5S0JGSIFj2', 'HocVien', NULL),
  ('b2c3d4e5-f6a7-8b9c-0d1e-2f3a4b5c6d7e', 'Học viên mẫu 03', 'sv3@example.test',
   '$2a$10$guUavIegxHBKkY8qwlivzOnoWkrsp8eFlzXeQH9ErrF5S0JGSIFj2', 'HocVien', NULL),
  ('c3d4e5f6-a7b8-9c0d-1e2f-3a4b5c6d7e8f', 'Học viên mẫu 04', 'sv4@example.test',
   '$2a$10$guUavIegxHBKkY8qwlivzOnoWkrsp8eFlzXeQH9ErrF5S0JGSIFj2', 'HocVien', NULL),
  ('d4e5f6a7-b8c9-0d1e-2f3a-4b5c6d7e8f9a', 'Học viên mẫu 05', 'sv5@example.test',
   '$2a$10$guUavIegxHBKkY8qwlivzOnoWkrsp8eFlzXeQH9ErrF5S0JGSIFj2', 'HocVien', NULL),
  ('e5f6a7b8-c90d-1e2f-3a4b-5c6d7e8f9a0b', 'Học viên mẫu 06', 'sv6@example.test',
   '$2a$10$guUavIegxHBKkY8qwlivzOnoWkrsp8eFlzXeQH9ErrF5S0JGSIFj2', 'HocVien', NULL)
ON CONFLICT (email) DO UPDATE SET
  ho_ten = EXCLUDED.ho_ten,
  sdt = EXCLUDED.sdt;

-- 2. CHUYÊN NGÀNH ĐÀO TẠO ĐA LĨNH VỰC (8 Chuyên ngành tiêu biểu)
INSERT INTO chuyen_nganh (ma_cn, ten_cn, trinh_do_dao_tao, so_tin_chi_ct) VALUES
  (1, 'Khoa học Máy tính & Trí tuệ Nhân tạo', 'TienSi', 90),
  (2, 'Quản trị Kinh doanh & Kinh tế số', 'TienSi', 90),
  (3, 'Tài chính - Ngân hàng & Công nghệ Tài chính (Fintech)', 'ThacSi', 60),
  (4, 'Luật Kinh tế & Quản trị Pháp lý Doanh nghiệp', 'ThacSi', 60),
  (5, 'Kỹ thuật Xây dựng & Công trình Thông minh', 'TienSi', 90),
  (6, 'Y tế Công cộng & Quản lý Y tế', 'TienSi', 90),
  (7, 'Ngôn ngữ học Ứng dụng & Phương pháp Giảng dạy (TESOL)', 'ThacSi', 60),
  (8, 'Công nghệ Sinh học & Y sinh Học', 'TienSi', 90)
ON CONFLICT (ma_cn) DO UPDATE SET
  ten_cn = EXCLUDED.ten_cn,
  trinh_do_dao_tao = EXCLUDED.trinh_do_dao_tao,
  so_tin_chi_ct = EXCLUDED.so_tin_chi_ct;

-- 3. HỒ SƠ GIẢNG VIÊN HƯỚNG DẪN ĐA NGÀNH
INSERT INTO giang_vien (ma_gv, hoc_ham, hoc_vi, chuyen_mon, so_ncs_dang_hd) VALUES
  ('6d7713bc-7ea6-417e-95d7-f2640746e6c5', 'Giáo sư', 'Tiến sĩ khoa học', 'Trí tuệ Nhân tạo & Xử lý Ngôn ngữ Tự nhiên', 2),
  ('e1a2b3c4-5d6e-7f8a-9b0c-1d2e3f4a5b6c', 'Phó Giáo sư', 'Tiến sĩ', 'Quản trị Chiến lược & Kinh tế số', 2),
  ('f2b3c4d5-6e7f-8a9b-0c1d-2e3f4a5b6c7d', 'Giáo sư', 'Tiến sĩ', 'Tài chính Doanh nghiệp & Kinh tế lượng', 1),
  ('d3c4b5a6-7f8e-9a0b-1c2d-3e4f5a6b7c8d', 'Phó Giáo sư', 'Tiến sĩ', 'Luật Thương mại Quốc tế & Sở hữu Trí tuệ', 1),
  ('a4b5c6d7-8e9f-0a1b-2c3d-4e5f6a7b8c9d', 'Tiến sĩ', 'Tiến sĩ', 'Kỹ thuật Kết cấu & Vật liệu Xây dựng Bền vững', 1),
  ('b5c6d7e8-9f0a-1b2c-3d4e-5f6a7b8c9d0e', 'Giáo sư', 'Tiến sĩ', 'Dịch tễ học & Y tế Công cộng', 1),
  ('c6d7e8f9-0a1b-2c3d-4e5f-6a7b8c9d0e1f', 'Phó Giáo sư', 'Tiến sĩ', 'Ngôn ngữ học Đối chiếu & Khảo thí Tiếng Anh', 1),
  ('d7e8f9a0-1b2c-3d4e-5f6a-7b8c9d0e1f2a', 'Tiến sĩ', 'Tiến sĩ', 'Công nghệ Gen Y sinh & Liệu pháp Tế bào', 1)
ON CONFLICT (ma_gv) DO UPDATE SET
  hoc_ham = EXCLUDED.hoc_ham,
  hoc_vi = EXCLUDED.hoc_vi,
  chuyen_mon = EXCLUDED.chuyen_mon;

-- 4. MÔN HỌC & CHUYÊN ĐỀ TIẾN SĨ ĐA NGÀNH
INSERT INTO mon_hoc (ma_mh, ten_mh, so_tin_chi, ma_cn, loai_hp) VALUES
  -- Môn chung & Khoa học máy tính
  (1, 'Phương pháp Nghiên cứu Khoa học Sau Đại học', 3, 1, 'BatBuoc'),
  (2, 'Học sâu Nâng cao & Ứng dụng', 3, 1, 'BatBuoc'),
  (3, 'Xử lý Ngôn ngữ Tự nhiên & LLM Agents', 3, 1, 'TuChon'),
  (4, 'Chuyên đề Tiến sĩ 1 (CNTT): Kiến trúc RAG và Vector Database', 3, 1, 'BatBuoc'),
  (5, 'Chuyên đề Tiến sĩ 2 (CNTT): Độ tin cậy & Liêm chính Học thuật AI', 3, 1, 'BatBuoc'),

  -- Quản trị kinh doanh
  (6, 'Kinh tế lượng Nâng cao & Phân tích Dữ liệu Kinh doanh', 3, 2, 'BatBuoc'),
  (7, 'Quản trị Chiến lược Doanh nghiệp trong Kỷ nguyên số', 3, 2, 'BatBuoc'),
  (8, 'Chuyên đề Tiến sĩ (QTKD): Đổi mới Sáng tạo & Hành vi Tiêu dùng Số', 3, 2, 'BatBuoc'),

  -- Tài chính - Ngân hàng
  (9, 'Mô hình Định giá Tài sản & Quản trị Rủi ro Tài chính', 3, 3, 'BatBuoc'),
  (10, 'Công nghệ Tài chính (Fintech) & Ngân hàng Số', 3, 3, 'TuChon'),

  -- Luật Kinh tế
  (11, 'Pháp luật Cạnh tranh & Chống Độc quyền Quốc tế', 3, 4, 'BatBuoc'),
  (12, 'Pháp chế Doanh nghiệp & Quản trị Pháp lý Rủi ro ESG', 3, 4, 'BatBuoc'),

  -- Kỹ thuật Xây dựng
  (13, 'Mô hình hóa Kết cấu Công trình & Địa kỹ thuật Nâng cao', 3, 5, 'BatBuoc'),
  (14, 'Vật liệu Xây dựng Xanh & Công trình Bền vững', 3, 5, 'BatBuoc'),

  -- Y tế Công cộng
  (15, 'Dịch tễ học Nâng cao & Thống kê Sinh học', 3, 6, 'BatBuoc'),
  (16, 'Quản lý Chính sách Y tế & Kinh tế Y tế', 3, 6, 'BatBuoc')
ON CONFLICT (ma_mh) DO NOTHING;

-- 5. HỒ SƠ HỌC VIÊN / NCS ĐA NGÀNH (dữ liệu mô phỏng, không ghi giấy tờ tùy thân)
INSERT INTO hoc_vien (ma_hv, mshv, ma_chuyen_nganh, trinh_do, khoa_hoc, ngay_nhap_hoc, trang_thai,
  ngay_sinh, gioi_tinh, so_cccd, dia_chi, bang_cap_dau_vao, hinh_thuc_dao_tao, co_quan_cong_tac, ngoai_ngu, huong_nghien_cuu) VALUES
  ('c0d512ec-86b1-4acb-81c9-c3fce887cf08', 'NCS2024001', 1, 'TienSi', 'K2024', '2024-09-15', 'DangHoc',
    NULL, 'Nam', NULL, NULL, 'Thạc sĩ Khoa học Máy tính — ĐH Bách Khoa (2022)',
    'Tập trung toàn thời gian (03 năm / 36 tháng)', NULL,
    'IELTS Academic 7.0 (Đạt chuẩn >= 6.5)', 'Mô hình Ngôn ngữ Lớn (LLMs), Kiến trúc RAG và Phân tích Học vụ'),
  ('a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d', 'NCS2024002', 2, 'TienSi', 'K2024', '2024-09-15', 'DangHoc',
    NULL, 'Nữ', NULL, NULL, 'Thạc sĩ Quản trị Kinh doanh — ĐH Kinh tế Quốc dân (2023)',
    'Tập trung toàn thời gian (03 năm / 36 tháng)', NULL,
    'IELTS Academic 6.5 (Đạt chuẩn >= 6.5)', 'Chuyển đổi số doanh nghiệp, Kinh tế nền tảng và Quản trị dữ liệu lớn'),
  ('b2c3d4e5-f6a7-8b9c-0d1e-2f3a4b5c6d7e', 'HV2025010', 3, 'ThacSi', 'K2025', '2025-03-01', 'DangHoc',
    NULL, 'Nam', NULL, NULL, 'Cử nhân Tài chính — ĐH Ngoại thương (2019)',
    'Không tập trung toàn thời gian (04 năm / 48 tháng)', NULL,
    'TOEFL iBT 88 (Đạt chuẩn >= 79)', 'Fintech, Blockchain và Tài chính phi tập trung (DeFi)'),
  ('c3d4e5f6-a7b8-9c0d-1e2f-3a4b5c6d7e8f', 'HV2025022', 4, 'ThacSi', 'K2025', '2025-03-01', 'DangHoc',
    NULL, 'Nữ', NULL, NULL, 'Cử nhân Luật — ĐH Luật Hà Nội (2017)',
    'Không tập trung toàn thời gian (04 năm / 48 tháng)', NULL,
    'IELTS Academic 7.5 (Đạt chuẩn >= 6.5)', 'Luật Sở hữu Trí tuệ, Bảo hộ Sáng chế AI và Quy định Dữ liệu xuyên biên giới'),
  ('d4e5f6a7-b8c9-0d1e-2f3a-4b5c6d7e8f9a', 'NCS2023005', 5, 'TienSi', 'K2023', '2023-10-10', 'DangHoc',
    NULL, 'Nam', NULL, NULL, 'Thạc sĩ Kỹ thuật Xây dựng — ĐH Xây dựng Hà Nội (2020)',
    'Tập trung toàn thời gian (03 năm / 36 tháng)', NULL,
    'VSTEP Bậc 4 / B2 (Trường ĐH Sư Phạm)', 'Vật liệu xây dựng bền vững, IoT trong giám sát kết cấu công trình'),
  ('e5f6a7b8-c90d-1e2f-3a4b-5c6d7e8f9a0b', 'NCS2024008', 6, 'TienSi', 'K2024', '2024-09-15', 'DangHoc',
    NULL, 'Nữ', NULL, NULL, 'Thạc sĩ Y tế Công cộng — ĐH Y Hà Nội (2021)',
    'Tập trung toàn thời gian (03 năm / 36 tháng)', NULL,
    'IELTS Academic 7.0 (Đạt chuẩn >= 6.5)', 'Dịch tễ học phân tử, Giám sát dịch bệnh bằng AI và Phân tích dữ liệu y tế lớn')
ON CONFLICT (ma_hv) DO UPDATE SET
  mshv = EXCLUDED.mshv,
  trinh_do = EXCLUDED.trinh_do,
  khoa_hoc = EXCLUDED.khoa_hoc,
  ma_chuyen_nganh = EXCLUDED.ma_chuyen_nganh,
  ngay_sinh = EXCLUDED.ngay_sinh,
  gioi_tinh = EXCLUDED.gioi_tinh,
  so_cccd = EXCLUDED.so_cccd,
  dia_chi = EXCLUDED.dia_chi,
  bang_cap_dau_vao = EXCLUDED.bang_cap_dau_vao,
  hinh_thuc_dao_tao = EXCLUDED.hinh_thuc_dao_tao,
  co_quan_cong_tac = EXCLUDED.co_quan_cong_tac,
  ngoai_ngu = EXCLUDED.ngoai_ngu,
  huong_nghien_cuu = EXCLUDED.huong_nghien_cuu;

-- 6. ĐĂNG KÝ MÔN HỌC & ĐIỂM SỐ MẪU
INSERT INTO dangky_monhoc (ma_hv, ma_mh, hoc_ky_nam_hoc, diem, trang_thai) VALUES
  ('c0d512ec-86b1-4acb-81c9-c3fce887cf08', 1, 'HK1 (2024-2025)', 9.0, 'DaHoanThanh'),
  ('c0d512ec-86b1-4acb-81c9-c3fce887cf08', 2, 'HK1 (2024-2025)', 9.2, 'DaHoanThanh'),
  ('c0d512ec-86b1-4acb-81c9-c3fce887cf08', 3, 'HK2 (2024-2025)', 9.5, 'DaHoanThanh'),
  ('a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d', 1, 'HK1 (2024-2025)', 8.8, 'DaHoanThanh'),
  ('a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d', 6, 'HK1 (2024-2025)', 9.0, 'DaHoanThanh'),
  ('a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d', 7, 'HK2 (2024-2025)', 9.3, 'DaHoanThanh')
ON CONFLICT DO NOTHING;

-- 7. ĐỀ TÀI LUẬN ÁN TIẾN SĨ / LUẬN VĂN THẠC SĨ ĐA NGÀNH
INSERT INTO de_tai (ma_dt, ten_dt, ma_hv, ma_gvhd, ma_gvhd2, trang_thai, ngay_dang_ky, ngay_du_kien_bao_ve) VALUES
  -- 1. CNTT / AI
  ('11111111-2222-3333-4444-555555555555',
   'Nghiên cứu kiến trúc RAG và Vector Search thế hệ mới tối ưu hóa xử lý văn bản quy chuẩn giáo dục đại học',
   'c0d512ec-86b1-4acb-81c9-c3fce887cf08',
   '6d7713bc-7ea6-417e-95d7-f2640746e6c5',
   'e1a2b3c4-5d6e-7f8a-9b0c-1d2e3f4a5b6c',
   'DangThucHien',
   '2024-09-15',
   '2026-11-20'),

  -- 2. Quản trị kinh doanh
  ('22222222-3333-4444-5555-666666666666',
   'Tác động của chuyển đổi số và năng lực động đến hiệu quả kinh doanh của các doanh nghiệp bán lẻ tại Việt Nam',
   'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d',
   'e1a2b3c4-5d6e-7f8a-9b0c-1d2e3f4a5b6c',
   'f2b3c4d5-6e7f-8a9b-0c1d-2e3f4a5b6c7d',
   'DangThucHien',
   '2024-09-15',
   '2027-06-30'),

  -- 3. Tài chính - Ngân hàng
  ('33333333-4444-5555-6666-777777777777',
   'Ứng dụng học máy trong phát hiện gian lận giao dịch thẻ ngân hàng và bảo vệ người tiêu dùng số',
   'b2c3d4e5-f6a7-8b9c-0d1e-2f3a4b5c6d7e',
   'f2b3c4d5-6e7f-8a9b-0c1d-2e3f4a5b6c7d',
   NULL,
   'ChoDuyet',
   '2025-03-10',
   '2026-12-15'),

  -- 4. Kỹ thuật Xây dựng
  ('44444444-5555-6666-7777-888888888888',
   'Nghiên cứu ứng xử động lực học và độ bền mỏi của cầu dây văng dưới tác động của tải trọng gió bão và động đất',
   'd4e5f6a7-b8c9-0d1e-2f3a-4b5c6d7e8f9a',
   'a4b5c6d7-8e9f-0a1b-2c3d-4e5f6a7b8c9d',
   NULL,
   'DuDKBaoVe',
   '2023-10-10',
   '2026-09-25'),

  -- 5. Y tế Công cộng
  ('55555555-6666-7777-8888-999999999999',
   'Đánh giá hiệu quả mô hình can thiệp sức khỏe tâm thần học đường dựa trên công nghệ số tại các đô thị lớn',
   'e5f6a7b8-c90d-1e2f-3a4b-5c6d7e8f9a0b',
   'b5c6d7e8-9f0a-1b2c-3d4e-5f6a7b8c9d0e',
   NULL,
   'DangThucHien',
   '2024-09-15',
   '2027-08-30')
ON CONFLICT (ma_dt) DO NOTHING;

-- 8. TIẾN ĐỘ BÁO CÁO 6 THÁNG ĐỊNH KỲ
INSERT INTO tien_do (ma_dt, lan_bao_cao, noi_dung, nhan_xet_gvhd, diem_so, danh_gia_kq, ngay_bao_cao) VALUES
  ('11111111-2222-3333-4444-555555555555', 1,
   'Hoàn thành tổng quan tài liệu khoa học về RAG Pipeline, phân tích 85 bài báo quốc tế liên quan và thiết kế kiến trúc hệ thống cơ sở tri thức Thông tư 18/2021.',
   'NCS bám sát kế hoạch nghiên cứu, kết quả tổng quan sâu sắc. Đồng ý nghiệm thu tiến độ đợt 1.',
   9.0, 'DatYeuCau', '2025-06-28'),
  ('11111111-2222-3333-4444-555555555555', 2,
   'Triển khai thuật toán Vector Search kết hợp Hybrid Dense-Sparse retrieval; hoàn thiện bản thảo bài báo gửi tạp chí IEEE/Scopus Q1.',
   'Tiến độ xuất sắc, kết quả thực nghiệm vượt mốc baseline 14.2%. Tiếp tục chuẩn bị hồ sơ chuyên môn.',
   9.5, 'XuatSac', '2025-12-25'),
  ('22222222-3333-4444-5555-666666666666', 1,
   'Khảo sát thực nghiệm 320 doanh nghiệp bán lẻ và ước lượng mô hình SEM (Structural Equation Modeling) về chuyển đổi số.',
   'Bộ dữ liệu mẫu đạt chuẩn, phương pháp xử lý số liệu chuẩn xác. Đạt yêu cầu.',
   9.0, 'DatYeuCau', '2025-06-30')
ON CONFLICT (ma_dt, lan_bao_cao) DO NOTHING;

-- 9. MINH CHỨNG BÀI BÁO KHOA HỌC ĐA LĨNH VỰC (SCOPUS/ISI/HDGSNN)
INSERT INTO bai_bao_khoa_hoc (ma_bb, ma_hv, tieu_de, ten_tapchi_hoithao, phan_loai, doi, issn, vai_tro_tac_gia, ngay_cong_bo, file_minh_chung) VALUES
  ('77777777-1111-2222-3333-444444444444',
   'c0d512ec-86b1-4acb-81c9-c3fce887cf08',
   'Enhancing Higher Education Governance using RAG and Large Language Models',
   'IEEE Transactions on Learning Technologies (Scopus Q1, IF: 4.2)',
   'Scopus',
   '10.1109/TLT.2026.012345',
   '1939-1382',
   'Tác giả chính (First Author)',
   '2026-02-15',
   'MinhChung_IEEE_Paper_2026.pdf'),
  ('88888888-2222-3333-4444-555555555555',
   'c0d512ec-86b1-4acb-81c9-c3fce887cf08',
   'Hybrid Dense-Sparse Vector Retrieval for Vietnamese Legal and Regulatory Documents',
   'Journal of Systems Architecture (ISI Q1, IF: 3.8)',
   'ISI',
   '10.1016/j.sysarc.2025.102890',
   '1383-7621',
   'Tác giả liên hệ (Corresponding Author)',
   '2025-11-10',
   'MinhChung_ISI_Paper_2025.pdf'),
  ('99999999-3333-4444-5555-666666666666',
   'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d',
   'Digital Transformation and Dynamic Capabilities in Emerging Retail Markets: Empirical Evidence from Vietnam',
   'Journal of Business Research (ISI Q1, IF: 10.5)',
   'ISI',
   '10.1016/j.jbusres.2025.114201',
   '0148-2963',
   'Tác giả chính (First Author)',
   '2025-12-05',
   'MinhChung_JBR_Paper_2025.pdf')
ON CONFLICT (ma_bb) DO NOTHING;

-- Văn bản và trích đoạn quy chế được nạp từ official-regulations.ts khi backend khởi động.

-- 11. HỘI ĐỒNG ĐÁNH GIÁ LUẬN ÁN TIẾN SĨ (7 THÀNH VIÊN CHUẨN ĐIỀU 14 TT 18)
INSERT INTO hoi_dong (ma_hd, ma_dt, cap_danh_gia, ngay_bao_ve, dia_diem, ket_qua, diem_tb) VALUES
  ('aaaa1111-bbbb-2222-cccc-333344445555',
   '44444444-5555-6666-7777-888888888888',
   'CapTruong',
   '2026-06-25 08:30:00+07',
   'Phòng Hội thảo A1 - Tầng 3, Nhà Hiệu bộ',
   'Đạt yêu cầu cấp bằng',
   9.45)
ON CONFLICT (ma_hd) DO NOTHING;

-- 12. THÀNH VIÊN HỘI ĐỒNG (7 Chuyên gia: 4 GS/PGS >= 50%, 2 chuyên gia ngoài trường, 2 phản biện)
INSERT INTO thanhvien_hoidong (ma_hd, ma_gv, chuc_danh, co_quan_ct, diem_tieu_chi_1, diem_tieu_chi_2, diem_tieu_chi_3, diem_tieu_chi_4, tong_diem, nhan_xet) VALUES
  ('aaaa1111-bbbb-2222-cccc-333344445555', '6d7713bc-7ea6-417e-95d7-f2640746e6c5', 'ChuTich', 'TrongCoSoDaoTao', 2.0, 2.9, 2.9, 1.9, 9.7, 'Luận án đạt chất lượng rất xuất sắc, phương pháp luận vững chắc.'),
  ('aaaa1111-bbbb-2222-cccc-333344445555', 'e1a2b3c4-5d6e-7f8a-9b0c-1d2e3f4a5b6c', 'PhanBien1', 'TrongCoSoDaoTao', 1.9, 2.8, 2.8, 1.8, 9.3, 'Bản thảo luận án công phu, có đóng góp mới rõ ràng.'),
  ('aaaa1111-bbbb-2222-cccc-333344445555', 'f2b3c4d5-6e7f-8a9b-0c1d-2e3f4a5b6c7d', 'PhanBien2', 'Đại học Quốc gia Hà Nội', 2.0, 2.9, 2.8, 1.8, 9.5, 'Công trình nghiên cứu có giá trị thực tiễn cao, phản biện đồng ý thông qua.'),
  ('aaaa1111-bbbb-2222-cccc-333344445555', 'd3c4b5a6-7f8e-9a0b-1c2d-3e4f5a6b7c8d', 'ThuKy', 'TrongCoSoDaoTao', 1.9, 2.8, 2.9, 1.9, 9.5, 'Hồ sơ đầy đủ, trả lời câu hỏi tự tin và thuyết phục.'),
  ('aaaa1111-bbbb-2222-cccc-333344445555', 'b5c6d7e8-9f0a-1b2c-3d4e-5f6a7b8c9d0e', 'UyVien', 'Viện Hàn lâm Khoa học & Công nghệ', 2.0, 2.8, 2.8, 1.8, 9.4, 'Đóng góp mới được kiểm chứng qua các bài báo quốc tế.'),
  ('aaaa1111-bbbb-2222-cccc-333344445555', 'c6d7e8f9-0a1b-2c3d-4e5f-6a7b8c9d0e1f', 'UyVien', 'TrongCoSoDaoTao', 1.9, 2.8, 2.9, 1.9, 9.5, 'Đồng ý cấp bằng Tiến sĩ cho NCS.'),
  ('aaaa1111-bbbb-2222-cccc-333344445555', 'd7e8f9a0-1b2c-3d4e-5f6a-7b8c9d0e1f2a', 'UyVien', 'TrongCoSoDaoTao', 1.8, 2.7, 2.8, 1.8, 9.1, 'Thuyết trình mạch lạc, kết cấu luận án chuẩn mực.')
ON CONFLICT (ma_hd, ma_gv) DO NOTHING;

-- Đồng bộ mã tự tăng sau khi nạp các mã cố định của bộ demo.
DO $$
BEGIN
  LOCK TABLE chuyen_nganh, mon_hoc IN SHARE ROW EXCLUSIVE MODE;
  IF (SELECT COALESCE(MAX(ma_cn), 0) FROM chuyen_nganh) >=
     (SELECT last_value + is_called::int FROM chuyen_nganh_ma_cn_seq) THEN
    PERFORM setval('chuyen_nganh_ma_cn_seq', MAX(ma_cn)) FROM chuyen_nganh;
  END IF;
  IF (SELECT COALESCE(MAX(ma_mh), 0) FROM mon_hoc) >=
     (SELECT last_value + is_called::int FROM mon_hoc_ma_mh_seq) THEN
    PERFORM setval('mon_hoc_ma_mh_seq', MAX(ma_mh)) FROM mon_hoc;
  END IF;
END $$;
