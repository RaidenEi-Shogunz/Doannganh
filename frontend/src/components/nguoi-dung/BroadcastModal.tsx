import { ModalSheet } from '../ui/ModalSheet';

import { useState } from 'react';

interface BroadcastModalProps {
  counts: Record<'ALL' | 'HocVien' | 'GiangVien',number>;
  onSend: (data: { title: string; message: string; target: 'ALL' | 'HocVien' | 'GiangVien' }) => Promise<void>;
  onClose: () => void;
}

export function BroadcastModal({ counts, onSend, onClose }: BroadcastModalProps) {
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [broadcastTarget, setBroadcastTarget] = useState<'ALL' | 'HocVien' | 'GiangVien' | ''>('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const totalUsers = counts.ALL;
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !broadcastTarget) return;
    if (!broadcastMessage.trim() || !broadcastTitle.trim()) {setError('Vui lòng nhập tiêu đề và nội dung.');return;}
    setBusy(true);
    setError('');
    try {
      await onSend({ title:broadcastTitle.trim(), message:broadcastMessage.trim(), target:broadcastTarget });
    } catch {
      setError('Chưa xác nhận được kết quả. Kiểm tra nhật ký trước khi gửi lại.');
    } finally { setBusy(false); }
  };

  return (
    <ModalSheet labelledBy="broadcast-modal-title" width="lg" onDismiss={()=>{if (!busy) onClose();}}>
      <article className="card max-w-lg w-full shadow-2xl animate-in fade-in zoom-in duration-200">
        <header className="flex items-start justify-between border-b border-slate-200 pb-3">
          <div>

            <h3 id="broadcast-modal-title" className="font-sans text-base font-semibold text-slate-900 mt-1">
              Gửi thông báo học vụ
            </h3>
          </div>
          <button
            type="button"
            disabled={busy} onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 text-lg font-semibold cursor-pointer"
            aria-label="Đóng modal thông báo"
          >
            ✕
          </button>
        </header>

        <form onSubmit={handleSubmit} className="my-4 space-y-4 text-xs font-sans">
          <div>
            <label htmlFor="broadcastmodal-field-1" className="mb-1 block font-semibold text-slate-700">Tiêu đề thông báo *</label>
            <input maxLength={200} id="broadcastmodal-field-1"
              value={broadcastTitle}
              onChange={(e) => setBroadcastTitle(e.target.value)}
              required
              className="input-field text-xs font-semibold"
            />
          </div>

          <div>
            <label htmlFor="broadcastmodal-field-2" className="mb-1 block font-semibold text-slate-700">Đối tượng nhận thông báo</label>
            <select required id="broadcastmodal-field-2"
              value={broadcastTarget}
              onChange={(e) => setBroadcastTarget(e.target.value as any)}
              className="input-field text-xs"
            >
              <option value="">Chọn nhóm nhận thông báo</option>
              <option value="ALL">Toàn thể người dùng ({totalUsers} tài khoản)</option>
              <option value="HocVien">Tất cả học viên và nghiên cứu sinh</option>
              <option value="GiangVien">Tất cả giảng viên</option>
            </select>
          </div>

          <div>
            <label htmlFor="broadcastmodal-field-3" className="mb-1 block font-semibold text-slate-700">Nội dung chi tiết *</label>
            <textarea maxLength={4000} id="broadcastmodal-field-3"
              rows={4}
              value={broadcastMessage}
              onChange={(e) => setBroadcastMessage(e.target.value)}
              required
              className="input-field text-xs leading-relaxed"
            />
          </div>

          <p role="status" className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
            {broadcastTarget ? 'Dự kiến '+counts[broadcastTarget]+' tài khoản đang hoạt động. ' : ''}
            Người nhận xem thông báo trong hệ thống. Hãy kiểm tra nhóm nhận trước khi gửi.
          </p>
          {error && <p role="alert" className="text-rose-800">{error}</p>}
          <footer className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              disabled={busy} onClick={onClose}
              className="btn-secondary text-xs py-2 px-4 cursor-pointer"
            >
              Hủy
            </button>
            <button disabled={busy || (!!broadcastTarget && !counts[broadcastTarget])} type="submit" className="btn-primary text-xs py-2 px-5 cursor-pointer font-semibold shadow-md">
              {busy?'Đang gửi…':'Gửi thông báo'}
            </button>
          </footer>
        </form>
      </article>
    </ModalSheet>
  );
}
