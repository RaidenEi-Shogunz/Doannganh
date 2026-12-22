import { useState } from 'react';
import { api } from '../lib/api';

type Decision = {
  id: string; loai: string; luc: string; nguoiThucHien: string; doiTuong: string;
  truoc?: Record<string, unknown>; sau: Record<string, unknown>; lyDo?: string;
};
const labels: Record<string, string> = {
  DangKyHocPhan: 'Đăng ký học phần', HuyDangKyHocPhan: 'Hủy đăng ký học phần',
  XuatBaoCaoHocVu: 'Cấp dữ liệu báo cáo học vụ',
  BoSungCongBo: 'Bổ sung công bố tự khai',
  NopDonHocVu: 'Nộp đơn học vụ', XacNhanDonHocVu: 'Người hướng dẫn xác nhận đơn',
  DuyetDonHocVu: 'Duyệt đơn học vụ', TuChoiDonHocVu: 'Từ chối đơn học vụ',
  TotNghiep: 'Công nhận tốt nghiệp', MoLop: 'Lịch đăng ký lớp học phần', DiemHocPhan: 'Điểm học phần', DanhGiaTienDo: 'Đánh giá tiến độ', NopMinhChung: 'Nộp minh chứng',
  DuyetMinhChung: 'Duyệt minh chứng', ChotHoiDong: 'Chốt hội đồng', KeHoachDaoTao: 'Hạn đào tạo',
};

function summary(record?: Record<string, unknown>) {
  if (!record) return 'Chưa ghi nhận';
  if ('hocKy' in record && 'maMh' in record && !('diem' in record)) return 'MH-'+record.maMh+' · '+record.hocKy;
  if ('scope' in record) return (record.scope==='detail' ? 'Có danh tính' : record.scope==='deadlines' ? 'Danh sách thời hạn' : 'Tổng hợp')+' · '+record.soHoSo+' hồ sơ theo dõi';
  if ('vaiTroTacGia' in record) return [record.ngayCongBo, record.vaiTroTacGia].filter(Boolean).join(' · ') || 'Chưa có thông tin';
  if ('diem' in record) return record.diem == null ? 'Chưa có điểm' : 'Điểm ' + record.diem;
  if ('diemSo' in record || 'danhGiaKq' in record) return [record.diemSo, record.danhGiaKq].filter(v => v != null).join(' · ') || 'Chờ đánh giá';
  if ('passed' in record) return record.passed ? 'Thông qua' : 'Không thông qua';
  return [record.loai, record.trangThai, record.canCuDaoTao].filter(Boolean).join(' · ') || 'Đã ghi nhận';
}

export function AcademicHistory() {
  const [data,setData] = useState<Decision[]>([]);
  const [status,setStatus] = useState('');
  const [filter,setFilter] = useState('');
  async function refresh() {
    setStatus('Đang tải…');
    try {
      const result = await api.get<Decision[]>('/users/lich-su-hoc-vu', { params: { doiTuong: filter.trim() || undefined } });
      setData(result.data);
      setStatus(result.data.length ? '' : 'Chưa có thay đổi phù hợp.');
    } catch {
      setData([]);
      setStatus('Không tải được nhật ký học vụ. Vui lòng thử lại.');
    }
  }
  return <details className="card mb-5 text-sm" onToggle={e => { if (e.currentTarget.open) void refresh(); }}>
    <summary className="cursor-pointer font-semibold text-slate-900">Lịch sử quyết định học vụ</summary>
    <form className="my-3 flex flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); void refresh(); }}>
      <label className="min-w-0 flex-1">Mã hồ sơ hoặc đề tài<input className="input-field mt-1" value={filter} onChange={e => setFilter(e.target.value)} placeholder="100 thay đổi gần nhất" /></label>
      <button className="btn-secondary" disabled={status === 'Đang tải…'}>Tra cứu</button>
    </form>
    <p role="status">{status}</p>
    <ol className="max-h-96 divide-y divide-slate-200 overflow-auto">
      {data.map(item => <li key={item.id} className="space-y-1 py-3 text-slate-800">
        <strong>{labels[item.loai] || item.loai}</strong> · {item.nguoiThucHien} · {new Date(item.luc).toLocaleString('vi-VN')}
        <p>{summary(item.truoc)} → {summary(item.sau)}</p>
        {item.lyDo && <p className="break-words">{item.lyDo}</p>}
        <details><summary className="cursor-pointer break-all text-xs text-emerald-800">Chi tiết · {item.doiTuong}</summary>
          <pre className="whitespace-pre-wrap break-all py-2 text-xs">{JSON.stringify({ truoc: item.truoc, sau: item.sau }, null, 2)}</pre>
        </details>
      </li>)}
    </ol>
  </details>;
}
