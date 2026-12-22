import { ModalSheet } from '../ui/ModalSheet';

import { useRef, useState } from 'react';
import { ExtendedUser } from '../../pages/NguoiDungPage';
import { ROLE_LABEL } from '../../lib/roles';

interface EditUserModalProps {
  user: ExtendedUser;
  onSave: (edited: ExtendedUser) => Promise<void>;
  onClose: () => void;
}

export function EditUserModal({ user, onSave, onClose }: EditUserModalProps) {
  const [formData, setFormData] = useState<ExtendedUser>({ ...user });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const errorRef = useRef<HTMLParagraphElement>(null);
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await onSave({ ...formData, hoTen: formData.hoTen.trim(), email: formData.email.trim() });
    } catch (err: any) {
      const message = err?.response?.data?.message;
      setError(Array.isArray(message) ? message.join('. ') : message || 'Không lưu được thay đổi. Hãy thử lại.');
      requestAnimationFrame(() => errorRef.current?.focus());
    } finally { setBusy(false); }
  };

  return (
    <ModalSheet labelledBy="edit-user-title" width="lg" onDismiss={()=>{if (!busy) onClose();}}>
      <article className="card max-w-lg w-full shadow-2xl animate-in fade-in zoom-in duration-200">
        <header className="flex items-start justify-between border-b border-slate-200 pb-3">
          <div>

            <h3 id="edit-user-title" className="font-sans text-base font-semibold text-slate-900 mt-1">
              Chỉnh sửa hồ sơ
            </h3>
          </div>
          <button
            type="button"
            disabled={busy} onClick={onClose}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-lg text-slate-600 hover:bg-slate-100"
            aria-label="Đóng form chỉnh sửa"
          >
            ✕
          </button>
        </header>

        <form onSubmit={handleSubmit} className="my-4 space-y-3.5 text-xs">

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
            <p className="font-semibold">{ROLE_LABEL[user.vaiTro]} · {user.trangThai==='Locked'?'Đã khóa':'Đang hoạt động'}</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">Vai trò gắn với hồ sơ gốc. Dùng nút khóa ở danh sách tài khoản để quản lý quyền đăng nhập.</p>
          </div>
          {error && <p tabIndex={-1} ref={errorRef} role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-900">{error}</p>}
          <div>
            <label htmlFor="editusermodal-field-1" className="mb-1 block font-semibold text-slate-700">Họ và tên *</label>
            <input id="editusermodal-field-1" required={true} pattern=".*\S.*" minLength={2} maxLength={100}
              value={formData.hoTen}
              onChange={(e) => setFormData({ ...formData, hoTen: e.target.value })}
              className="input-field text-xs"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="editusermodal-field-2" className="mb-1 block font-semibold text-slate-700">Email *</label>
              <input id="editusermodal-field-2" type="email" maxLength={100}
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
                className="input-field text-xs font-mono"
              />
            </div>
            <div>
              <label htmlFor="editusermodal-field-3" className="mb-1 block font-semibold text-slate-700">Số điện thoại</label>
              <input id="editusermodal-field-3"
                value={formData.soDienThoai || ''}
                onChange={(e) => setFormData({ ...formData, soDienThoai: e.target.value })}
                className="input-field text-xs font-mono"
              />
            </div>
          </div>

          {formData.vaiTro === 'GiangVien' && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <p className="font-semibold text-slate-800 text-sm">
                Thông tin giảng viên
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="editusermodal-field-6" className="mb-1 block text-slate-600">Học hàm</label>
                  <select id="editusermodal-field-6"
                    value={formData.hocHam || ''}
                    onChange={(e) => setFormData({ ...formData, hocHam: e.target.value })}
                    className="input-field text-xs"
                  >
                    {formData.hocHam && !['Giáo sư','Phó Giáo sư'].includes(formData.hocHam) && <option>{formData.hocHam}</option>}
                    <option value="Giáo sư">Giáo sư</option>
                    <option value="Phó Giáo sư">Phó Giáo sư</option>
                    <option value="">Không có học hàm</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="editusermodal-field-7" className="mb-1 block text-slate-600">Học vị</label>
                  <select id="editusermodal-field-7"
                    value={formData.hocVi || ''}
                    onChange={(e) => setFormData({ ...formData, hocVi: e.target.value })}
                    className="input-field text-xs"
                  >
                    <option value="">Chưa cập nhật</option>
                    {formData.hocVi && !['Tiến sĩ khoa học','Tiến sĩ'].includes(formData.hocVi) && <option>{formData.hocVi}</option>}
                    <option value="Tiến sĩ khoa học">Tiến sĩ khoa học (TSKH)</option>
                    <option value="Tiến sĩ">Tiến sĩ (TS)</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="editusermodal-field-8" className="mb-1 block text-slate-600">Đơn vị công tác / chuyên môn</label>
                <input id="editusermodal-field-8"
                  value={formData.khoa || ''}
                  onChange={(e) => setFormData({ ...formData, khoa: e.target.value })}
                  className="input-field text-xs"
                />
              </div>
            </div>
          )}

          {formData.vaiTro === 'HocVien' && !formData.mshv && <p className="text-sm">Tài khoản dự tuyển chưa có hồ sơ học viên.</p>}
          {user.vaiTro === 'HocVien' && user.mshv && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <p className="font-semibold text-slate-800 text-sm">Thông tin học viên</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="editusermodal-field-9" className="mb-1 block text-slate-600">Mã số học viên</label>
                  <input id="editusermodal-field-9" required maxLength={20}
                    value={formData.mshv || ''}
                    onChange={(e) => setFormData({ ...formData, mshv: e.target.value })}
                    className="input-field text-xs font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="editusermodal-field-10" className="mb-1 block text-slate-600">Trình độ</label>
                  <select id="editusermodal-field-10"
                    value={formData.trinhDo || ''}
                    onChange={(e) => setFormData({ ...formData, trinhDo: e.target.value as any })}
                    className="input-field text-xs"
                  >
                    <option value="" disabled>Chưa xác định</option>
                    <option value="TienSi">Tiến sĩ (NCS)</option>
                    <option value="ThacSi">Thạc sĩ</option>
                  </select>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="editusermodal-field-11" className="mb-1 block text-slate-600">Khóa học</label>
                  <input id="editusermodal-field-11"
                    value={formData.khoaHoc || ''}
                    onChange={(e) => setFormData({ ...formData, khoaHoc: e.target.value })}
                    className="input-field text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="editusermodal-field-12" className="mb-1 block text-slate-600">Chuyên ngành đào tạo</label>
                  <input id="editusermodal-field-12"
                    value={formData.chuyenNganh || 'Chưa phân ngành'}
                    readOnly
                    disabled
                    title="Chuyên ngành do Phòng Đào tạo phân theo quyết định trúng tuyển"
                    className="input-field text-xs bg-slate-100 text-slate-500"
                  />
                </div>
              </div>
            </div>
          )}

          <footer className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              disabled={busy} onClick={onClose}
              className="btn-secondary text-xs py-2 px-4 cursor-pointer"
            >
              Hủy
            </button>
            <button type="submit" disabled={busy} className="btn-primary text-xs py-2 px-5 cursor-pointer font-semibold shadow-md">
              {busy?'Đang lưu…':'Lưu thay đổi'}
            </button>
          </footer>
        </form>
      </article>
    </ModalSheet>
  );
}
