import { ModalSheet } from '../ui/ModalSheet';

import { ExtendedUser } from '../../pages/NguoiDungPage';
import { ROLE_LABEL } from '../../lib/roles';


interface UserDetailModalProps {
  user: ExtendedUser;
  onClose: () => void;
}

export function UserDetailModal({ user, onClose }: UserDetailModalProps) {
  return (
    <ModalSheet labelledBy="user-detail-title" width="xl" onDismiss={onClose}>
      <article className="card max-w-xl w-full shadow-2xl animate-in fade-in zoom-in duration-200">
        <header className="flex items-start justify-between border-b border-slate-200 pb-3">
          <div>

            <h3 id="user-detail-title" className="font-sans text-lg font-semibold text-slate-900 mt-1">
              {user.hoTen}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-lg text-slate-600 hover:bg-slate-100"
            aria-label="Đóng chi tiết hồ sơ"
          >
            ✕
          </button>
        </header>

        <div className="my-5 space-y-4 text-xs font-sans">
          <div className="flex items-center gap-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="h-16 w-16 rounded-xl bg-blue-200 overflow-hidden shrink-0 flex items-center justify-center text-2xl font-semibold text-blue-800 border border-blue-300">
              {user.hoTen.charAt(0)}
            </div>
            <div className="space-y-1">
              <h4 className="font-semibold text-slate-900 text-sm">{user.hoTen}</h4>
              <p className="font-mono text-slate-600">{user.email}</p>
              <p className="text-slate-500">
                SĐT: <strong>{user.soDienThoai || 'Chưa cập nhật'}</strong>
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
            <div className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-2">
              <span className="text-slate-500">Vai trò hệ thống:</span>
              <span className="font-semibold text-blue-700">{ROLE_LABEL[user.vaiTro]}</span>
            </div>
            <div className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-2">
              <span className="text-slate-500">Trạng thái tài khoản:</span>
              <span className="font-medium">{user.trangThai==='Active'?'Đang hoạt động':'Đã khóa'}</span>{user.daTotNghiep && <span>Đã tốt nghiệp</span>}
            </div>
            {user.vaiTro === 'HocVien' && (
              <>
                <div className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-2">
                  <span className="text-slate-500">Mã số học viên</span>
                  <strong className="font-mono">{user.mshv}</strong>
                </div>
                <div className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-2">
                  <span className="text-slate-500">Chuyên ngành đào tạo:</span>
                  <strong>{user.chuyenNganh}</strong>
                </div>
                <div className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-2">
                  <span className="text-slate-500">Khóa đào tạo:</span>
                  <span>{user.khoaHoc}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Cán bộ hướng dẫn chính:</span>
                  <strong className="text-slate-900">{user.gvhd}</strong>
                </div>
              </>
            )}
            {user.vaiTro === 'GiangVien' && (
              <>
                <div className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-2">
                  <span className="text-slate-500">Học hàm / Học vị:</span>
                  <strong>{user.hocHam} — {user.hocVi}</strong>
                </div>
                <div className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-2">
                  <span className="text-slate-500">Khoa / Bộ môn trực thuộc:</span>
                  <strong>{user.khoa}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Số học viên hướng dẫn (Điều 13 TT 18):</span>
                  <strong className="text-indigo-700">{user.ncsDangHuongDan} / {user.hanMucToiDa} NCS</strong>
                </div>
              </>
            )}
          </div>

          <footer className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary text-xs py-2 px-4 cursor-pointer"
            >
              Đóng
            </button>
          </footer>
        </div>
      </article>
    </ModalSheet>
  );
}
