import { FormEvent, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { FileAttachment } from './ui/PdfViewerModal';
import { FileUploadZone } from './ui/FileUploadZone';

type Version = {
  phienBan: number;
  fileUrl: string;
  sha256: string;
  giaiTrinh: string;
  ngayNop: string;
  ketQua: 'DaDuyet' | 'CanBoSung' | null;
  nhanXet?: string;
};
const status = (v: Version) =>
  v.ketQua === 'DaDuyet' ? 'Đã nghiệm thu' : v.ketQua === 'CanBoSung' ? 'Cần bổ sung' : 'Chờ nghiệm thu';

export function FinalSubmission({
  maDt,
  editable,
  children,
}: {
  maDt: string;
  editable: boolean;
  children?: React.ReactNode;
}) {
  const { user } = useAuth();
  const url = '/de-tai/' + maDt + '/ban-cuoi';
  const [versions, setVersions] = useState<Version[]>();
  const [file, setFile] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let current = true;
    setError('');
    api
      .get<Version[]>(url)
      .then((r) => {
        if (current) setVersions(r.data);
      })
      .catch(() => {
        if (current) setError('Chưa tải được danh sách bản nộp.');
      });
    return () => {
      current = false;
    };
  }, [url, revision]);
  const latest = versions?.[0];
  const student = user?.vaiTro === 'HocVien' && (!latest || latest.ketQua === 'CanBoSung');
  const advisor = user?.vaiTro === 'GiangVien' && latest && !latest.ketQua;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const note = String(data.get('note')).trim();
    if (!note) {
      setError('Vui lòng nhập nội dung trước khi gửi.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      if (student) await api.post(url, { fileUrl: file, giaiTrinh: note });
      else if (advisor)
        await api.patch(url, { phienBan: latest.phienBan, ketQua: data.get('status'), nhanXet: note });
      setFile('');
      setVersions(undefined);
      setRevision((n) => n + 1);
    } catch (e: any) {
      const info = e?.response?.data?.message;
      setError(Array.isArray(info) ? info.join(' ') : info || 'Chưa lưu được bản nộp. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-3 border-t border-slate-200 pt-4 text-sm" aria-label="Nghiệm thu sau bảo vệ">
      <h3 className="font-semibold text-slate-900">Bản cuối sau bảo vệ</h3>
      {error && (
        <p role="alert" className="text-rose-800">
          {error}{' '}
          <button className="underline" onClick={() => setRevision((n) => n + 1)}>
            Tải lại
          </button>
        </p>
      )}
      {!versions && !error && <p role="status">Đang tải bản nộp…</p>}
      {versions && !latest && (
        <p>
          {editable
            ? 'Học viên nộp bản cuối và giải trình chỉnh sửa để người hướng dẫn nghiệm thu trước khi trình xét tốt nghiệp.'
            : 'Hồ sơ chưa lưu bản cuối trên hệ thống.'}
        </p>
      )}
      {versions?.map((v, i) => (
        <details className="space-y-2" key={v.phienBan} open={i === 0}>
          <summary className="cursor-pointer font-semibold text-emerald-900">
            Bản {v.phienBan} · {status(v)} ·{' '}
            {new Date(v.ngayNop).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}
          </summary>
          <p className="whitespace-pre-wrap break-words">{v.giaiTrinh}</p>
          <FileAttachment fileUrl={v.fileUrl}>Xem bản nộp PDF</FileAttachment>
          <p className="break-all text-xs text-slate-600">SHA-256 · {v.sha256}</p>
          {v.nhanXet && <p className="whitespace-pre-wrap break-words">Nhận xét · {v.nhanXet}</p>}
        </details>
      ))}
      {editable && versions && (student || advisor) && (
        <form className="space-y-3" onSubmit={submit}>
          {student ? (
            <FileUploadZone
              label="Bản sau bảo vệ (PDF)"
              accept=".pdf"
              disabled={busy}
              onUploadSuccess={(f) => setFile(f.url)}
            />
          ) : (
            <label className="block">
              Kết quả đối chiếu
              <select className="input-field mt-1" name="status" required defaultValue="">
                <option value="" disabled>
                  Chọn kết quả
                </option>
                <option value="CanBoSung">Yêu cầu bổ sung</option>
                <option value="DaDuyet">Nghiệm thu bản cuối</option>
              </select>
            </label>
          )}
          <label className="block">
            {student ? 'Giải trình chỉnh sửa theo biên bản' : 'Nhận xét sau khi đối chiếu bản cuối'}
            <textarea required className="input-field mt-1" name="note" maxLength={2500} rows={3} />
          </label>
          <button className="btn-primary" disabled={busy || (student && !file)}>
            {student ? 'Nộp bản cuối' : 'Lưu kết quả nghiệm thu'}
          </button>
        </form>
      )}
      {latest?.ketQua === 'DaDuyet' && children}
    </section>
  );
}
