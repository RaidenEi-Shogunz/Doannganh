import { FormEvent, useEffect, useState } from 'react';
import { api, MonHoc } from '../lib/api';

type Section = { maMh: number; tenMh: string; hocKyNamHoc: string; tuNgay: string; denNgay: string; siSo: number; daDangKy: number };

export function RegistrationWindows({ courses, admin }: { courses: MonHoc[]; admin: boolean }) {
  const [rows,setRows] = useState<Section[]>([]);
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  const load = () => api.get<Section[]>('/mon-hoc/lop-hoc-phan').then(({data}) => setRows(data));
  useEffect(() => { void load().catch(() => setMessage('Chưa tải được lịch mở lớp.')); },[]);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const data = new FormData(event.currentTarget);
    try {
      await api.post('/mon-hoc/lop-hoc-phan',{ maMh: Number(data.get('course')), hocKyNamHoc: data.get('term'),
        tuNgay: data.get('from'), denNgay: data.get('to'), siSo: Number(data.get('size')) });
      await load();
      setMessage('Đã lưu lịch đăng ký và sĩ số.');
    } catch (err: any) { setMessage(String(err?.response?.data?.message || 'Chưa thể lưu lịch đăng ký.')); }
    finally { setBusy(false); }
  }
  if (!admin && !rows.length && !message) return null;
  return <details className="card mb-4 text-sm text-slate-800">
    <summary className="cursor-pointer font-semibold">Lịch đăng ký lớp học phần</summary>
    {admin && <form className="my-4 grid items-end gap-3 sm:grid-cols-3" onSubmit={save}>
      <label className="sm:col-span-2">Học phần<select name="course" className="input-field" required>
        <option value="">Chọn học phần</option>
        {courses.map(c => <option key={c.maMh} value={c.maMh}>{c.tenMh}</option>)}
      </select></label>
      <label>Học kỳ<input name="term" required pattern="HK[1-3]_[0-9]{4}-[0-9]{4}" placeholder="HK1_2026-2027" className="input-field" /></label>
      <label>Ngày mở<input type="date" name="from" className="input-field" required /></label>
      <label>Ngày đóng<input type="date" name="to" className="input-field" required /></label>
      <label>Sĩ số tối đa<input type="number" min={1} max={10000} className="input-field" name="size" required /></label>
      <p className="sm:col-span-2">Lưu cùng học phần và học kỳ để cập nhật. Khi đã có lịch, học phần chỉ cho đăng ký trong các kỳ đã mở.</p>
      <button className="btn-secondary" disabled={busy}>Lưu lịch đăng ký</button>
    </form>}
    <p role="status">{message}</p>
    <ul className="divide-y divide-slate-200">{rows.map(r => <li key={r.maMh+r.hocKyNamHoc} className="py-2">
      <strong>{r.tenMh}</strong> · {r.hocKyNamHoc} · {r.tuNgay} đến {r.denNgay} · {r.daDangKy}/{r.siSo} chỗ đã đăng ký
    </li>)}</ul>
  </details>;
}
