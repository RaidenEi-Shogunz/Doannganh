
import { useEffect, useRef, useState } from 'react';
import { ChuyenNganh, CreateUserPayload, chuyenNganhApi } from '../../lib/api';

interface AddUserModalProps {
  onAdd: (payload: CreateUserPayload) => void | Promise<void>;
  onClose: () => void;
}

export function AddUserModal({ onAdd, onClose }: AddUserModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const nameField = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const element = dialog.current;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    element?.showModal();
    nameField.current?.focus();
    return () => {
      element?.close();
      if (opener?.isConnected) opener.focus();
    };
  }, []);
  const [hoTen, setHoTen] = useState('');
  const [email, setEmail] = useState('');
  const [sdt, setSdt] = useState('');
  const [matKhau, setMatKhau] = useState('');
  const [vaiTro, setVaiTro] = useState<'HocVien' | 'GiangVien' | 'Admin'>('HocVien');

  const [trinhDo, setTrinhDo] = useState<'TienSi' | 'ThacSi'>('TienSi');
  const [mshv, setMshv] = useState('');
  const [khoaHoc, setKhoaHoc] = useState('');
  const [maChuyenNganh, setMaChuyenNganh] = useState<number | ''>('');
  const [chuyenNganhList, setChuyenNganhList] = useState<ChuyenNganh[]>([]);

  const [hocHam, setHocHam] = useState('');
  const [hocVi, setHocVi] = useState('');
  const [chuyenMon, setChuyenMon] = useState('');

  const errorRef = useRef<HTMLParagraphElement>(null);
  const [error,setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    chuyenNganhApi
      .list()
      .then((res) => setChuyenNganhList(res.data || []))
      .catch(() => setChuyenNganhList([]));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);

    const payload: CreateUserPayload = {
      hoTen,
      email,
      vaiTro,
      sdt: sdt || undefined,
      matKhau: matKhau || undefined,
      ...(vaiTro === 'HocVien' && {
        mshv,
        trinhDo,
        khoaHoc: khoaHoc || undefined,
        maChuyenNganh: maChuyenNganh === '' ? undefined : Number(maChuyenNganh),
      }),
      ...(vaiTro === 'GiangVien' && {
        hocHam: hocHam || undefined,
        hocVi: hocVi || undefined,
        chuyenMon: chuyenMon || undefined,
      }),
    };

    try {
      await onAdd(payload);
    } catch (err: any) {
      const message = err?.response?.data?.message;
      setError(Array.isArray(message) ? message.join('. ') : message || 'Không tạo được tài khoản. Hãy thử lại.');
      requestAnimationFrame(() => errorRef.current?.focus());
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialog}
      onCancel={(event) => { event.preventDefault(); if (!submitting) onClose(); }}
      aria-modal="true"
      aria-labelledby="add-user-title"
      className="m-auto w-[calc(100%_-_2rem)] max-w-lg overflow-visible bg-transparent p-0 backdrop:bg-slate-900/60"
    >
      <article className="card max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl animate-in fade-in zoom-in duration-200">
        <header className="flex items-start justify-between border-b border-slate-200 pb-3">
          <div>

            <h3 id="add-user-title" className="font-sans text-base font-semibold text-slate-900 mt-1">
              Tạo tài khoản người dùng
            </h3>
          </div>
          <button
            type="button"
            disabled={submitting} onClick={onClose}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-lg text-slate-600 hover:bg-slate-100"
            aria-label="Đóng form thêm người dùng"
          >
            ✕
          </button>
        </header>

        <form onSubmit={handleSubmit} className="my-4 space-y-3.5 text-xs">
          {error && <p ref={errorRef} role="alert" tabIndex={-1} className="rounded-lg bg-rose-50 p-3 text-sm text-rose-900">{error}</p>}
          <div>
            <label htmlFor="new-user-name" className="mb-1 block font-semibold text-slate-700">Họ và tên *</label>
            <input id="new-user-name" minLength={2} maxLength={100} ref={nameField} autoComplete="name" value={hoTen} onChange={(e) => setHoTen(e.target.value)} required className="input-field text-xs" />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="addusermodal-field-1" className="mb-1 block font-semibold text-slate-700">Email *</label>
              <input id="addusermodal-field-1"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="input-field text-xs font-mono"
              />
            </div>
            <div>
              <label htmlFor="add-user-sdt" className="mb-1 block font-semibold text-slate-700">Số điện thoại</label>
              <input id="add-user-sdt" value={sdt} onChange={(e) => setSdt(e.target.value)} className="input-field text-xs font-mono" />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="add-user-vaiTro" className="mb-1 block font-semibold text-slate-700">Vai trò hệ thống *</label>
              <select
                id="add-user-vaiTro" value={vaiTro}
                onChange={(e) => setVaiTro(e.target.value as any)}
                className="input-field text-xs"
              >
                <option value="HocVien">Nghiên cứu sinh / Học viên</option>
                <option value="GiangVien">Giảng viên hướng dẫn</option>
                <option value="Admin">Quản trị viên Đào tạo</option>
              </select>
            </div>
            <div>
              <label htmlFor="add-user-matKhau" className="mb-1 block font-semibold text-slate-700">Mật khẩu khởi tạo</label>
              <input
                id="add-user-matKhau" value={matKhau}
                onChange={(e) => setMatKhau(e.target.value)}
                type="password"
                autoComplete="new-password"
                placeholder="Bỏ trống để tạo ngẫu nhiên"
                className="input-field text-xs font-mono"
              />
            </div>
          </div>

          {vaiTro === 'HocVien' && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <p className="font-semibold text-slate-800 text-xs uppercase">Thông tin học vụ</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="add-user-mshv" className="mb-1 block text-slate-600">Mã số học viên (MSHV) *</label>
                  <input
                    id="add-user-mshv" value={mshv}
                    onChange={(e) => setMshv(e.target.value)}
                    required
                    placeholder="VD: NCS2026001"
                    className="input-field text-xs font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="add-user-trinhDo" className="mb-1 block text-slate-600">Trình độ đào tạo</label>
                  <select
                    id="add-user-trinhDo" value={trinhDo}
                    onChange={(e) => setTrinhDo(e.target.value as any)}
                    className="input-field text-xs"
                  >
                    <option value="TienSi">Tiến sĩ (NCS)</option>
                    <option value="ThacSi">Thạc sĩ</option>
                  </select>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="add-user-maChuyenNganh" className="mb-1 block text-slate-600">Chuyên ngành</label>
                  <select
                    id="add-user-maChuyenNganh" value={maChuyenNganh}
                    onChange={(e) => setMaChuyenNganh(e.target.value === '' ? '' : Number(e.target.value))}
                    className="input-field text-xs"
                  >
                    <option value="">— Chưa phân ngành —</option>
                    {chuyenNganhList.map((cn) => (
                      <option key={cn.maCn} value={cn.maCn}>
                        {cn.tenCn}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="add-user-khoaHoc" className="mb-1 block text-slate-600">Khóa học</label>
                  <input
                    id="add-user-khoaHoc" value={khoaHoc}
                    onChange={(e) => setKhoaHoc(e.target.value)}
                    placeholder="VD: Khóa K26 (2025 - 2029)"
                    className="input-field text-xs"
                  />
                </div>
              </div>
            </div>
          )}

          {vaiTro === 'GiangVien' && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <p className="font-semibold text-slate-800 text-xs uppercase">
                Thông tin giảng viên
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="add-user-hocHam" className="mb-1 block text-slate-600">Học hàm</label>
                  <select id="add-user-hocHam" value={hocHam} onChange={(e) => setHocHam(e.target.value)} className="input-field text-xs">
                    <option value="Giáo sư">Giáo sư</option>
                    <option value="Phó Giáo sư">Phó Giáo sư</option>
                    <option value="">Không có học hàm</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="add-user-hocVi" className="mb-1 block text-slate-600">Học vị</label>
                  <select id="add-user-hocVi" value={hocVi} onChange={(e) => setHocVi(e.target.value)} className="input-field text-xs">
                    <option value="">Chưa cập nhật</option>
                    <option value="Tiến sĩ khoa học">Tiến sĩ khoa học (TSKH)</option>
                    <option value="Tiến sĩ">Tiến sĩ (TS)</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="add-user-chuyenMon" className="mb-1 block text-slate-600">Đơn vị công tác / chuyên môn</label>
                <input
                  id="add-user-chuyenMon" value={chuyenMon}
                  onChange={(e) => setChuyenMon(e.target.value)}
                  placeholder="VD: Khoa Công nghệ Thông tin"
                  className="input-field text-xs"
                />
              </div>
            </div>
          )}

          <footer className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" disabled={submitting} onClick={onClose} className="btn-secondary text-xs py-2 px-4 cursor-pointer">
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary text-xs py-2 px-5 cursor-pointer font-semibold shadow-md"
            >
              {submitting ? 'Đang tạo…' : 'Tạo tài khoản'}
            </button>
          </footer>
        </form>
      </article>
    </dialog>
  );
}
