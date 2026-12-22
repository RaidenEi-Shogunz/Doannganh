import { FormEvent, useEffect, useState } from 'react';
import {
  ChuyenNganh, chuyenNganhApi, GiangVienOption, HocVienChamDiem,
  MonHoc, monHocApi, PhanCongGiangDay, userApi,
} from '../lib/api';

const keyOf = ({ maMh, maGv, hocKyNamHoc }: PhanCongGiangDay) => `${maMh}|${maGv}|${hocKyNamHoc}`;

function errorText(err: any, fallback: string) {
  const message = err?.response?.data?.message;
  return Array.isArray(message) ? message.join('. ') : typeof message === 'string' ? message : fallback;
}

export function CourseAssignments({ courses, majors, admin }: {
  courses: MonHoc[]; majors: ChuyenNganh[]; admin: boolean;
}) {
  const [assignments, setAssignments] = useState<PhanCongGiangDay[]>([]);
  const [teachers, setTeachers] = useState<GiangVienOption[]>([]);
  const [courseId, setCourseId] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [semester, setSemester] = useState('');
  const [majorId, setMajorId] = useState('');
  const [credits, setCredits] = useState<number | ''>('');
  const [selected, setSelected] = useState('');
  const [students, setStudents] = useState<HocVienChamDiem[]>([]);
  const [studentId, setStudentId] = useState('');
  const [grade, setGrade] = useState<number | ''>('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [rosterVersion, setRosterVersion] = useState(0);
  const [assignmentsLoading,setAssignmentsLoading] = useState(true);
  const [listVersion,setListVersion] = useState(0);
  const [rosterLoading, setRosterLoading] = useState(false);
  const assignment = assignments.find((row) => keyOf(row) === selected);
  const [reason, setReason] = useState('');
  const gradedCount = students.filter(student=>student.diem!=null).length;
  const prior = students.find(student => student.maHv === studentId)?.diem;
  const changed = prior != null && grade !== '' && Number(prior) !== Number(grade);
  const gradeLocked = students.find((student) => student.maHv === studentId)?.trangThaiHocVien === 'TotNghiep';

  async function loadAssignments() {
    const { data } = await monHocApi.danhSachPhanCong();
    setAssignments(data);
  }

  useEffect(() => {
    let active = true;
    setError('');
    setAssignmentsLoading(true);
    monHocApi.danhSachPhanCong()
      .then(({data})=>{if (active) setAssignments(data);})
      .catch(err=>{if (active) setError(errorText(err,'Không tải được phân công.'));})
      .finally(()=>{if (active) setAssignmentsLoading(false);});
    if (admin) userApi.giangVienList().then(({ data }) => { if (active) setTeachers(data); })
      .catch((err) => { if (active) setError(errorText(err, 'Không tải được danh sách giảng viên.')); });
    return ()=>{ active=false; };
  }, [admin,listVersion]);

  useEffect(() => {
    setStudents([]);
    setStudentId('');
    setGrade('');
    setReason('');
    setNotice('');
    setError('');
    if (!assignment) {setRosterLoading(false);return;}
    let current = true;
    setRosterLoading(true);
    setError('');
    monHocApi.danhSachChamDiem(assignment.maMh, assignment.hocKyNamHoc)
      .then(({ data }) => { if (current) setStudents(data); })
      .catch((err) => { if (current) setError(errorText(err, 'Không tải được danh sách học viên.')); })
      .finally(() => { if (current) setRosterLoading(false); });
    return () => { current = false; };
  }, [selected, assignment?.maMh, assignment?.hocKyNamHoc, rosterVersion]);

  async function save(action: () => Promise<void | string>, message: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const notice = await action();
      setNotice(notice || message);
    } catch (err) {
      setError(errorText(err, 'Thao tác thất bại. Vui lòng thử lại.'));
    } finally {
      setBusy(false);
    }
  }

  function assign(event: FormEvent) {
    event.preventDefault();
    void save(async () => {
      await monHocApi.phanCong({ maMh: Number(courseId), maGv: teacherId, hocKyNamHoc: semester.trim() });
      await loadAssignments();
    }, 'Đã lưu phân công.');
  }

  function submitGrade(event: FormEvent) {
    event.preventDefault();
    if (busy || !assignment || grade === '' || !studentId || gradeLocked || (prior!=null && !changed)) return;
    const score = grade;
    void save(async () => {
      const {data}=await monHocApi.capNhatDiem({ maHv: studentId, maMh: assignment.maMh, hocKyNamHoc: assignment.hocKyNamHoc, diem: score, diemHienTai: prior == null ? null : Number(prior), lyDoSua: changed ? reason.trim() : undefined });
      setReason('');
      setStudents((old) => old.map((student) => student.maHv === studentId ? { ...student, diem: String(score) } : student));
      return data.canhBaoThongBao;
    }, 'Đã lưu điểm học phần.');
  }

  function saveCredits(event: FormEvent) {
    event.preventDefault();
    if (!majorId || credits === '') return;
    void save(async () => { await chuyenNganhApi.cauHinhHocPhan(Number(majorId), credits); }, 'Đã lưu số tín chỉ học phần dùng khi xét bảo vệ.');
  }

  return (
    <section className="card space-y-4 text-sm">
      <h2 className="text-lg font-semibold text-slate-900">Phân công và nhập điểm</h2>
      {admin && <details className="rounded-xl border border-slate-200 p-3">
        <summary className="cursor-pointer font-semibold text-slate-900">Phân công giảng viên</summary>
        <form className="mt-3 grid items-end gap-3 lg:grid-cols-4" onSubmit={assign}>
          <label className="font-medium text-slate-800">Học phần
            <select value={courseId} required onChange={(e) => setCourseId(e.target.value)} className="input-field mt-1">
              <option value="">Chọn học phần</option>
              {courses.map((course) => <option key={course.maMh} value={course.maMh}>{course.tenMh}</option>)}
            </select>
          </label>
          <label className="font-medium text-slate-800">Giảng viên
            <select value={teacherId} required onChange={(e) => setTeacherId(e.target.value)} className="input-field mt-1">
              <option value="">Chọn giảng viên</option>
              {teachers.map((teacher) => <option key={teacher.maGv} value={teacher.maGv}>{teacher.hoTen}</option>)}
            </select>
          </label>
          <label className="font-medium text-slate-800">Học kỳ
            <input value={semester} required maxLength={20} onChange={(e) => setSemester(e.target.value)} placeholder="HK1_2026-2027" className="input-field mt-1" />
          </label>
          <button className="btn-primary w-fit" disabled={busy}>Lưu phân công</button>
        </form>
      </details>}
      {admin && <details className="rounded-xl border border-slate-200 p-3">
        <summary className="cursor-pointer font-semibold text-slate-900">Cấu hình tín chỉ trước bảo vệ</summary>
        <p className="mt-2 text-sm text-slate-700">Mức tín chỉ áp dụng cho khóa mới và cho khóa chưa có mức tín chỉ. Mỗi khóa giữ danh sách môn bắt buộc từ khi tiếp nhận học viên đầu tiên.</p>
        <form className="mt-3 grid items-end gap-3 sm:grid-cols-3" onSubmit={saveCredits}>
          <label className="font-medium text-slate-800">Chương trình
            <select value={majorId} required onChange={(e) => {
              setMajorId(e.target.value);
              setCredits(majors.find((major) => String(major.maCn) === e.target.value)?.soTinChiHocPhan ?? '');
            }} className="input-field mt-1">
              <option value="">Chọn chuyên ngành</option>
              {majors.map((major) => <option key={major.maCn} value={major.maCn}>{major.tenCn} · {major.trinhDoDaoTao === 'TienSi' ? 'Tiến sĩ' : 'Thạc sĩ'}</option>)}
            </select>
          </label>
          <label className="font-medium text-slate-800">Số tín chỉ học phần
            <input type="number" required min={0} max={300} value={credits} onChange={(e) => setCredits(e.target.value === '' ? '' : Number(e.target.value))} className="input-field mt-1" />
          </label>
          <button className="btn-primary w-fit" disabled={busy}>Lưu yêu cầu học phần</button>
        </form>
      </details>}
      <label className="block font-medium text-slate-800">Phân công
        <select disabled={busy || assignmentsLoading} value={selected} onChange={(e) => setSelected(e.target.value)} className="input-field mt-1">
          <option value="">Chọn học phần theo học kỳ</option>
          {assignments.map((row) => <option key={keyOf(row)} value={keyOf(row)}>
            {row.monHoc.tenMh} · {row.hocKyNamHoc}{admin ? ' · ' + row.hoTen : ''}
          </option>)}
        </select>
      </label>
      {assignmentsLoading && <p role="status">Đang tải phân công…</p>}
      {!assignmentsLoading && !error && !assignments.length && <p className="text-slate-600">Chưa có phân công giảng dạy.</p>}
      {rosterLoading && assignment && <p role="status" className="text-slate-600">Đang tải học viên…</p>}
      {assignment && !error && !rosterLoading && !students.length && <p className="text-slate-600">Chưa có học viên đăng ký trong học kỳ này.</p>}
      {assignment && !rosterLoading && students.length>0 && (
        <div className="rounded-lg border border-slate-200 bg-[#f6f7f2] px-4 py-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm">Tiến độ nhập điểm</h3>
              <p className="mt-1 text-sm text-slate-700">{gradedCount}/{students.length} đã có điểm · {students.length-gradedCount} chưa chấm</p>
            </div>
            <button type="button" className="btn-secondary" disabled={busy} onClick={()=>setRosterVersion(v=>v+1)}>Tải lại danh sách</button>
          </div>
          <progress className="block h-2 w-full accent-[#225141]" max={students.length} value={gradedCount} aria-label="Số học viên đã có điểm"/>
        </div>
      )}
      {assignment && students.length > 0 && <form className="grid items-end gap-3 sm:grid-cols-3" onSubmit={submitGrade}>
        <label className="font-medium text-slate-800">Học viên
          <select disabled={busy} value={studentId} required onChange={(e) => {
            setStudentId(e.target.value);
            setNotice('');
            setError('');
            setReason('');
            const score = students.find((student) => student.maHv === e.target.value)?.diem;
            setGrade(score == null ? '' : Number(score));
          }} className="input-field mt-1">
            <option value="">Chọn học viên</option>
            {students.map((student) => <option key={student.maHv} value={student.maHv}>{student.hoTen} · {student.mshv}{student.trangThaiHocVien === 'TotNghiep' ? ' · Đã tốt nghiệp' : ''}</option>)}
          </select>
        </label>
        <label className="font-medium text-slate-800">Điểm (0–10)
          <input type="number" min={0} max={10} step={0.01} required disabled={busy || !studentId || gradeLocked} value={grade} onChange={(e) => setGrade(e.target.value === '' ? '' : Number(e.target.value))} className="input-field mt-1" />
        </label>
        {changed && <label className="sm:col-span-2">Lý do điều chỉnh điểm đã ghi nhận ({prior})
          <input className="input-field mt-1" disabled={busy} value={reason} onChange={e => setReason(e.target.value)} maxLength={500} required />
        </label>}
        <button className="btn-primary w-fit" disabled={busy || !studentId || gradeLocked || (prior!=null && !changed)}>Lưu điểm</button>
        {gradeLocked && <p role="status" className="text-slate-700 sm:col-span-3">Bảng điểm đã khóa vì học viên đã tốt nghiệp.</p>}
      </form>}
      {admin && assignment && <button className="btn-secondary text-rose-800" disabled={busy} onClick={() => {
        if (!window.confirm('Gỡ phân công giảng dạy này?')) return;
        void save(async () => { await monHocApi.huyPhanCong(assignment); setSelected(''); await loadAssignments(); }, 'Đã gỡ phân công.');
      }}>Gỡ phân công đang chọn</button>}
      {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-rose-50 px-4 py-2 text-rose-800">
        <span>{error}</span>
        {!students.length && <button type="button" className="min-h-11 underline" onClick={()=>{setListVersion(v=>v+1);setRosterVersion(v=>v+1);}}>Thử lại</button>}
      </div>}
      {notice && <p role="status" className="text-emerald-800">{notice}</p>}
    </section>
  );
}
