import { CourseRegistration } from '../components/CourseRegistration';
import { SemesterProgress } from '../components/SemesterProgress';
import { FileText as PortalFileText, Printer as PortalPrinter } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { searchKey } from '../lib/search';
import { RegistrationWindows } from '../components/RegistrationWindows';
import { CourseAssignments } from '../components/CourseAssignments';
import { useEffect, useRef, useState, FormEvent } from 'react';
import { AppShell } from '../components/layout/AppShell';
import { useAuth } from '../context/AuthContext';
import {
  monHocApi,
  chuyenNganhApi,
  MonHoc,
  DangKyMonHoc,
  ChuyenNganh,
  CourseSummary,
} from '../lib/api';
import { AcademicStore } from '../lib/academicStore';

export function HocPhanPage() {
  const { user } = useAuth();
  const [monHocList, setMonHocList] = useState<MonHoc[]>([]);
  const [summary, setSummary] = useState<CourseSummary>();
  const [dangKyList, setDangKyList] = useState<DangKyMonHoc[]>([]);
  const [chuyenNganhList, setChuyenNganhList] = useState<ChuyenNganh[]>([]);
  const [loading, setLoading] = useState(true);
  const [transcriptTerm,selectTranscriptTerm]=useState('');
  const [courseSearch,setCourseSearch] = useState('');
  const [params,setParams] = useSearchParams();
  const selected=params.get('tab');
  const activeTab=user?.vaiTro==='HocVien' ? selected==='register'?'register':'my-courses'
    : selected==='grading'?'grading':'manage';
  const setActiveTab=(tab:string)=>setParams({tab});
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showTranscriptModal, setShowTranscriptModal] = useState(false);
  const [showRegPrintModal, setShowRegPrintModal] = useState(false);
  const requestVersion=useRef(0);

  const [selectedHocKy, setSelectedHocKy] = useState(() => academicTerms()[0].id);
  const [submittingMh, setSubmittingMh] = useState<number | null>(null);

  const [tenMh, setTenMh] = useState('');
  const [soTinChi, setSoTinChi] = useState(3);
  const [maCn, setMaCn] = useState<number | ''>('');
  const [loaiHp, setLoaiHp] = useState<'BatBuoc' | 'TuChon'>('BatBuoc');

  const isHocVien = user?.vaiTro === 'HocVien';
  const canRegister = user?.hocVien?.trangThai === 'DangHoc';
  const [loadFailed,setLoadFailed] = useState(false);
  const isAdmin = user?.vaiTro === 'Admin';
  const isGiangVien = user?.vaiTro === 'GiangVien';

  const loadData = async () => {
    const version=++requestVersion.current;
    setLoading(true);
    setLoadFailed(false);
    try {
      const [catalog,majors,registrations,grades]=await Promise.all([
        isHocVien ? monHocApi.forLearner() : monHocApi.list(),
        chuyenNganhApi.list(),
        user && isHocVien && user.hocVien ? monHocApi.listDangKy(user.maNd) : null,
        user && isHocVien && user.hocVien ? monHocApi.gpa(user.maNd) : null,
      ]);
      if(version!==requestVersion.current) return;
      setMonHocList(catalog.data);
      setChuyenNganhList(majors.data);
      setDangKyList(registrations?.data || []);
      setSummary(grades?.data);
    } catch(err:any) {
      if(version!==requestVersion.current) return;
      setLoadFailed(true);
      setSummary(undefined);
      setMonHocList([]);
      setDangKyList([]);
      setMsg({
        type: 'error',
        text:
          err?.response?.data?.message ||
          'Không kết nối được máy chủ học vụ. Vui lòng kiểm tra kết nối và tải lại trang.',
      });
    } finally {
      if(version===requestVersion.current) setLoading(false);
    }
  };

  useEffect(() => {
    setMsg(null);
    void loadData();
    return ()=>{requestVersion.current++;};
  }, [user]);

  const handleDangKy = async (maMh: number) => {
    if (submittingMh!==null) return;
    setSubmittingMh(maMh);
    setMsg(null);
    const targetMh = monHocList.find((m) => m.maMh === maMh);

    try {
      const {data}=await monHocApi.dangKy({ maMh, hocKyNamHoc: selectedHocKy });
      setMsg({ type: 'success', text: data.canhBaoThongBao || `Đăng ký học phần "${targetMh?.tenMh || ''}" thành công!` });
      await loadData();
      AcademicStore.notifyStateChange('course_reg');
    } catch (err: any) {
      setMsg({
        type: 'error',
        text: err?.response?.data?.message || 'Đăng ký học phần không thành công. Vui lòng thử lại.',
      });
    } finally {
      setSubmittingMh(null);
    }
  };

  const handleHuyDangKy = async (maMh: number, hocKy: string) => {
    if (submittingMh!==null || !window.confirm('Bạn có chắc chắn muốn hủy đăng ký học phần này?')) return;
    setSubmittingMh(maMh);
    setMsg(null);
    try {
      await monHocApi.huyDangKy(maMh, hocKy);
      setMsg({ type: 'success', text: 'Đã hủy đăng ký học phần' });
      await loadData();
      AcademicStore.notifyStateChange('course_cancel');
    } catch (err: any) {
      setMsg({
        type: 'error',
        text: err?.response?.data?.message || 'Không hủy được đăng ký học phần. Vui lòng thử lại.',
      });
    } finally { setSubmittingMh(null); }
  };

  const handleCreateMonHoc = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await monHocApi.create({
        tenMh,
        soTinChi: Number(soTinChi),
        maCn: maCn ? Number(maCn) : undefined,
        loaiHp,
      });
      setMsg({ type: 'success', text: 'Tạo môn học mới thành công!' });
      setTenMh('');
      setSoTinChi(3);
      setMaCn('');
      await loadData();
    } catch (err: any) {
      setMsg({
        type: 'error',
        text: err?.response?.data?.message || 'Không tạo được học phần. Vui lòng kiểm tra lại thông tin.',
      });
    }
  };

  const requiredByCourse = new Map(monHocList.map(course => [course.maMh, course.batBuocTheoKhoa]));
  const courseLabel = (required?: boolean | null) => required == null ? 'Chưa xác định' : required ? 'Bắt buộc' : 'Tự chọn';
  const tongTinChiTichLuy = summary?.tongTinChiTichLuy ?? 0;
  const diemTbTichLuy = summary?.tongMonCoDiem ? summary.gpa10.toLocaleString('vi-VN',{minimumFractionDigits:2,maximumFractionDigits:2}) : 'Chưa có';
  const majorName = chuyenNganhList.find((major) => major.maCn === user?.hocVien?.maChuyenNganh)?.tenCn;
  const termEnrollments = dangKyList.filter((row) => termId(row.hocKyNamHoc) === selectedHocKy && row.trangThai !== 'Huy');
  const enrolledTerms = [...new Set(dangKyList.map((row) => termId(row.hocKyNamHoc)))]
    .sort((a,b)=>b.slice(-9).localeCompare(a.slice(-9)) || b.localeCompare(a));
  const transcriptRows=dangKyList.filter(row=>!transcriptTerm || termId(row.hocKyNamHoc)===transcriptTerm)
    .sort((a,b)=>enrolledTerms.indexOf(termId(a.hocKyNamHoc))-enrolledTerms.indexOf(termId(b.hocKyNamHoc)));

  const catalog=monHocList.filter(mh=>searchKey(['MH-'+mh.maMh,mh.tenMh,mh.chuyenNganh?.tenCn||'Dùng chung'].join(' ')).includes(searchKey(courseSearch)));
  return (
    <AppShell
      title={isHocVien?'Học phần và bảng điểm':isAdmin?'Quản lý học phần':'Học phần và nhập điểm'}
      subtitle={isHocVien?'Theo dõi kết quả từng học kỳ và đăng ký học phần.':undefined}
    >
      {!isHocVien && <RegistrationWindows courses={monHocList} admin={isAdmin} />}
      {isHocVien && !canRegister && <p role="status" className="mb-4 rounded-lg border border-slate-200 bg-white p-4 text-sm">
        {user?.hocVien?.trangThai==='TotNghiep'?'Hồ sơ đã tốt nghiệp. Bạn có thể xem và in bảng điểm.':'Chỉ học viên đang học được thay đổi đăng ký học phần.'}
      </p>}
      {msg && (
        <div
          role={msg.type==='success'?'status':'alert'}
          className={`mb-6 flex items-center justify-between rounded-xl p-4 text-sm font-medium shadow-sm transition-all ${
            msg.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            
            <span>{msg.text}</span>
          </div>
          <button
            onClick={() => {setMsg(null); if(loadFailed) void loadData();}}
            className="btn-secondary text-xs"
          >
            {loadFailed?'Thử lại':'Đóng'}
          </button>
        </div>
      )}

      {isHocVien && !loading && !loadFailed && <dl className="ledger ledger-3">
        <div><dt>Đã đăng ký</dt><dd>{dangKyList.filter(row=>row.trangThai!=='Huy').length}</dd><small>Học phần</small></div>
        <div><dt>Tích lũy</dt><dd>{tongTinChiTichLuy}</dd><small>Tín chỉ</small></div>
        <div><dt>GPA</dt><dd>{diemTbTichLuy}</dd><small>Thang 10</small></div>
      </dl>}
      <div className="section-tabs" role="group" aria-label="Chức năng học phần">
        {isHocVien ? <>
          <button onClick={()=>setActiveTab('my-courses')} aria-pressed={activeTab==='my-courses'}>Bảng điểm</button>
          <button onClick={()=>setActiveTab('register')} aria-pressed={activeTab==='register'}>Đăng ký học phần</button>
        </> : <>
          <button onClick={()=>setActiveTab('manage')} aria-pressed={activeTab==='manage'}>Danh mục môn học ({monHocList.length})</button>
          <button onClick={()=>setActiveTab('grading')} aria-pressed={activeTab==='grading'}>Nhập điểm học phần</button>
        </>}
      </div>
      {isHocVien && activeTab==='my-courses' && !loading && summary && <SemesterProgress summary={summary}/>}
      {isHocVien && !loadFailed && activeTab === 'my-courses' && (
        <section aria-label="Danh sách học phần đã đăng ký" className="card" id="ket-qua-mon">
          <header className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="font-sans text-base font-bold text-slate-900">Kết quả từng học phần</h2>
              <p className="text-xs text-slate-500">Chi tiết kết quả học tập các môn học trong chương trình</p>
            </div>
            {dangKyList.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowRegPrintModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-all cursor-pointer shadow-2xs"
                >
                  <PortalFileText size={17} aria-hidden="true" className="shrink-0 text-brand-700"/>
                  <span>In phiếu đăng ký học phần</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowTranscriptModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 transition-all cursor-pointer shadow-sm"
                >
                  <PortalPrinter size={17} aria-hidden="true" className="shrink-0 text-brand-700"/>
                  <span>In bảng điểm tích lũy</span>
                </button>
              </div>
            )}
          </header>

          {loading ? (
            <p role="status" className="py-8 text-center text-sm text-slate-700">Đang tải bảng điểm…</p>
          ) : dangKyList.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-semibold text-slate-600">Bạn chưa đăng ký môn học nào</p>
              <button type="button" className="btn-secondary mt-3" onClick={()=>setActiveTab('register')}>Chọn học phần</button>
            </div>
          ) : (
            <div>
              <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1">
                <label className="flex flex-wrap items-center gap-2 text-sm font-medium">Lọc học kỳ
                  <select className="input-field !w-auto" value={transcriptTerm} onChange={e=>selectTranscriptTerm(e.target.value)}>
                    <option value="">Tất cả học kỳ</option>
                    {enrolledTerms.map(id=><option key={id} value={id}>{id.replace('_',' · ')}</option>)}
                  </select>
                </label>
                <span role="status" className="text-xs text-slate-600">{transcriptRows.length} lượt học · Bản in tích lũy gồm tất cả các kỳ</span>
              </div>
              <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Bảng điểm học phần">
              <table className="semester-table w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="py-3 px-4 font-bold">Học kỳ</th>
                    <th className="py-3 px-4 font-bold">Mã HP</th>
                    <th className="py-3 px-4 font-bold">Tên môn học</th>
                    <th className="py-3 px-4 font-bold">Số tín chỉ</th>
                    <th className="py-3 px-4 font-bold">Loại học phần</th>
                    <th className="py-3 px-4 font-bold">Điểm số</th>
                    <th className="py-3 px-4 font-bold">Trạng thái</th>
                    <th className="py-3 px-4 font-bold text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transcriptRows.map((dk) => (
                    <tr key={`${dk.maMh}-${dk.hocKyNamHoc}`} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-semibold text-slate-700">{dk.hocKyNamHoc}</td>
                      <td className="py-3 px-4 font-mono text-slate-500">MH-{dk.maMh}</td>
                      <td className="py-3 px-4 font-medium text-slate-900">{dk.monHoc?.tenMh}</td>
                      <td className="py-3 px-4 text-slate-600">{dk.tinChiDangKy ?? dk.monHoc?.soTinChi} TC</td>
                      <td className="py-3 px-4">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                            requiredByCourse.get(dk.maMh)
                              ? 'bg-blue-50 text-blue-700 border border-blue-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {courseLabel(requiredByCourse.get(dk.maMh))}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-bold text-sm">
                        {dk.ketQua ? (
                          <span className={dk.ketQua.dat ? 'text-emerald-600' : 'text-rose-600'}>
                            {Number(dk.diem).toLocaleString('vi-VN')}
                            {dk.nguongDat != null && <small className="block text-slate-700" title={dk.canCuDiem}>Mốc đạt {Number(dk.nguongDat).toLocaleString('vi-VN')}</small>}
                          </span>
                        ) : (
                          <span className="text-slate-400 font-normal">Chưa có</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            dk.ketQua?.dat
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-blue-50 text-blue-700 border border-blue-200'
                          }`}
                        >
                          {courseStatus(dk)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {canRegister && dk.trangThai !== 'Huy' && dk.diem == null ? (
                          <button
                            disabled={loading || submittingMh!==null}
                            onClick={() => handleHuyDangKy(dk.maMh, dk.hocKyNamHoc)}
                            className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-600 hover:bg-rose-100 transition-all"
                          >
                            Hủy đăng ký
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">Đã khóa</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          )}

        </section>
      )}

      {isHocVien && !loadFailed && activeTab==='register' && (summary ?
        <CourseRegistration courses={monHocList} rows={dangKyList} summary={summary} term={selectedHocKy}
          terms={academicTerms().map(row=>row.id)} onTerm={setSelectedHocKy} enabled={canRegister}
          loading={loading || submittingMh!==null} onRegister={handleDangKy} />
        : <p role="status" className="card text-sm">{loading?'Đang tải chương trình học…':'Cần có hồ sơ đào tạo để xem học phần đăng ký.'}</p>)}

      {(isAdmin || isGiangVien) && activeTab === 'manage' && (
        <div className={isAdmin?'grid grid-cols-1 gap-5 lg:grid-cols-3':''}>

          <section aria-label="Danh mục môn học" className="card lg:col-span-2">
            <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <input type="search" className="input-field sm:max-w-sm" value={courseSearch} onChange={e=>setCourseSearch(e.target.value)} aria-label="Tìm môn học" placeholder="Mã, môn học, chuyên ngành…"/>
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                {catalog.length} môn học
              </span>
            </header>

            <div className="overflow-x-auto" role="region" aria-label="Danh mục theo chương trình" tabIndex={0}>
              <table className="course-list w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="py-3 px-4 font-bold">Mã</th>
                    <th className="py-3 px-4 font-bold">Tên môn học</th>
                    <th className="py-3 px-4 font-bold">Tín chỉ</th>
                    <th className="py-3 px-4 font-bold">Chuyên ngành</th>
                    <th className="py-3 px-4 font-bold">Loại học phần</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading && <tr><td role="status" colSpan={5} className="p-5">Đang tải môn học…</td></tr>}
                  {!loading && !catalog.length && <tr><td colSpan={5} className="p-6 text-center">Không có môn học phù hợp.
                    {courseSearch && <button className="ml-2 text-brand-700 underline" onClick={()=>setCourseSearch('')}>Xóa tìm kiếm</button>}
                  </td></tr>}
                  {catalog.map((mh) => (
                    <tr key={mh.maMh} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-slate-500">MH-{mh.maMh}</td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{mh.tenMh}</td>
                      <td className="py-3 px-4 font-medium text-indigo-600">{mh.soTinChi} TC</td>
                      <td className="py-3 px-4 text-slate-600">{mh.chuyenNganh?.tenCn || 'Dùng chung'}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                            mh.loaiHp === 'BatBuoc'
                              ? 'bg-blue-50 text-blue-700 border border-blue-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {mh.loaiHp === 'BatBuoc' ? 'Bắt buộc' : 'Tự chọn'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {isAdmin && (
            <aside aria-label="Thêm môn học mới" className="card h-fit">
              <h2 className="font-sans text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
                Thêm môn học
              </h2>

              <form onSubmit={handleCreateMonHoc} className="mt-4 space-y-4 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Tên môn học *</label>
                  <input
                    type="text"
                    required
                    value={tenMh}
                    onChange={(e) => setTenMh(e.target.value)}
                    placeholder="VD: Học sâu & Thị giác máy tính"
                    className="input-field w-full text-xs"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Số tín chỉ *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={15}
                    value={soTinChi}
                    onChange={(e) => setSoTinChi(Number(e.target.value))}
                    className="input-field w-full text-xs"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Chuyên ngành</label>
                  <select
                    value={maCn}
                    onChange={(e) => setMaCn(e.target.value ? Number(e.target.value) : '')}
                    className="input-field w-full text-xs"
                  >
                    <option value="">-- Dùng chung toàn khóa --</option>
                    {chuyenNganhList.map((cn) => (
                      <option key={cn.maCn} value={cn.maCn}>
                        {cn.tenCn} ({cn.trinhDoDaoTao})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Loại học phần *</label>
                  <select
                    value={loaiHp}
                    onChange={(e) => setLoaiHp(e.target.value as any)}
                    className="input-field w-full text-xs"
                  >
                    <option value="BatBuoc">Bắt buộc</option>
                    <option value="TuChon">Tự chọn</option>
                  </select>
                </div>

                <button type="submit" className="btn-primary w-full justify-center py-2.5 text-xs font-bold mt-2">
                  Lưu môn học mới
                </button>
              </form>
            </aside>
          )}
        </div>
      )}

      {(isAdmin || isGiangVien) && activeTab === 'grading' && (
        <CourseAssignments courses={monHocList} majors={chuyenNganhList} admin={isAdmin} />
      )}

      {showTranscriptModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
        >
          <article className="card max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl animate-in fade-in zoom-in duration-200">
            <header className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700 border border-blue-200">
                  Phòng Đào tạo Sau Đại học
                </span>
                <h3 className="font-sans text-lg font-bold text-slate-900 mt-1">
                  Bản Kết Quả Học Tập &amp; Điểm Tích Lũy Toàn Khóa
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTranscriptModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 text-lg font-bold cursor-pointer"
              >
                ✕
              </button>
            </header>

            <div className="print-document my-6 space-y-4 text-xs text-slate-800 leading-relaxed font-sans" id="printable-transcript">
              <div className="flex justify-between items-center text-center border-b border-slate-200 pb-3">
                <div className="text-left">
                  <p className="font-bold uppercase text-xs text-slate-700">QUẢN LÝ ĐÀO TẠO SAU ĐẠI HỌC</p>
                  <p className="font-semibold text-xs text-slate-500">PHÒNG ĐÀO TẠO SAU ĐẠI HỌC</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-xs text-slate-700">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p>
                  <p className="italic text-xs text-slate-500">Độc lập - Tự do - Hạnh phúc</p>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 p-4 border border-slate-200 grid grid-cols-2 gap-2">
                <div>
                  <span className="font-semibold text-slate-600">Họ và tên học viên: </span>
                  <strong className="text-slate-900">{user?.hoTen || 'Chưa có dữ liệu'}</strong>
                </div>
                <div>
                  <span className="font-semibold text-slate-600">Mã số học viên: </span>
                  <strong className="font-mono text-slate-900">{user?.hocVien?.mshv || 'Chưa cấp MSHV'}</strong>
                </div>
                <div>
                  <span className="font-semibold text-slate-600">Trình độ đào tạo: </span>
                  <strong className="text-blue-600">{user?.hocVien?.trinhDo === 'TienSi' ? 'Tiến sĩ' : user?.hocVien?.trinhDo === 'ThacSi' ? 'Thạc sĩ' : 'Chưa có dữ liệu'}</strong>
                </div>
                <div>
                  <span className="font-semibold text-slate-600">Chuyên ngành: </span>
                  <strong className="text-slate-900">{majorName || 'Chưa có dữ liệu'}</strong>
                </div>
              </div>

              <table className="w-full text-left text-xs border border-slate-200 mt-4">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-100 text-slate-700 font-bold">
                    <th className="py-2.5 px-3 border-r border-slate-200">TT</th>
                    <th className="py-2.5 px-3 border-r border-slate-200">Học kỳ</th>
                    <th className="py-2.5 px-3 border-r border-slate-200">Tên Học Phần</th>
                    <th className="py-2.5 px-3 text-center border-r border-slate-200">Tín chỉ</th>
                    <th className="py-2.5 px-3 text-center border-r border-slate-200">Điểm (10)</th>
                    <th className="py-2.5 px-3 text-center border-r border-slate-200">Điểm Chữ</th>
                    <th className="py-2.5 px-3 text-center">Đánh giá</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {dangKyList.map((dk, idx) => {
                    const grade = dk.ketQua;
                    return (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="py-2 px-3 border-r border-slate-200 font-mono text-center">{idx + 1}</td>
                        <td className="py-2 px-3 border-r border-slate-200">{dk.hocKyNamHoc}</td>
                        <td className="py-2 px-3 border-r border-slate-200 font-semibold">{dk.monHoc?.tenMh}</td>
                        <td className="py-2 px-3 border-r border-slate-200 text-center font-bold">{dk.tinChiDangKy ?? dk.monHoc?.soTinChi}</td>
                        <td className="py-2 px-3 border-r border-slate-200 text-center font-bold">
                          {grade ? dk.diem : '-'}
                        </td>
                        <td className="py-2 px-3 border-r border-slate-200 text-center font-bold text-blue-600">{grade?.diemChu ?? '-'}</td>
                        <td className="py-2 px-3 text-center">
                          <span className={grade?.dat ? 'text-emerald-600 font-bold' : 'text-slate-400'}>
                            {courseStatus(dk)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div className="rounded-xl bg-blue-50/60 p-4 border border-blue-200 flex flex-wrap justify-between items-center text-xs">
                <div>
                  <p className="font-semibold text-slate-700">
                    Tổng số tín chỉ tích lũy: <strong className="text-blue-700 font-bold">{tongTinChiTichLuy} tín chỉ</strong>
                  </p>
                  <p className="font-semibold text-slate-700">
                    Điểm trung bình chung tích lũy (GPA 10): <strong className="text-emerald-700 font-bold">{diemTbTichLuy}</strong>
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-slate-700">
                    Xếp loại học lực tích lũy: <strong className="text-emerald-700 font-bold">{summary?.xepLoai || 'Chưa có điểm'}</strong>
                  </p>
                  <p className="text-xs text-slate-500">Bản tham khảo kết quả trên hệ thống</p>
                </div>
              </div>

              <div className="pt-6 grid grid-cols-2 text-center text-xs">
                <div>
                  <p className="font-semibold">NGƯỜI LẬP BẢNG ĐIỂM</p>
                  <p className="italic text-xs text-slate-400 mt-12">(Ký và ghi rõ họ tên)</p>
                </div>
                <div>
                  <p className="font-semibold">TRƯỞNG PHÒNG ĐÀO TẠO SAU ĐẠI HỌC</p>
                  <p className="italic text-xs text-slate-400 mt-12">(Ký tên và đóng dấu)</p>
                </div>
              </div>
            </div>

            <footer className="flex justify-end gap-3 pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setShowTranscriptModal(false)}
                className="btn-secondary text-xs py-2 px-4 cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="btn-primary text-xs py-2 px-5 flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <PortalPrinter size={17} aria-hidden="true" className="shrink-0 text-brand-700"/>
                <span>In bản tham khảo kết quả học tập</span>
              </button>
            </footer>
          </article>
        </div>
      )}

      {showRegPrintModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
        >
          <article className="card max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl animate-in fade-in zoom-in duration-200">
            <header className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700 border border-blue-200">
                  Bản tham khảo
                </span>
                <h3 className="font-sans text-lg font-bold text-slate-900 mt-1">
                  Phiếu Đăng Ký Học Phần Đào Tạo
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowRegPrintModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 text-lg font-bold cursor-pointer"
              >
                ✕
              </button>
            </header>

            <label className="mt-4 block text-sm font-semibold text-slate-700">Chọn học kỳ để in
              <select className="input-field mt-1" value={selectedHocKy} onChange={(event) => setSelectedHocKy(event.target.value)}>
                {[...new Set([selectedHocKy, ...enrolledTerms])].map((term) => <option key={term}>{term}</option>)}
              </select>
            </label>
            <div className="print-document my-6 space-y-4 text-xs text-slate-800 leading-relaxed font-sans" id="printable-reg-form">
              <div className="flex justify-between items-center text-center border-b border-slate-200 pb-3">
                <div className="text-left">
                  <p className="font-bold uppercase text-xs text-slate-700">QUẢN LÝ ĐÀO TẠO SAU ĐẠI HỌC</p>
                  <p className="font-semibold text-xs text-slate-500">PHÒNG ĐÀO TẠO</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-xs text-slate-700">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p>
                  <p className="italic text-xs text-slate-500">Độc lập - Tự do - Hạnh phúc</p>
                </div>
              </div>

              <div className="text-center py-2">
                <h4 className="font-bold uppercase text-sm text-slate-900">PHIẾU ĐĂNG KÝ HỌC PHẦN</h4>
                <p className="italic text-slate-600">{selectedHocKy}</p>
              </div>

              <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-200 space-y-1.5">
                <p><strong>Họ và tên NCS:</strong> {user?.hoTen || 'Chưa có dữ liệu'} · <strong>MSHV:</strong> {user?.hocVien?.mshv || 'Chưa cấp MSHV'}</p>
                <p><strong>Chuyên ngành:</strong> {majorName || 'Chưa có dữ liệu'} · <strong>Khóa:</strong> {user?.hocVien?.khoaHoc || 'Chưa có dữ liệu'}</p>
              </div>

              <table className="w-full text-left text-xs border border-slate-200 mt-3">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-100 text-slate-700 font-bold">
                    <th className="py-2 px-3 border-r border-slate-200">TT</th>
                    <th className="py-2 px-3 border-r border-slate-200">Mã HP</th>
                    <th className="py-2 px-3 border-r border-slate-200">Tên Môn Học Đăng Ký</th>
                    <th className="py-2 px-3 text-center border-r border-slate-200">Tín chỉ</th>
                    <th className="py-2 px-3 text-center">Trạng Thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {!termEnrollments.length && <tr><td className="p-3 text-slate-600" colSpan={5}>Chưa có học phần đăng ký trong kỳ này.</td></tr>}
                  {termEnrollments.map((dk, idx) => (
                    <tr key={idx}>
                      <td className="py-2 px-3 border-r border-slate-200 text-center font-mono">{idx + 1}</td>
                      <td className="py-2 px-3 border-r border-slate-200 font-mono">MH-{dk.maMh}</td>
                      <td className="py-2 px-3 border-r border-slate-200 font-medium">{dk.monHoc?.tenMh}</td>
                      <td className="py-2 px-3 border-r border-slate-200 text-center font-bold">{dk.tinChiDangKy ?? dk.monHoc?.soTinChi}</td>
                      <td className="py-2 px-3 text-center">
                        <span className="text-emerald-700 font-semibold">{dk.ketQua ? courseStatus(dk) : 'Đã đăng ký'}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="pt-6 grid grid-cols-2 text-center text-xs">
                <div>
                  <p className="font-semibold">NGHIÊN CỨU SINH</p>
                  <p className="italic text-xs text-slate-400 mt-12">(Ký và ghi rõ họ tên)</p>
                </div>
                <div>
                  <p className="font-semibold">TRƯỞNG KHOA / CỐ VẤN HỌC TẬP</p>
                  <p className="italic text-xs text-slate-400 mt-12">(Ký tên và phê duyệt)</p>
                </div>
              </div>
            </div>

            <footer className="flex justify-end gap-3 pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setShowRegPrintModal(false)}
                className="btn-secondary text-xs py-2 px-4 cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="btn-primary text-xs py-2 px-5 flex items-center gap-1.5 cursor-pointer shadow-md font-bold"
              >
                <PortalPrinter size={17} aria-hidden="true" className="shrink-0 text-brand-700"/>
                <span>In thông tin đăng ký</span>
              </button>
            </footer>
          </article>
        </div>
      )}
    </AppShell>
  );
}

function courseStatus(row: DangKyMonHoc) {
  if (row.trangThai === 'Huy') return 'Đã hủy';
  if (!row.ketQua) return 'Đang học';
  return row.ketQua.dat ? 'Đạt' : 'Không đạt';
}

function termId(term: string) {
  return term.replace(/^(HK[123]) \((\d{4}-\d{4})\)$/, '$1_$2');
}

function academicTerms() {
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const date=new Date(today+'T12:00:00');
  const year = date.getFullYear() - (date.getMonth() < 8 ? 1 : 0);
  const current = date.getMonth() >= 8 || date.getMonth() === 0 ? 1 : date.getMonth() < 6 ? 2 : 3;
  return [current, ...[1, 2, 3].filter((term) => term !== current)].map((term) => ({
    id: `HK${term}_${year}-${year + 1}`, label: `Học kỳ ${term} (${year}–${year + 1})`,
  }));
}
