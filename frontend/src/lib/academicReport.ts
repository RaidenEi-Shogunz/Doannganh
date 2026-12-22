import { analyticsApi, type AcademicReport } from './api';

export async function exportAcademicReport(scope: AcademicReport['scope']) {
  const [XLSX, {data}] = await Promise.all([import('xlsx'),analyticsApi.exportReport(scope)]);
  if (data.scope!==scope) throw new Error('Sai phạm vi báo cáo');
  const {overview, publicationTrends:trends, publicationProductivity:papers, totals, supervisorWorkload}=data;
  const slaWarnings=scope==='detail' ? data.slaWarnings || [] : [];
  const riskItems=scope==='detail' ? data.predictiveRisk || [] : [];
  const wb = XLSX.utils.book_new();

  if (overview) {
    const overviewRows = [
      ['Chỉ số', 'Giá trị'],
      ['Mã báo cáo', data.reportId],
      ['Phạm vi',scope==='detail'?'Nội bộ, có danh tính':'Tổng hợp'],
      ['Thời điểm lập (UTC)', data.exportedAt],
      ['Tổng học viên', overview.tongHocVien],
      ['NCS Tiến sĩ', overview.tongNcsTienSi],
      ['Học viên Thạc sĩ', overview.tongThacSi],
      ['Tổng đề tài', overview.tongDeTai],
      ['Đề tài chờ duyệt', overview.deTaiChoDuyet],
      ['Đề tài đang thực hiện', overview.deTaiDangLam],
      ['Đề tài đủ ĐK bảo vệ', overview.deTaiDuDKBaoVe],
      ['Đề tài đã bảo vệ', overview.deTaiDaBaoVe],
      ['Bài báo ISI/Scopus', overview.tongBaiBaoIsiScopus],
      ['Bài báo HĐGSNN', overview.tongBaiBaoHdgsnn],
      ['Ngày chốt công bố tự khai', overview.ngayChotCongBo],
      ['Loại khỏi thống kê vì thiếu ngày', overview.soBaiThieuNgay],
      ['Loại khỏi thống kê vì sau ngày chốt', overview.soBaiSauNgayChot],
      ['Tỷ lệ đề tài đã bảo vệ (%)', overview.tongDeTai ? overview.tyLeDaBaoVe : 'Chưa có đề tài'],
    ];
    const ws1 = XLSX.utils.aoa_to_sheet(overviewRows);
    XLSX.utils.book_append_sheet(wb, ws1, 'Tổng quan');
  }

  if (slaWarnings.length > 0) {
    const slaRows = [
      ['Họ tên', 'MSHV', 'Đề tài', 'Chuyên ngành', 'Tháng học thực tế', 'Ngày nghỉ ghi nhận', 'Lịch sử bảo lưu', 'Bài ISI / Scopus', 'BC gần nhất', 'Mức cảnh báo', 'Hạn theo dõi', 'Hạn tối đa', 'Tạm tính'],
      ...slaWarnings.map((w) => [w.hoTen, w.mshv, w.tenDt, w.chuyenNganh, w.soThangDaDaoTao, w.soNgayBaoLuuThucTe, w.thieuLichSuBaoLuu ? 'Cần đối chiếu' : 'Đủ dữ liệu', w.soBaiBaoIsiScopus, w.lanBaoCaoGanNhat || 'Chưa có', w.mucDoCanhBao, w.hanTheoDoi, w.hanToiDa, w.tamTinh ? 'Có' : 'Không']),
    ];
    const ws2 = XLSX.utils.aoa_to_sheet(slaRows);
    XLSX.utils.book_append_sheet(wb, ws2, 'Cảnh báo thời hạn');
  }

  if (riskItems.length > 0) {
    const riskRows = [
      ['Họ tên', 'MSHV', 'Đề tài', 'Chuyên ngành', 'Tháng thực tế', 'Ngày nghỉ ghi nhận', 'Lịch sử bảo lưu', 'Còn lại', 'Bài ISI / Scopus', 'BC tiến độ', 'Điểm TB', 'Điểm quy tắc', 'Mức độ rủi ro', 'Khuyến nghị', 'Khóa', 'Kỳ đạt', 'Kỳ đến hạn', 'Kỳ chờ duyệt', 'Thời gian /40', 'Công bố /35', 'Tiến độ /25', 'Hạn theo dõi'],
      ...riskItems.map((r) => [r.hoTen, r.mshv, r.tenDt, r.chuyenNganh, r.soThangThucTe, r.soNgayBaoLuuThucTe, r.thieuLichSuBaoLuu ? 'Cần đối chiếu' : 'Đủ dữ liệu', r.soThangConLaiToiDa, r.soBaiBaoIsiScopus, r.soBaoCaoTienDo, r.diemTbTienDo ?? 'Chưa có điểm', r.diemRuiRo, r.mucDoRuiRo, r.khuyenNghiHocVu, r.khoaHoc, r.soKyDat, r.soKyDenHan, r.soKyChoDuyet, r.diemThanhPhan.thoiGian, r.diemThanhPhan.congBo, r.diemThanhPhan.tienDo, r.hanTheoDoi]),
    ];
    const ws3 = XLSX.utils.aoa_to_sheet(riskRows);
    XLSX.utils.book_append_sheet(wb, ws3, 'Cảnh báo học vụ');
  }

  if (trends.length > 0) {
    const trendsRows = [
      ['Năm', 'ISI / Scopus', 'HĐGSNN', 'Trong nước', 'Chưa phân loại', 'Tổng cộng'],
      ...trends.map((t) => [t.nam, t.isiScopus, t.hdgsnn, t.trongNuoc, t.tongCong-t.isiScopus-t.hdgsnn-t.trongNuoc, t.tongCong]),
    ];
    const ws4 = XLSX.utils.aoa_to_sheet(trendsRows);
    XLSX.utils.book_append_sheet(wb, ws4, 'Xu hướng bài báo');
  }

  const {deadlines,risk}=totals;
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([
    ['Phân nhóm','Ổn định','Theo dõi','Ưu tiên','Tổng số hồ sơ'],
    ['Thời hạn',deadlines.stable,deadlines.monitor,deadlines.urgent,deadlines.stable+deadlines.monitor+deadlines.urgent],
    ['Điểm theo quy tắc',risk.stable,risk.medium,risk.high,risk.stable+risk.medium+risk.high],
    ['Thời hạn','Theo dõi khi đạt 50% thời hạn hoặc còn tối đa 180 ngày. Ưu tiên khi đạt 75% hoặc còn tối đa 90 ngày.'],
    ['Điểm theo quy tắc','Dùng để ưu tiên hỗ trợ. Chưa được hiệu chỉnh thành xác suất.'],
  ]),'Phân nhóm');
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([
    ['Công bố do NCS tự khai', 'Giá trị'],
    ['Nghiên cứu sinh',papers.soNghienCuuSinh],
    ['Bài có ngày đến ngày chốt',papers.soBaiCoNgay],
    ['Bài có thông tin tác giả',papers.soBaiCoVaiTro],
    ['Tác giả chính, thứ nhất hoặc liên hệ',papers.soBaiTacGiaChinh],
    ['Tỷ lệ tác giả chính trên số có vai trò (%)',papers.tyLeTacGiaChinh ?? 'Chưa đủ dữ liệu'],
    ['ISI / Scopus trên số bài có ngày (%)',papers.soBaiCoNgay ? papers.tyLeIsiScopus : 'Chưa đủ dữ liệu'],
    ['Số bài trung bình mỗi NCS',papers.soNghienCuuSinh ? papers.nangSuatBinhQuanMoiNcs : 'Chưa đủ dữ liệu'],
    [],
    ['Chuyên ngành','Bài có ngày','ISI / Scopus','Trung bình mỗi NCS'],
    ...papers.phanBoTheoChuyenNganh.map(p=>[p.chuyenNganh,p.soBaiBao,p.soIsiScopus,p.nangSuatNcs]),
  ]),'Năng suất công bố');
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([
    ['Nhóm','Số giảng viên','Định mức','Trung bình','Cao nhất','Đạt trần','Vượt trần'],
    ...supervisorWorkload.map(w=>[w.hocHamVi,w.soLuongGv,w.dinhMucToiDa,w.trungBinhDangHuongDan,w.caoNhat,w.soDatTran,w.soVuotTran]),
  ]),'Tải hướng dẫn');
  for (const name of wb.SheetNames) {
    const sheet=wb.Sheets[name];
    const columns=XLSX.utils.decode_range(sheet['!ref']!).e.c+1;
    sheet['!cols']=Array.from({length:columns},(_,i)=>({wch:i===0||columns===2?46:25}));
    if (name==='Phân nhóm') sheet['!cols'][1].wch=110;
  }
  const prefix=scope==='detail' ? 'HocVu_NoiBo' : 'HocVu_TongHop';
  XLSX.writeFile(wb,`${prefix}_${overview.ngayChotCongBo}.xlsx`);
  return data.reportId;
}
