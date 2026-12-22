import { ArrowRight, ArrowUpRight, CalendarDays } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { useAuth } from '../context/AuthContext';
import { AcademicRiskTable, MajorDistributionChart, PublicationTrendChart, SlaWarningChart, SupervisorWorkloadGauge } from '../components/analytics/AnalyticsCharts';
import { SkeletonCard } from '../components/ui/Skeleton';
import { thesisStatusLabels } from '../components/StatusBadge';
import { ACADEMIC_STATE_EVENT } from '../lib/academicStore';
import { analyticsApi, deTaiApi, hoiDongApi, hoSoApi, tienDoApi, baiBaoApi, DeTai, HoiDong, CurrentUser } from '../lib/api';
import { exportSlaReportExcel } from '../lib/exportService';

function useDashboardData<T>(loadData: () => Promise<T>) {
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let currentRequest = 0;
    const refresh = async () => {
      const request = ++currentRequest;
      setLoading(true);
      setError(false);
      try {
        const result = await loadData();
        if (request === currentRequest) setData(result);
      } catch {
        if (request === currentRequest) setError(true);
      } finally {
        if (request === currentRequest) setLoading(false);
      }
    };
    void refresh();
    window.addEventListener(ACADEMIC_STATE_EVENT, refresh);
    return () => {
      currentRequest++;
      window.removeEventListener(ACADEMIC_STATE_EVENT, refresh);
    };
  }, [loadData]);

  return { data, loading, error };
}

function DataStatus({ loading, error }: { loading: boolean; error: boolean }) {
  if (error) return <p className="card text-sm text-rose-800" role="alert">Không tải được dữ liệu học vụ. <button type="button" className="ml-2 underline" onClick={()=>window.dispatchEvent(new Event(ACADEMIC_STATE_EVENT))}>Thử lại</button></p>;
  if (loading) return <div role="status" aria-label="Đang tải dữ liệu học vụ"><SkeletonCard /></div>;
  return null;
}

function Metric({ title, value, to }: { title: string; value: string | number; to?: string }) {
  return <div><dt>{title}</dt>
    <dd>{to?<Link to={to} className={typeof value==='string'?'text-lg tracking-normal':''}>{value} <ArrowUpRight className="inline text-brand-600" aria-hidden="true" size={16}/></Link>:value}</dd>
  </div>;
}

function ThesisList({ theses, councils }: { theses: DeTai[]; councils: HoiDong[] }) {
  const schedule = councils.filter(c=>!c.ketQua && c.ngayBaoVe).sort((a,b)=>Date.parse(a.ngayBaoVe)-Date.parse(b.ngayBaoVe));
  const date = (value:string)=>new Date(value).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});
  return <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,.48fr)]">
    <section className="sheet">
      <header className="sheet-heading"><h2>Đề tài nghiên cứu</h2><Link to="/de-tai">Mở danh sách →</Link></header>
      {theses.length ? <ul className="divide-y divide-slate-200">
        {theses.slice(0,8).map(thesis=><li key={thesis.maDt} className="p-5">
          <p className="mb-2 text-[13px] text-slate-600">{[thesis.hocVien?.nguoiDung?.hoTen,thesisStatusLabels[thesis.trangThai]||thesis.trangThai].filter(Boolean).join(' · ')}</p>
          <Link className="font-semibold leading-relaxed text-brand-900 underline-offset-4 hover:underline" to={'/de-tai/'+thesis.maDt}>{thesis.tenDt}</Link>
          {thesis.hanNopLuanAn && !thesis.ngayTrinhLuanAn && <p className="mt-2 text-sm text-slate-600">Hạn nộp {date(thesis.hanNopLuanAn)}</p>}
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[13px] font-medium text-brand-700">
            <Link className="underline underline-offset-4" to={'/de-tai/'+thesis.maDt+'#bao-cao'}>Báo cáo tiến độ</Link>
            <Link className="underline underline-offset-4" to={'/de-tai/'+thesis.maDt+'#defense-checklist'}>Điều kiện bảo vệ</Link>
          </div>
        </li>)}
      </ul>:<p className="p-5 text-sm text-slate-600">Chưa có đề tài trong hồ sơ.</p>}
    </section>
    <section className="sheet">
      <header className="sheet-heading"><h2>Lịch hội đồng</h2><Link to="/hoi-dong">Xem tất cả →</Link></header>
      {schedule.length ? <ul className="divide-y divide-slate-200">
        {schedule.slice(0,3).map(c=><li key={c.maHd} className="space-y-1.5 p-5 text-sm">
          <time className="font-semibold text-brand-700" dateTime={c.ngayBaoVe}>{new Date(c.ngayBaoVe).toLocaleString('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'})}</time>
          <p>{c.deTai?.tenDt}</p>
          <p className="text-slate-600">{c.trucTuyen?'Trực tuyến':c.diaDiem}</p>
        </li>)}
      </ul> : <p className="p-5 text-sm text-slate-600">Không có hội đồng đang chờ đánh giá.</p>}
    </section>
  </div>;
}

async function loadLearnerDashboard() {
  const [profile, theses, councils] = await Promise.all([
    hoSoApi.hoSoHocVienCuaToi().then((res) => res.data).catch((error) => {
      if (error?.response?.status === 404) return null;
      throw error;
    }),
    deTaiApi.list().then((res) => res.data),
    hoiDongApi.list().then((res) => res.data),
  ]);
  const thesis = theses[0];
  const [reports, articles] = await Promise.all([
    thesis ? tienDoApi.listByDeTai(thesis.maDt).then((res) => res.data) : [],
    profile ? baiBaoApi.listByHocVien(profile.maHv).then((res) => res.data) : [],
  ]);
  return { profile, theses, councils, reports, articles };
}

function LearnerDashboard({ user }: { user: CurrentUser }) {
  const { data, loading, error } = useDashboardData(loadLearnerDashboard);
    return <div className="space-y-8">
    <DataStatus loading={loading} error={error} />
    {data && <>
       <section className="relative border-l-[3px] border-[#a47e41] pl-5">
         <h2 className="mb-1 font-display text-2xl font-medium text-slate-900">{user.hoTen}</h2>
        {data.profile
          ? <p className="text-sm text-slate-600">{[data.profile.mshv, data.profile.trinhDo === 'TienSi' ? 'Tiến sĩ' : 'Thạc sĩ', data.profile.chuyenNganh?.tenCn, data.profile.khoaHoc].filter(Boolean).join(' · ')}</p>
          : <p className="text-sm text-slate-600">Hồ sơ đào tạo đang chờ Phòng đào tạo cập nhật.</p>}
         <Link to="/ho-so" className="text-sm font-semibold text-blue-800 underline underline-offset-4 hover:text-blue-950">Hồ sơ và đơn học vụ</Link>
      </section>
       <dl className="ledger">
        <Metric title="Học phần" value="Xem bảng điểm" to="/hoc-phan" />
        <Metric title="Báo cáo đề tài gần nhất" value={data.reports.length} to={data.theses[0] ? '/de-tai/' + data.theses[0].maDt : '/de-tai'} />
        <Metric title="Bài báo đã khai báo" value={data.articles.length} />
        <Metric title="Lịch bảo vệ đã xếp" value={data.councils.filter((item) => !item.ketQua).length} to="/hoi-dong" />
      </dl>
      <ThesisList theses={data.theses} councils={data.councils} />
    </>}
  </div>;
}

async function loadLecturerDashboard() {
  const [theses, councils] = await Promise.all([deTaiApi.list(), hoiDongApi.list()]);
  return { theses: theses.data, councils: councils.data };
}

function LecturerDashboard({ user }: { user: CurrentUser }) {
  const { data, loading, error } = useDashboardData(loadLecturerDashboard);
  return <div className="space-y-8">
    <DataStatus loading={loading} error={error} />
    {data && <>
      <dl className="ledger">
        <Metric title="Đề tài được hướng dẫn" value={data.theses.length} to="/de-tai" />
        <Metric title="Đề tài chờ duyệt" value={data.theses.filter((item) => item.trangThai === 'ChoDuyet').length} to="/de-tai?trangThai=ChoDuyet" />
        <Metric title="Hội đồng được phân công" value={data.councils.filter((item) => !item.ketQua && item.thanhVien?.some((member) => member.maGv === user.maNd)).length} to="/hoi-dong" />
        <Metric title="Học phần được phân công" value="Nhập điểm" to="/hoc-phan?tab=grading" />
      </dl>
      <ThesisList theses={data.theses} councils={data.councils.filter(c=>c.thanhVien?.some(member=>member.maGv===user.maNd))} />
    </>}
  </div>;
}

async function loadAdminDashboard() {
  const [overview, warnings, trends, majors, workloads] = await Promise.all([
    analyticsApi.getOverview(), analyticsApi.getSlaWarnings(), analyticsApi.getPublicationTrends(),
    analyticsApi.getMajorsDistribution(), analyticsApi.getSupervisorWorkload(),
  ]);
  return { overview: overview.data, warnings: warnings.data, trends: trends.data, majors: majors.data, workloads: workloads.data };
}

function GraduationQueue() {
  const [revision,refresh]=useState(0);
  const [expanded,expand]=useState(false);
  const [rows,setRows]=useState<Awaited<ReturnType<typeof hoSoApi.hangDoiTotNghiep>>['data']>();
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    let current=true;
    setFailed(false);
    setRows(undefined);
    hoSoApi.hangDoiTotNghiep().then(res=>{if(current)setRows(res.data);})
      .catch(()=>{if(current)setFailed(true);});
    return ()=>{current=false;};
  },[revision]);
  if(failed) return <p role="alert">Chưa tải được phiếu tốt nghiệp. <button className="btn-secondary" onClick={()=>refresh(n=>n+1)}>Thử lại</button></p>;
  if(!rows) return <p role="status">Đang kiểm tra phiếu tốt nghiệp…</p>;
  if(!rows.length) return null;
  return <section className="card" aria-label="Phiếu tốt nghiệp">
    <header className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-display text-xl">Đối chiếu tốt nghiệp</h2>
      <span className="text-sm font-semibold text-brand-700">{rows.filter(r=>r.duocDuyet).length} phiếu cần bạn xác nhận</span>
    </header>
    <ul className="mt-3 divide-y divide-paper-deep">{rows.slice(0,expanded?undefined:5).map(row=>
      <li key={row.maDt}><Link to={'/de-tai/'+row.maDt} className="flex min-h-14 flex-wrap items-center justify-between gap-2 py-3 text-sm hover:underline">
        <span className="break-all">{row.mshv} · {new Date(row.ngayLap).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</span>
        <span className="inline-flex items-center gap-2 font-semibold">{row.trangThai==='TraLai'?'Cần bổ sung':row.duocDuyet?'Mở phiếu đối chiếu':'Chờ cán bộ khác'} <ArrowRight size={16} aria-hidden="true"/></span>
      </Link></li>)}</ul>
    {rows.length>5 && <button className="btn-secondary" aria-expanded={expanded} onClick={()=>expand(!expanded)}>{expanded?'Thu gọn':'Xem cả '+rows.length+' phiếu'}</button>}
  </section>;
}

function AdminDashboard() {
  const [exporting,setExporting]=useState(false);
  const [exportError,setExportError]=useState(false);
  async function download(rows: Parameters<typeof exportSlaReportExcel>[0]) {
    if (exporting || !window.confirm('Tệp có tên, mã học viên và đề tài. Chỉ dùng nội bộ. Tiếp tục xuất Excel?')) return;
    setExporting(true);
    setExportError(false);
    try { await exportSlaReportExcel(rows); }
    catch { setExportError(true); }
    finally { setExporting(false); }
  }
  const { data, loading, error } = useDashboardData(loadAdminDashboard);
  const [major, setMajor] = useState('');
  if (!data) return <DataStatus loading={loading} error={error} />;
  const { overview, warnings, trends, majors, workloads } = data;
  const warningMajors = [...new Set(warnings.map((warning) => warning.chuyenNganh))].sort((a, b) => a.localeCompare(b, 'vi'));
  const deadlines = [...warnings].sort((a,b)=>a.soNgayConLai-b.soNgayConLai).slice(0,3);
  const filteredWarnings = major ? warnings.filter((warning) => warning.chuyenNganh === major) : warnings;

  return <div className="space-y-6">
    <DataStatus loading={false} error={error} />
    <dl className="ledger">
      <div><dt>Học viên</dt><dd>{overview.tongHocVien}</dd><small>{overview.tongNcsTienSi} tiến sĩ · {overview.tongThacSi} thạc sĩ</small></div>
      <div><dt>Đề tài đang thực hiện</dt><dd>{overview.deTaiDangLam}</dd><small>Trong {overview.tongDeTai} đề tài</small></div>
      <div><dt>Đã bảo vệ</dt><dd>{overview.deTaiDaBaoVe}</dd><small>{overview.deTaiDuDKBaoVe} đủ điều kiện bảo vệ</small></div>
      <div><dt>ISI / Scopus có ngày</dt><dd>{overview.tongBaiBaoIsiScopus}</dd><small>{overview.tongBaiBaoHdgsnn} bài HĐGSNN</small></div>
    </dl>
    <GraduationQueue />
    <div className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,.47fr)]">
      <section aria-labelledby="next-deadlines" className="sheet">
        <header className="sheet-heading">
          <h2 id="next-deadlines">Hạn trình luận án gần nhất</h2>
          <a href="#canh-bao">Tất cả mốc theo dõi ({warnings.length}) →</a>
        </header>
        {deadlines.length ? <ol className="divide-y divide-slate-200">
        {deadlines.map(row=><li key={row.id}>
          <Link to={'/de-tai/'+row.id} className="group grid gap-2 px-4 py-[1.18rem] hover:bg-brand-50 sm:grid-cols-[6rem_minmax(0,1fr)_auto] sm:items-center sm:gap-5 sm:px-5">
            <time dateTime={row.hanTheoDoi} className="text-[13px] font-medium text-slate-700">
              {new Date(row.hanTheoDoi).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:'numeric'})}
              {row.tamTinh && <span className="ml-2 text-xs font-normal sm:ml-0 sm:block">Tạm tính</span>}
            </time>
            <span className="min-w-0 sm:border-l sm:border-slate-200 sm:pl-5">
              <span className="block break-words text-sm font-semibold text-slate-900">{row.hoTen} <span className="ml-1 text-xs font-normal text-slate-600">{row.mshv}</span></span>
              <span className="mt-1 block truncate text-[13px] text-slate-600" title={row.tenDt}>{row.tenDt}</span>
            </span>
            <span className={'flex items-center justify-between gap-4 text-[13px] font-semibold '+(row.mucDoCanhBao==='BaoDongDo'?'text-rose-800':row.mucDoCanhBao==='CanDayNhanh'?'text-amber-800':'text-brand-700')}>
              {row.soNgayConLai<0?'Quá hạn '+(-row.soNgayConLai)+' ngày':row.soNgayConLai===0?'Đến hạn hôm nay':'Còn '+row.soNgayConLai+' ngày'}
              <ArrowUpRight size={17} className="text-slate-500 group-hover:text-brand-700" aria-hidden="true"/>
            </span>
          </Link>
        </li>)}
      </ol> : <p className="rounded-lg border border-slate-200 bg-paper-raised p-5 text-sm text-slate-600">Chưa có luận án cần theo dõi thời hạn.</p>}
      </section>
      <aside className="sheet flex flex-col" aria-label="Việc học vụ">
        <header className="sheet-heading"><h2>Việc học vụ</h2></header>
        <div className="flex flex-1 flex-col justify-center gap-4 px-5 py-4 sm:px-6">
          <div>
            <p className="text-sm font-semibold">{overview.deTaiChoDuyet ? overview.deTaiChoDuyet+' đề tài chờ duyệt' : 'Đã duyệt hết đề tài trong hàng đợi'}</p>
            <Link to={overview.deTaiChoDuyet ? '/de-tai?trangThai=ChoDuyet' : '/de-tai'} className="btn-primary mt-3">
              {overview.deTaiChoDuyet?'Xem đề tài chờ duyệt':'Xem đề tài'} <ArrowRight size={16} aria-hidden="true"/>
            </Link>
          </div>
          <div className="divide-y divide-slate-200 border-t border-slate-200 text-sm">
            <a href="#canh-bao" className="flex min-h-12 items-center justify-between gap-3 font-medium hover:underline">
              Cảnh báo đỏ <strong className="text-rose-800">{warnings.filter(x=>x.mucDoCanhBao==='BaoDongDo').length}</strong>
            </a>
            <Link to="/hoi-dong" className="flex min-h-12 items-center justify-between gap-3 hover:underline">Lịch hội đồng <ArrowUpRight size={16} aria-hidden="true"/></Link>
            <Link to="/analytics-dashboard" className="flex min-h-12 items-center justify-between gap-3 hover:underline">Báo cáo học vụ <ArrowUpRight size={16} aria-hidden="true"/></Link>
          </div>
        </div>
      </aside>
    </div>
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-2xl font-medium text-slate-900">Nghiên cứu và đào tạo</h2>

      </div>
      <div className="grid gap-5 xl:grid-cols-2">
      <PublicationTrendChart trends={trends} />
      <MajorDistributionChart distributions={majors} />
      <SupervisorWorkloadGauge workloads={workloads} />
      <SlaWarningChart warnings={filteredWarnings} />
      </div>
    </div>
    <section id="canh-bao" className="scroll-mt-28 space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="text-sm font-medium text-slate-800">Lọc cảnh báo theo chuyên ngành
          <select className="input-field mt-1 block" value={major} onChange={(event) => setMajor(event.target.value)}>
            <option value="">Tất cả chuyên ngành</option>
            {warningMajors.map((name) => <option key={name}>{name}</option>)}
          </select>
        </label>
        <button className="btn-secondary" disabled={!filteredWarnings.length || exporting} onClick={() => download(filteredWarnings)}>{exporting?'Đang lập báo cáo…':'Xuất Excel nội bộ'}</button>
      </div>
      {exportError && <p role="alert" className="text-sm text-rose-800">Chưa tải được danh sách. Hãy tải lại trang để cập nhật dữ liệu và thử lại.</p>}
      <AcademicRiskTable warnings={filteredWarnings} />
    </section>
  </div>;
}

export function DashboardPage() {
  const { user } = useAuth();
  if (!user) return null;
  return <AppShell title="Tổng quan học vụ" auxiliary={<span className="inline-flex items-center gap-2 text-[13px] font-medium text-slate-600">
    <CalendarDays size={16} aria-hidden="true"/>{new Date().toLocaleDateString('vi-VN',{dateStyle:'full',timeZone:'Asia/Ho_Chi_Minh'})}
  </span>}>
    {user.vaiTro === 'HocVien' && <LearnerDashboard key={user.maNd} user={user} />}
    {user.vaiTro === 'GiangVien' && <LecturerDashboard key={user.maNd} user={user} />}
    {user.vaiTro === 'Admin' && <AdminDashboard />}
  </AppShell>;
}
