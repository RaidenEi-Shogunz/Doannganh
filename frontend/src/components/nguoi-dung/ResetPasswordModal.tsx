import { KeyRound, LockKeyhole, LockOpen } from 'lucide-react';
import { useState } from 'react';
import type { ExtendedUser } from '../../lib/api';
import { ModalSheet } from '../ui/ModalSheet';

export type AccountAction = { user: ExtendedUser; action: 'reset' | 'lock' | 'unlock' };
const actions = {
  reset: { icon: KeyRound, title: 'Đặt lại mật khẩu', text: 'Các phiên cũ sẽ kết thúc. Bạn chỉ xem được mật khẩu mới một lần.', button: 'Xác nhận đặt lại' },
  lock: { icon: LockKeyhole, title: 'Khóa tài khoản', text: 'Các phiên hiện tại sẽ kết thúc. Hồ sơ học vụ, phân công và kết quả đã ghi nhận được giữ nguyên.', button:'Xác nhận khóa' },
  unlock: { icon: LockOpen, title:'Mở khóa tài khoản', text:'Người dùng có thể đăng nhập lại bằng mật khẩu của mình. Các phiên đã kết thúc vẫn hết hiệu lực.', button:'Xác nhận mở khóa' },
};

export function AccountActionModal({ target, onConfirm, onClose }: {
  target: AccountAction;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const {title, text, icon: Icon, button} = actions[target.action];
  async function submit() {
    if (busy) return;
    setBusy(true);
    setError('');
    try { await onConfirm(); }
    catch (err: any) {
      const reason = err?.response?.data?.message;
      setError(typeof reason==='string' ? reason : 'Chưa thực hiện được thao tác. Vui lòng kiểm tra lại.');
    } finally { setBusy(false); }
  }
  return (
    <ModalSheet labelledBy="access-title" width="sm" onDismiss={() => { if (!busy) onClose(); }}>
      <article className="space-y-4 p-5 text-sm">
        <header className="flex items-center gap-3">
          <Icon aria-hidden size={21} className="text-brand-700" />
          <h2 id="access-title" className="text-lg">{title}</h2>
        </header>
        <div className="border-y border-slate-200 py-3">
          <p className="font-semibold">{target.user.hoTen}</p>
          <p className="break-all text-slate-700">{target.user.email}</p>
        </div>
        <p className="leading-relaxed">{text}</p>
        {error && <p role="alert" className="text-rose-800">{error}</p>}
        <footer className="flex flex-wrap justify-end gap-2">
          <button type="button" disabled={busy} onClick={onClose} className="btn-secondary">Hủy</button>
          <button type="button" disabled={busy} onClick={submit} className={target.action==='lock'?'rounded-lg bg-rose-800 px-4 font-semibold text-white hover:bg-rose-900':'btn-primary'}>
            {busy ? 'Đang xử lý…' : button}
          </button>
        </footer>
      </article>
    </ModalSheet>
  );
}

export function PasswordHandover({email, password, onClose}: {email:string; password:string; onClose:()=>void}) {
  const [visible,setVisible] = useState(false);
  return (
    <ModalSheet labelledBy="handover-title" width="sm" onDismiss={onClose}>
      <article className="space-y-4 p-5 text-sm">
        <h2 id="handover-title" className="text-lg">Bàn giao mật khẩu</h2>
        <p className="break-all font-semibold">{email}</p>
        <p>Chỉ hiển thị trong lần cấp này. Bàn giao trực tiếp cho chủ tài khoản trước khi đóng.</p>
        <label className="block">Mật khẩu mới
          <input className="input-field mt-1 font-mono" readOnly autoComplete="off" value={password} type={visible?'text':'password'} onFocus={e=>e.target.select()}/>
        </label>
        <footer className="flex flex-wrap justify-between gap-2">
          <button className="btn-secondary" type="button" aria-pressed={visible} onClick={()=>setVisible(!visible)}>{visible?'Ẩn':'Hiện'} mật khẩu</button>
          <button className="btn-primary" type="button" onClick={onClose}>Đóng</button>
        </footer>
      </article>
    </ModalSheet>
  );
}
