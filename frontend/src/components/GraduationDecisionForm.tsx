import { FormEvent, useEffect, useState } from 'react';
import { isAxiosError } from 'axios';
import { hoSoApi, PhieuTotNghiep } from '../lib/api';
import { FileAttachment } from './ui/PdfViewerModal';
import { FileUploadZone } from './ui/FileUploadZone';

function errorText(err:unknown, fallback:string) {
  const message = isAxiosError(err) ? err.response?.data?.message : undefined;
  return typeof message==='string' ? message : fallback;
}

function PrepareDecision({ maDt, onSaved }: { maDt: string; onSaved: () => Promise<void> }) {
  const [fileUrl, setFileUrl] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await hoSoApi.ghiNhanTotNghiep(maDt, {
        soQuyetDinh: String(form.get('decision')).trim(),
        ngayQuyetDinh: String(form.get('date')),
        fileUrl,
        daDoiChieu: confirmed,
      });
      await onSaved();
    } catch (err) { setError(errorText(err, 'Chưa ghi nhận được quyết định.')); }
    finally { setBusy(false); }
  }

  return <details className="rounded-xl border border-slate-200 p-3 text-sm">
    <summary className="cursor-pointer font-semibold text-blue-800">Lập phiếu đối chiếu tốt nghiệp</summary>
    <form className="mt-3 space-y-3" onSubmit={submit}>
      <p className="text-slate-700">Nhập quyết định đã ban hành. Một cán bộ khác sẽ kiểm tra trước khi hệ thống khóa bảng điểm.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">Số quyết định<input name="decision" required maxLength={100} className="input-field mt-1" /></label>
        <label className="block">Ngày quyết định<input name="date" type="date" required className="input-field mt-1" /></label>
      </div>
      <FileUploadZone label="Quyết định công nhận tốt nghiệp (PDF)" accept=".pdf" disabled={busy}
        onUploadSuccess={(file) => setFileUrl(file.url)} />
      <label className="flex items-start gap-2 text-slate-800">
        <input className="mt-1" type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
        Đã đối chiếu các điều kiện của chương trình, bản nộp sau bảo vệ và nghĩa vụ của học viên.
      </label>
      <button type="submit" className="btn-primary" disabled={busy || !fileUrl || !confirmed}>{busy ? 'Đang lưu…' : 'Chuyển đối chiếu'}</button>
      {error && <p role="alert" className="text-rose-800">{error}</p>}
    </form>
  </details>;
}

export function GraduationDecisionForm({maDt,onSaved}:{maDt:string;onSaved:()=>Promise<void>}) {
  const [revision, setRevision] = useState(0);
  const [ticket, setTicket] = useState<PhieuTotNghiep|null>();
  const [busy,setBusy] = useState(false);
  const [failed,setFailed] = useState(false);
  const [error,setError] = useState('');
  const [action,setAction] = useState<'XacNhan'|'TraLai'>();
  const [note,setNote] = useState('');
  const refresh = () => setRevision(v=>v+1);
  useEffect(()=>{
    let active = true;
    setTicket(undefined);
    setFailed(false);
    setAction(undefined);
    setError('');
    setNote('');
    hoSoApi.phieuTotNghiep(maDt).then(({data})=>{if(active)setTicket(data.phieu);})
      .catch(()=>{if(active)setFailed(true);});
    return ()=>{active=false;};
  },[maDt,revision]);
  async function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ticket || !action || busy || !ticket.duocDuyet) return;
    setBusy(true);
    setError('');
    try {
      await hoSoApi.doiChieuTotNghiep(maDt,{id:ticket.id,ketQua:action,nhanXet:note.trim()});
      refresh();
      if(action==='XacNhan') await onSaved();
    } catch (e) { setError(errorText(e,'Chưa ghi nhận kết quả. Hãy tải lại phiếu.')); }
    finally { setBusy(false); }
  }
  if (failed) return <p role="alert">Chưa tải được phiếu. <button className="btn-secondary" onClick={refresh}>Thử lại</button></p>;
  if (ticket===undefined) return <p role="status">Đang kiểm tra quyết định…</p>;
  if (ticket?.trangThai==='XacNhan') return <p role="status">Đã ghi nhận tốt nghiệp theo quyết định {ticket.soQuyetDinh}.</p>;
  if (!ticket || ticket.trangThai==='TraLai') return <>
    {ticket && <p className="mb-3 break-words text-amber-900" role="status">Đã trả lại phiếu {ticket.soQuyetDinh} · {ticket.nhanXet}</p>}
    <PrepareDecision maDt={maDt} onSaved={async()=>refresh()} />
  </>;
  return <section aria-label="Đối chiếu tốt nghiệp" className="space-y-3 rounded-xl border border-slate-200 bg-paper-raised p-4 text-sm">
    <h3 className="font-display text-xl">Chờ đối chiếu tốt nghiệp</h3>
    <p className="break-words">Quyết định <strong>{ticket.soQuyetDinh}</strong> · {ticket.ngayQuyetDinh.split('-').reverse().join('/')}</p>
    <p>Người lập · {ticket.nguoiLap} · {new Date(ticket.ngayLap).toLocaleDateString('vi-VN')}</p>
    <FileAttachment fileUrl={ticket.fileUrl}>Mở quyết định PDF</FileAttachment>
    <details><summary className="cursor-pointer py-2">Mã đối chiếu SHA-256</summary><code className="break-all">{ticket.sha256}</code></details>
    {ticket.duocDuyet ? <form onSubmit={review} className="space-y-3">
      <fieldset disabled={busy}>
        <legend className="font-semibold">Kết quả sau khi kiểm tra hồ sơ gốc</legend>
        <label className="flex min-h-11 items-center gap-2"><input required type="radio" name="decisionReview"
          onChange={()=>setAction('TraLai')} checked={action==='TraLai'}/>Trả lại để bổ sung</label>
        <label className="flex min-h-11 items-center gap-2"><input required type="radio" name="decisionReview"
          onChange={()=>setAction('XacNhan')} checked={action==='XacNhan'}/>Xác nhận tốt nghiệp và khóa bảng điểm</label>
      </fieldset>
      <label className="block">Căn cứ đối chiếu hoặc lý do trả lại
        <textarea className="input-field mt-1" required minLength={8} maxLength={500} value={note}
          onChange={e=>setNote(e.target.value)} placeholder="Ít nhất 8 ký tự" disabled={busy} />
      </label>
      <button className="btn-primary" disabled={busy || !action || note.trim().length<8}>
        {busy ? 'Đang lưu…' : action==='XacNhan'?'Xác nhận và khóa bảng điểm':action==='TraLai'?'Trả lại phiếu':'Ghi kết quả'}
      </button>
    </form> : <p role="status">Bạn đã lập phiếu. Cần một cán bộ khác kiểm tra và xác nhận.</p>}
    {error && <p role="alert" className="text-rose-800">{error}</p>}
    <button type="button" disabled={busy} className="btn-secondary" onClick={refresh}>Tải lại phiếu</button>
  </section>;
}
