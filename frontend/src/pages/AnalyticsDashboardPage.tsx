import { Eye, EyeOff, Trash2, ChartNoAxesColumn } from 'lucide-react';
import { displayAcademicDate } from '../lib/dates';
import { publicationForecast } from '../lib/publicationForecast';
import { MajorDistributionChart } from '../components/analytics/AnalyticsCharts';
import { Link } from 'react-router-dom';
import { AcademicOutcomes } from '../components/analytics/AcademicOutcomes';
import { useState, useEffect, useCallback } from 'react';
import { exportAcademicReport } from '../lib/academicReport';
import { AppShell } from '../components/layout/AppShell';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  analyticsApi,
  knowledgeBaseApi,
  OverviewStats,
  SlaWarningItem,
  PredictiveRiskItem,
  ProgressDefenseCorrelationData,
  PublicationProductivityStats,
  PublicationTrendItem,
  MajorDistributionItem,
  SupervisorWorkloadItem,
  KnowledgeBaseAdminStats,
  KnowledgeBaseChunkDto,
} from '../lib/api';
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend,
  PointElement, LineElement, Filler, ScatterController,
} from 'chart.js';
import { Bar, Line, Scatter } from 'react-chartjs-2';
import { SkeletonCard } from '../components/ui/Skeleton';

ChartJS.register(
  CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend,
  PointElement, LineElement, Filler, ScatterController,
);

const reportSections = ['Tổng quan', 'Cảnh báo tiến độ', 'Rủi ro học vụ', 'Tương quan điểm',
  'Năng suất công bố', 'Xu hướng công bố', 'Phân bổ chuyên ngành', 'Tải hướng dẫn'];

export function AnalyticsDashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [failedSections, setFailedSections] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<'analytics' | 'kb' | 'outcomes'>('analytics');

  const [overview, setOverview] = useState<OverviewStats | null>(null);
  const [slaWarnings, setSlaWarnings] = useState<SlaWarningItem[]>([]);
  const [riskItems, setRiskItems] = useState<PredictiveRiskItem[]>([]);
  const [correlation, setCorrelation] = useState<ProgressDefenseCorrelationData | null>(null);
  const [productivity, setProductivity] = useState<PublicationProductivityStats | null>(null);
  const [trends, setTrends] = useState<PublicationTrendItem[]>([]);
  const [majors, setMajors] = useState<MajorDistributionItem[]>([]);
  const [workloads, setWorkloads] = useState<SupervisorWorkloadItem[]>([]);
  const [kbStats, setKbStats] = useState<KnowledgeBaseAdminStats | null>(null);
  const [kbLoading, setKbLoading] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    const results = await Promise.allSettled([
      analyticsApi.getOverview(),
      analyticsApi.getSlaWarnings(),
      analyticsApi.getPredictiveRisk(),
      analyticsApi.getProgressDefenseCorrelation(),
      analyticsApi.getPublicationProductivity(),
      analyticsApi.getPublicationTrends(),
      analyticsApi.getMajorsDistribution(),
      analyticsApi.getSupervisorWorkload(),
    ]);
    setOverview(results[0].status === 'fulfilled' ? results[0].value.data : null);
    setSlaWarnings(results[1].status === 'fulfilled' ? results[1].value.data : []);
    setRiskItems(results[2].status === 'fulfilled' ? results[2].value.data : []);
    setCorrelation(results[3].status === 'fulfilled' ? results[3].value.data : null);
    setProductivity(results[4].status === 'fulfilled' ? results[4].value.data : null);
    setTrends(results[5].status === 'fulfilled' ? results[5].value.data : []);
    setMajors(results[6].status === 'fulfilled' ? results[6].value.data : []);
    setWorkloads(results[7].status === 'fulfilled' ? results[7].value.data : []);
    setFailedSections(reportSections.filter((_, index) => results[index].status === 'rejected'));
    setLoading(false);
  }, []);

  const fetchKb = useCallback(async () => {
    if (user?.vaiTro !== 'Admin') return;
    setKbLoading(true);
    try {
      const res = await knowledgeBaseApi.getAdmin();
      setKbStats(res.data);
    } catch {
      showToast('Không thể tải kho quy chế', 'error');
    } finally {
      setKbLoading(false);
    }
  }, [user, showToast]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    if (activeTab === 'kb') fetchKb();
  }, [activeTab, fetchKb]);

  if (user?.vaiTro !== 'Admin') {
    return (
      <AppShell title="Phân Tích Học Vụ" subtitle="Chỉ dành cho Quản trị viên">
        <div className="flex h-64 flex-col items-center justify-center gap-3 text-slate-700">
          <p className="folio-index">ACCESS RESTRICTED</p>
          <p className="font-semibold text-slate-900">Bạn không có quyền truy cập trang này.</p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Phân tích và kho quy chế"
      subtitle="Theo dõi kết quả đào tạo, cảnh báo tiến độ và hỗ trợ học viên."
    >

      <div role="group" aria-label="Nội dung phân tích" className="mb-5 grid grid-cols-3 border-b border-slate-300 sm:mb-7 sm:flex sm:gap-x-5">
        {[
          { key: 'analytics', label: 'Phân tích học vụ' },
          { key: 'outcomes', label: 'Kết quả và hỗ trợ' },
          { key: 'kb', label: 'Kho văn bản quy chế' },
        ].map((tab) => (
          <button
            key={tab.key}
            id={`analytics-tab-${tab.key}`}
            onClick={() => setActiveTab(tab.key as 'analytics' | 'kb' | 'outcomes')}
            aria-pressed={activeTab===tab.key}
            className={`min-h-11 text-balance px-1 py-2 text-xs font-semibold transition-colors border-b-2 -mb-px sm:py-3 sm:text-sm ${
              activeTab === tab.key
                ? 'border-[#9B743E] text-slate-900'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'analytics' && (
        <AnalyticsTab
          loading={loading}
          failedSections={failedSections}
          onRetry={fetchAll}
          overview={overview}
          slaWarnings={slaWarnings}
          riskItems={riskItems}
          correlation={correlation}
          productivity={productivity}
          trends={trends}
          majors={majors}
          workloads={workloads}
        />
      )}

      {activeTab === 'outcomes' && <AcademicOutcomes />}
      {activeTab === 'kb' && (
        <KnowledgeBaseTab
          kbStats={kbStats}
          kbLoading={kbLoading}
          onRefresh={fetchKb}
          showToast={showToast}
        />
      )}
    </AppShell>
  );
}

function ReportDownload({disabled,cutoff}:{disabled:boolean;cutoff?:string}) {
  const [detail,setDetail]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [reportId,setReportId]=useState('');
  async function download() {
    if (busy || disabled) return;
    setBusy(true);
    setError('');
    setReportId('');
    try {
      const id=await exportAcademicReport(detail?'detail':'summary');
      setReportId(id);
      setDetail(false);
    } catch {
      setError('Chưa xuất được báo cáo. Kiểm tra kết nối và quyền truy cập rồi thử lại.');
    } finally { setBusy(false); }
  }
  return <div className="mb-4 space-y-2">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="space-y-1">
        <p className="text-sm font-medium text-slate-700">{cutoff ? 'Số liệu đến ngày '+displayAcademicDate(cutoff) : 'Chưa có ngày chốt số liệu'}</p>
        <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm text-slate-800">
          <input type="checkbox" checked={detail} disabled={disabled || busy}
            className="h-4 w-4 accent-[#245442]" onChange={e=>{setDetail(e.target.checked);setReportId('');}} />
          Kèm danh sách có tên và mã học viên
        </label>
      </div>
      <button type="button" id="btn-export-excel" disabled={disabled || busy} onClick={download} className="btn-primary">
        {busy?'Đang lập báo cáo…':detail?'Xuất Excel nội bộ':'Xuất Excel tổng hợp'}
      </button>
    </div>
    {detail && <p role="status" className="text-sm font-medium text-amber-900">Tệp có thông tin cá nhân và cảnh báo từng hồ sơ. Chỉ chia sẻ với cán bộ phụ trách.</p>}
    {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
    {reportId && <p role="status" className="break-all text-sm text-slate-700">Đã lập báo cáo · {reportId}</p>}
  </div>;
}

function AnalyticsTab({
  loading, failedSections, onRetry, overview, slaWarnings, riskItems, correlation, productivity, trends, majors, workloads,
}: {
  loading: boolean;
  failedSections: string[];
  onRetry: () => void;
  overview: OverviewStats | null;
  slaWarnings: SlaWarningItem[];
  riskItems: PredictiveRiskItem[];
  correlation: ProgressDefenseCorrelationData | null;
  productivity: PublicationProductivityStats | null;
  trends: PublicationTrendItem[];
  majors: MajorDistributionItem[];
  workloads: SupervisorWorkloadItem[];
}) {
  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0,1,2,3].map((i) => <SkeletonCard key={i} />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[0,1,2,3].map((i) => <SkeletonCard key={i} />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in">
      {failedSections.length > 0 && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <p>Chưa tải được {failedSections.join(', ')}. Cần đủ dữ liệu để xuất báo cáo.</p>
          <button type="button" className="btn-secondary" onClick={onRetry}>Tải lại báo cáo</button>
        </div>
      )}
      <section aria-label="Số liệu đào tạo">
        <ReportDownload disabled={failedSections.length > 0 || !overview} cutoff={overview?.ngayChotCongBo} />
        {overview && <dl className="ledger">
          <div><dt>Học viên</dt><dd>{overview.tongHocVien}</dd><small>{overview.tongNcsTienSi} tiến sĩ · {overview.tongThacSi} thạc sĩ</small></div>
          <div><dt>Đề tài đang thực hiện</dt><dd>{overview.deTaiDangLam}</dd><small>{overview.deTaiChoDuyet} chờ duyệt · {overview.deTaiDuDKBaoVe} đủ điều kiện bảo vệ</small></div>
          <div><dt>Bài báo ISI / Scopus</dt><dd>{overview.tongBaiBaoIsiScopus}</dd><small>{overview.tongBaiBaoHdgsnn} bài HĐGSNN</small></div>
          <div><dt>Đã bảo vệ</dt><dd>{overview.tongDeTai?overview.tyLeDaBaoVe.toLocaleString('vi-VN')+'%':'—'}</dd><small>{overview.deTaiDaBaoVe} / {overview.tongDeTai} đề tài</small></div>
        </dl>}
        {overview && <p className="mt-3 text-xs leading-5 text-slate-700">
          Công bố tự khai tính đến {displayAcademicDate(overview.ngayChotCongBo)}.
          Chưa tính {overview.soBaiThieuNgay} bài thiếu ngày và {overview.soBaiSauNgayChot} bài sau ngày chốt.
        </p>}
      </section>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {!failedSections.includes(reportSections[5]) && <PublicationTrendChart trends={trends} />}
        {!failedSections.includes(reportSections[6]) && <MajorDistributionChart distributions={majors} />}
      </div>

      {!failedSections.includes(reportSections[5]) && <YoYGrowthPanel trends={trends} />}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {!failedSections.includes(reportSections[7]) && <WorkloadBarChart workloads={workloads} />}
        {!failedSections.includes(reportSections[3]) && <CorrelationScatterChart correlation={correlation} />}
      </div>
      {!failedSections.includes(reportSections[2]) && <PredictiveRiskTable riskItems={riskItems} />}
      {!failedSections.includes(reportSections[1]) && <SlaWarningTable warnings={slaWarnings} />}
      {productivity && <ProductivityPanel productivity={productivity} />}
    </div>
  );
}

function PublicationTrendChart({ trends }: { trends: PublicationTrendItem[] }) {
  if (!trends.length) return <EmptyChart title="Xu hướng công bố" />;

  const currentYear = Number(new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date()));
  const { estimates, used, excluded } = publicationForecast(trends, currentYear);
  const canForecast = estimates.length > 0;
  const isiData = trends.map(t => t.isiScopus);
  const hdgsnnData = trends.map(t => t.hdgsnn);
  const futureYears = estimates.map(e => e.year);
  const isiForecasted = estimates.map(e => e.isi.value);
  const hdgsnnForecasted = estimates.map(e => e.hd.value);

  const allLabels = [...trends.map((t) => Number(t.nam) === currentYear ? `${t.nam} (đến nay)` : t.nam), ...futureYears.map((y) => `${y} (ước tính)`)];

  const isiActual = [...isiData, ...futureYears.map(() => null)];
  const hdgsnnActual = [...hdgsnnData, ...futureYears.map(() => null)];

  const isiForecast = [...trends.map(() => null), ...isiForecasted];
  const hdgsnnForecast = [...trends.map(() => null), ...hdgsnnForecasted];

  const data = {
    labels: allLabels,
    datasets: [
      { label: 'ISI / Scopus (thực tế)', data: isiActual, borderColor: '#365D43', backgroundColor: 'rgba(54,93,67,0.1)', tension: 0.25, fill: true, pointRadius: 4, spanGaps: false },
      { label: 'HĐGSNN (thực tế)', data: hdgsnnActual, borderColor: '#9B743E', backgroundColor: 'rgba(155,116,62,0.08)', tension: 0.25, fill: true, pointRadius: 4, spanGaps: false },
      ...(canForecast ? [
        { label: 'ISI / Scopus (ước tính)', data: isiForecast, borderColor: '#365D43', borderDash: [6, 4], pointRadius: 4 },
        { label: 'HĐGSNN (ước tính)', data: hdgsnnForecast, borderColor: '#9B743E', borderDash: [6, 4], pointRadius: 4 },
      ] : []),
    ],
  };

  return (
    <div className="card p-5">
      <div className="mb-1 flex items-center justify-between">
        <h3 className="font-display text-xl font-medium text-slate-900">Xu hướng công bố theo năm</h3>
      </div>
      <p className="mb-4 text-sm text-slate-600">{canForecast
        ? `Ước tính tuyến tính từ ${used} năm liên tiếp đã kết thúc. Năm hiện tại chỉ hiển thị số đã ghi nhận.`
        : 'Cần có số liệu liên tục trong ba năm trọn vẹn gần nhất để ước tính.'}
        {excluded>0 && ` Loại ${excluded} năm do chuỗi bị đứt quãng. Năm thiếu bản ghi chưa được coi là năm có 0 bài.`}
      </p>
      <Line aria-label="Số công bố khoa học theo năm, có bảng số liệu bên dưới" role="img" data={data} options={{
        responsive: true,
        plugins: { legend: { position: 'bottom' as const, labels: { font: { size: 11 } } } },
        scales: { y: { beginAtZero: true, ticks:{precision:0} } },
      }} />
      <details className="mt-4 border-t border-slate-200 text-sm">
        <summary className="min-h-11 cursor-pointer py-3 font-medium text-brand-700">Bảng số liệu công bố theo năm</summary>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Số liệu công bố">
          <table className="w-full text-right text-xs tabular-nums">
            <caption className="sr-only">Số bài đã ghi nhận và ước tính theo từng năm</caption>
            <thead className="bg-paper"><tr><th scope="col" className="p-2 text-left">Năm</th><th scope="col" className="p-2">ISI / Scopus</th><th className="p-2" scope="col">HĐGSNN</th></tr></thead>
            <tbody className="divide-y divide-slate-200">{allLabels.map((label,index)=>
              <tr key={label}>
                <th scope="row" className="px-2 py-3 text-left font-medium">{label}</th>
                <td className="p-2">{(isiActual[index] ?? isiForecast[index])?.toLocaleString('vi-VN') ?? '—'}</td>
                <td className="p-2">{(hdgsnnActual[index] ?? hdgsnnForecast[index])?.toLocaleString('vi-VN') ?? '—'}</td>
              </tr>)}</tbody>
          </table>
        </div>
      </details>
      {canForecast && <details className="mt-3 border-t border-slate-200 pt-3 text-sm">
        <summary className="cursor-pointer font-semibold text-emerald-900">Ước tính và sai số trên các năm đã biết</summary>
        <p className="my-3 text-slate-600">Mỗi lần thử chỉ dùng các năm trước mốc dự báo. So sánh sai số tuyệt đối trung bình (MAE, đơn vị bài) với cách giữ nguyên số bài năm cuối. Sai số càng nhỏ càng tốt.</p>
        {estimates.map(e => <div key={e.year} className="my-3 rounded-lg bg-paper p-3">
          <strong>{e.year} · cách năm dữ liệu cuối {e.horizon} năm</strong>
          {[{name:'ISI / Scopus',...e.isi},{name:'HĐGSNN',...e.hd}].map(s=><p key={s.name} className="mt-1">
            {s.name} · {s.value.toLocaleString('vi-VN')} bài
            {s.mae!==null && s.previousMae!==null && ` · MAE ${s.mae.toLocaleString('vi-VN',{maximumFractionDigits:2})} so với ${s.previousMae.toLocaleString('vi-VN',{maximumFractionDigits:2})} bài`}
          </p>)}
          <p className="mt-2 text-xs text-slate-600">{e.isi.n ? `Đã đối chiếu ${e.isi.n} mốc lịch sử cho mỗi nhóm.` : `Cần ít nhất ${e.horizon+3} năm liên tiếp để đo sai số.`}</p>
        </div>)}
      </details>}
    </div>
  );
}

function YoYGrowthPanel({ trends }: { trends: PublicationTrendItem[] }) {
  const currentYear = Number(new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date()));
  const completed = trends.filter((item) => Number(item.nam) < currentYear);
  const [prev, latest] = completed.slice(-2);
  if (!latest || !prev || Number(latest.nam) !== Number(prev.nam) + 1) return null;

  const calcGrowth = (curr: number, old: number) => {
    if (old === 0) return null;
    return Math.round(((curr - old) / old) * 1000) / 10;
  };

  const metrics = [
    { label: 'ISI / Scopus', curr: latest.isiScopus, prev: prev.isiScopus, icon: '01' },
    { label: 'HĐGSNN', curr: latest.hdgsnn, prev: prev.hdgsnn, icon: '02' },
    { label: 'Trong nước', curr: latest.trongNuoc, prev: prev.trongNuoc, icon: '03' },
    { label: 'Tổng cộng', curr: latest.tongCong, prev: prev.tongCong, icon: 'Σ' },
  ];

  return (
    <section className="card p-5">
      <div className="flex items-center gap-2 mb-4">
        <span className="folio-index">Δ</span>
        <div>
          <h3 className="font-display text-xl font-medium text-slate-900">Tăng trưởng liên năm — {prev.nam} → {latest.nam}</h3>
          <p className="text-xs text-slate-500">So sánh số lượng bài báo khoa học công bố giữa hai năm gần nhất</p>
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((m) => {
          const growth = calcGrowth(m.curr, m.prev);
          const isPositive = growth != null && growth > 0;
          const isZero = growth === 0;
          return (
            <div key={m.label} className="border-t border-slate-300 bg-paper-raised p-4 text-center">
              <p className="folio-index mb-2">{m.icon}</p>
              <p className="text-xs font-semibold text-slate-600 mb-2">{m.label}</p>
              <p className="font-display text-3xl font-medium text-slate-900">{m.curr}</p>
              <div className={`mt-2 inline-flex items-center gap-1 text-xs font-semibold ${
                growth == null || isZero ? 'text-slate-700'
                : isPositive ? 'text-emerald-900' : 'text-rose-900'
              }`}>
                <span aria-hidden="true">{growth == null || isZero ? '—' : isPositive ? '↑' : '↓'}</span>
                <span>{growth == null ? 'Năm gốc có 0 bài' : isZero ? 'Không đổi' : `${Math.abs(growth)}%`}</span>
              </div>
              <p className="text-xs text-slate-400 mt-1">vs {m.prev} năm {prev.nam}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function WorkloadBarChart({ workloads }: { workloads: SupervisorWorkloadItem[] }) {
  if (!workloads.length) return <EmptyChart title="Tải Hướng Dẫn Giảng Viên" />;
  const data = {
    labels: workloads.map((w) => w.hocHamVi),
    datasets: [
      { label: 'TB đang hướng dẫn', data: workloads.map((w) => w.trungBinhDangHuongDan), backgroundColor: workloads.map((w) => w.trangThai === 'QuaTai' ? '#dc2626' : w.trangThai === 'CanhBao' ? '#d97706' : '#059669'), borderRadius: 8 },
      { label: 'Định mức tối đa', data: workloads.map((w) => w.dinhMucToiDa), backgroundColor: 'rgba(100,116,139,0.2)', borderColor: '#64748b', borderWidth: 1, borderRadius: 8 },
    ],
  };
  return (
    <div className="card p-5">
      <p className="folio-index">TẢI HƯỚNG DẪN</p>
      <h3 className="mt-1 font-display text-xl font-medium text-slate-900 mb-1">Tải hướng dẫn theo bậc học</h3>
      <p className="text-sm text-slate-600 mb-4">Mỗi ca đồng hướng dẫn tính 0,5 suất cho từng người.</p>
      <Bar data={data} options={{ responsive: true, plugins: { legend: { position: 'bottom' as const } }, scales: { y: { beginAtZero: true } } }} />
      <ul className="mt-3 divide-y divide-slate-200 text-sm text-slate-800">
        {workloads.map(w => <li key={w.hocHamVi} className="flex flex-wrap justify-between gap-2 py-2">
          <span>{w.hocHamVi} · {w.soLuongGv} GV</span>
          <span className={w.soVuotTran ? 'font-semibold text-rose-800' : 'tabular-nums'}>{w.soDatTran} đủ suất · {w.soVuotTran} vượt · cao nhất {w.caoNhat}/{w.dinhMucToiDa}</span>
        </li>)}
      </ul>
    </div>
  );
}

function CorrelationScatterChart({ correlation }: { correlation: ProgressDefenseCorrelationData | null }) {
  if (!correlation) return <EmptyChart title="Phân Tích Tương Quan Tiến Độ — Bảo Vệ" />;

  if (correlation.chuDuMau) {
    return <section className="card space-y-2">
      <h3 className="text-sm font-semibold text-slate-900">Tương quan điểm tiến độ và điểm bảo vệ</h3>
      <p className="text-sm text-slate-600">Hiện có {correlation.soMauHienCo ?? 0} mẫu. Cần tối thiểu {correlation.soMauCanThiet} đề tài có đủ hai loại điểm.</p>
    </section>;
  }

  const scatterData = {
    datasets: [{
      label: 'Đề tài đã bảo vệ',
      data: correlation.duLieuDiem.map((d) => ({ x: d.diemTbTienDo, y: d.diemBaoVeHoiDong })),
      backgroundColor: 'rgba(54,93,67,0.78)',
      pointRadius: 7,
    }],
  };

  return (
    <div className="card p-5">
      <p className="folio-index">PHÂN TÍCH THỐNG KÊ</p>
      <h3 className="mt-1 font-display text-xl font-medium text-slate-900 mb-3">Tiến độ và kết quả bảo vệ</h3>
      <div className="flex gap-3 mb-3 flex-wrap">
        {correlation.heSoTuongQuan != null && <span className="text-xs rounded-md border border-slate-300 bg-paper-deep px-2.5 py-1 font-semibold text-slate-900">r = {correlation.heSoTuongQuan.toFixed(3)}</span>}
        {correlation.phuongTrinhHoiQuy && <span className="text-xs rounded-md border border-slate-300 bg-paper-deep text-slate-900 px-2.5 py-1 font-mono">{correlation.phuongTrinhHoiQuy}</span>}
        <span className="text-xs text-slate-500 self-center">{correlation.tongSoDeTaiMau} mẫu thực tế</span>
      </div>
      <Scatter data={scatterData} options={{
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          x: { title: { display: true, text: 'Điểm TB Tiến Độ' }, min: 0, max: 10 },
          y: { title: { display: true, text: 'Điểm Bảo Vệ HĐ' }, min: 0, max: 10 },
        },
      }} />
      <p className="text-xs text-slate-500 mt-2 italic">{correlation.doTinCay} Chỉ mô tả mẫu đã quan sát. Mẫu nhỏ và khác biệt giữa bậc học có thể làm hệ số thay đổi mạnh.</p>
      <p className="mt-2 text-xs text-slate-700">{correlation.theoBac.map(g => (g.bac === 'TienSi' ? 'Tiến sĩ' : 'Thạc sĩ') + ' (n=' + g.soMau + ') ' + (g.r == null ? 'chưa xác định' : 'r = ' + g.r)).join(' · ')}. Loại {correlation.soMauLoai} đề tài thiếu điểm.</p>
    </div>
  );
}

function PredictiveRiskTable({ riskItems }: { riskItems: PredictiveRiskItem[] }) {
  const [cohort, setCohort] = useState('');
  if (!riskItems.length) return null;
  const cohorts = Array.from(new Set(riskItems.map(r => r.khoaHoc).filter(Boolean))).sort();
  const [owner,setOwner] = useState('');
  const rows = riskItems.filter(r => (!cohort || r.khoaHoc === cohort) &&
    (!owner || (owner === 'review' ? r.soKyChoDuyet > 0 : r.soKyChuaNop + r.soKyCanSua > 0)));
  const colorMap: Record<PredictiveRiskItem['mucDoRuiRo'], { bar: string; badge: string }> = {
    AnToan: { bar: 'bg-emerald-600', badge: 'bg-emerald-100 text-emerald-800' },
    NguyCoTrungBinh: { bar: 'bg-amber-600', badge: 'bg-amber-100 text-amber-800' },
    NguyCoCao: { bar: 'bg-rose-600', badge: 'bg-rose-100 text-rose-800' },
  };
  const labelMap: Record<string, string> = { AnToan: 'An toàn', NguyCoTrungBinh: 'Nguy cơ trung bình', NguyCoCao: 'Nguy cơ cao' };
  return (
    <section className="card overflow-hidden">
      <div className="border-b border-slate-300 p-5">
        <p className="folio-index">CÔNG CỤ HỖ TRỢ</p>
        <h3 className="mt-1 font-display text-xl font-medium text-slate-900">Điểm cảnh báo học vụ (0–100)</h3>
        <p className="text-xs text-slate-600 mt-0.5">Quy tắc HV2 gồm thời gian tối đa 40 điểm, công bố 35 và tiến độ 25. Khi chưa duyệt minh chứng, công bố tính 5, 15, 25 hoặc 35 điểm theo từng phần tư thời hạn đào tạo. Bài tự kê khai chưa làm giảm điểm. Ưu tiên cao từ 65 điểm, khi đã dùng 75% thời hạn hoặc còn tối đa 90 ngày. Điểm dùng để xếp thứ tự hỗ trợ, không biểu thị xác suất quá hạn. Kỳ chờ duyệt vẫn tính vào tiến độ chưa đạt. Trách nhiệm xử lý thuộc người hướng dẫn. Chỉ theo dõi trước khi trình luận án.</p>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-800">
          <label>Khóa học <select className="rounded-lg border border-slate-300 bg-white px-3 py-2" value={cohort} onChange={e => setCohort(e.target.value)}>
            <option value="">Tất cả</option>{cohorts.map(c => <option key={c}>{c}</option>)}
          </select></label>
          <label>Việc đến hạn <select className="rounded-lg border border-slate-300 bg-white px-3 py-2" value={owner} onChange={e=>setOwner(e.target.value)}>
            <option value="">Tất cả</option>
            <option value="submit">Nghiên cứu sinh nộp hoặc sửa</option>
            <option value="review">Người hướng dẫn duyệt</option>
          </select></label>
          <p aria-live="polite">{rows.length} hồ sơ · {rows.filter(r => r.mucDoRuiRo === 'NguyCoCao').length} nguy cơ cao · {rows.reduce((n,r) => n + r.soKyChoDuyet,0)} kỳ chờ duyệt</p>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="data-table text-xs">
          <thead className="text-slate-700">
            <tr>{['Nghiên cứu sinh', 'Tháng học thực tế', 'Bài ISI / Scopus', 'Điểm tiến độ', 'Điểm cảnh báo', 'Mức độ', 'Khuyến nghị'].map(h => (
              <th key={h} className="px-4 py-3 text-left font-semibold">{h}</th>
            ))}</tr>
          </thead>
          <tbody>
            {rows.map((item) => {
              const color = colorMap[item.mucDoRuiRo];
              return (
                <tr key={item.maDt}>
                  <td className="px-4 py-3 font-semibold text-slate-800"><Link to={'/de-tai/'+item.maDt+'#ho-tro'} className="text-emerald-900 underline underline-offset-4">{item.hoTen}</Link><br /><span className="text-slate-400 font-mono">{item.mshv}</span></td>
                  <td className="px-4 py-3">
                    <div className="w-16 h-2 rounded-full bg-slate-200 overflow-hidden mb-0.5">
                      <div className={`h-full ${color.bar} rounded-full`} style={{ width: `${Math.min(100, (item.soThangThucTe / item.thangToiDa) * 100)}%` }} />
                    </div>
                    <span className="font-mono">{item.soThangThucTe} tháng</span>
                    <span className="block text-xs text-slate-700">Hạn {item.hanTheoDoi}{item.tamTinh && ' (tạm tính)'}</span>
                    {item.thieuLichSuBaoLuu && <small className="block text-amber-800">Cần đối chiếu lịch sử bảo lưu</small>}
                  </td>
                  <td className="px-4 py-3 font-semibold">{item.soBaiBaoIsiScopus}<span className="block font-normal">{item.congBoDaDuyet ? 'Đã duyệt minh chứng' : 'Chưa xác nhận'}</span></td>
                  <td className="px-4 py-3">{item.diemTbTienDo ?? 'Chưa có điểm'}<span className="block">{item.soKyDat}/{item.soKyDenHan} kỳ đạt</span>
                    <span className="block text-xs">{item.soKyChuaNop} chưa nộp · {item.soKyCanSua} cần sửa · {item.soKyChoDuyet} chờ duyệt</span></td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-12 h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div className={`h-full ${color.bar} rounded-full`} style={{ width: `${item.diemRuiRo}%` }} />
                      </div>
                      <span className="font-semibold tabular-nums text-slate-800">{item.diemRuiRo}</span>
                    </div>
                    <details className="mt-1 min-w-28">
                      <summary className="cursor-pointer text-emerald-800">Cách tính</summary>
                      <p className="mt-1 tabular-nums">Thời gian {item.diemThanhPhan.thoiGian}/40<br />Công bố {item.diemThanhPhan.congBo}/35<br />Tiến độ {item.diemThanhPhan.tienDo}/25</p>
                      <p className="mt-1">{item.chiTietTienDo}</p><p>{item.lyDoUuTien}.</p>
                    </details>
                  </td>
                  <td className="px-4 py-3">
              <span className={`inline-flex items-center rounded-md border border-slate-300 bg-paper-deep px-2 py-1 text-xs font-semibold ${color.badge}`}>
                      {labelMap[item.mucDoRuiRo]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600 max-w-[200px]">{item.khuyenNghiHocVu}
                    {item.mucDoRuiRo!=='AnToan' && <Link className="mt-2 block font-semibold text-emerald-900 underline underline-offset-4" to={'/de-tai/'+item.maDt+'#ho-tro'}>Kế hoạch hỗ trợ</Link>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function SlaWarningTable({ warnings }: { warnings: SlaWarningItem[] }) {
  if (!warnings.length) return null;
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-300 p-5">
        <div>
          <p className="folio-index">THỜI HẠN ĐÀO TẠO</p>
          <h3 className="mt-1 font-display text-xl font-medium text-slate-900">Cảnh báo thời hạn theo hồ sơ</h3>
          <p className="text-xs text-slate-600 mt-0.5">Số tháng học đã trừ thời gian nghỉ thực tế. Hạn theo dõi lấy ngày sớm hơn giữa hạn nộp nội bộ và hạn tối đa.</p>
        </div>
        <span className="rounded-md border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-800">{warnings.length} NCS</span>
      </div>
      <div className="overflow-x-auto">
        <table className="data-table text-xs">
          <thead className="text-slate-700">
            <tr>{['NCS', 'Đề tài', 'Tháng ĐT', 'Bài báo ISI', 'Báo cáo gần nhất', 'Mức cảnh báo'].map(h => (
              <th key={h} className="px-4 py-3 text-left font-semibold">{h}</th>
            ))}</tr>
          </thead>
          <tbody>
            {warnings.map((w) => {
              const cw = w.mucDoCanhBao === 'BaoDongDo'
                ? { bg: 'bg-red-50', badge: 'border-red-300 bg-red-50 text-red-900', label: 'Báo động đỏ' }
                : w.mucDoCanhBao === 'CanDayNhanh'
                ? { bg: 'bg-amber-50', badge: 'border-amber-300 bg-amber-50 text-amber-950', label: 'Cần đẩy nhanh' }
                : { bg: '', badge: 'border-emerald-300 bg-emerald-50 text-emerald-950', label: 'An toàn' };
              return (
                <tr key={w.id} className={cw.bg}>
                  <td className="px-4 py-3 font-semibold text-slate-800">{w.hoTen}<br /><span className="font-mono text-slate-400">{w.mshv}</span></td>
                  <td className="max-w-[160px] truncate px-4 py-3 text-slate-700" title={w.tenDt}>{w.tenDt}</td>
                  <td className="px-4 py-3 font-semibold">{w.soThangDaDaoTao} tháng<span className="block font-normal text-slate-700">Hạn {w.hanTheoDoi} · tối đa {w.hanToiDa}{w.tamTinh ? ' (tạm tính)' : ''}</span>
                    {w.thieuLichSuBaoLuu && <small className="block text-amber-800">Cần đối chiếu lịch sử bảo lưu</small>}
                  </td>
                  <td className="px-4 py-3 font-semibold">{w.soBaiBaoIsiScopus}</td>
                  <td className="px-4 py-3">Lần {w.lanBaoCaoGanNhat}</td>
                  <td className="px-4 py-3"><span className={`inline-flex items-center rounded-md border px-2 py-1 text-xs font-semibold ${cw.badge}`}>{cw.label}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ProductivityPanel({ productivity }: { productivity: PublicationProductivityStats }) {
  return (
    <section className="card p-5">
      <h3 className="font-semibold text-slate-900 text-sm mb-4">Công bố do nghiên cứu sinh khai báo</h3>
      <p className="mb-4 text-sm leading-6 text-slate-700">
        {productivity.soBaiCoNgay} bài có ngày công bố hợp lệ trên {productivity.soNghienCuuSinh} nghiên cứu sinh.
        Có {productivity.soBaiCoNgay-productivity.soBaiCoVaiTro} bài chưa xác định vai trò tác giả.
      </p>
      <div className="grid gap-4 mb-6 sm:grid-cols-3">
        <div className="text-center p-4 rounded-xl bg-blue-50 border border-blue-100">
          <p className="text-3xl font-semibold text-blue-700">{productivity.soNghienCuuSinh ? productivity.nangSuatBinhQuanMoiNcs.toLocaleString('vi-VN') : '—'}</p>
          <p className="text-xs text-slate-600 mt-1">Số bài trung bình mỗi NCS</p>
        </div>
        <div className="text-center p-4 rounded-xl bg-emerald-50 border border-emerald-100">
          <p className="text-3xl font-semibold text-emerald-700">{productivity.soBaiCoNgay ? productivity.tyLeIsiScopus.toLocaleString('vi-VN')+'%' : '—'}</p>
          <p className="text-xs text-slate-600 mt-1">Tỷ lệ ISI/Scopus</p>
        </div>
        <div className="text-center p-4 rounded-xl bg-amber-50 border border-amber-100">
          <p className="text-3xl font-semibold text-amber-700">{productivity.tyLeTacGiaChinh == null ? '—' : productivity.tyLeTacGiaChinh.toLocaleString('vi-VN')+'%'}</p>
          <p className="text-xs text-slate-600 mt-1">Tác giả chính, thứ nhất hoặc liên hệ</p>
          <p className="text-xs text-slate-700">{productivity.soBaiCoVaiTro
            ? productivity.soBaiTacGiaChinh+' / '+productivity.soBaiCoVaiTro+' bài có vai trò' : 'Chưa có vai trò tác giả'}</p>
        </div>
      </div>
      {productivity.phanBoTheoChuyenNganh.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">Phân bổ theo Chuyên ngành</p>
          <div className="space-y-2">
            {productivity.phanBoTheoChuyenNganh.slice(0, 5).map((cn) => (
              <div key={cn.chuyenNganh} className="grid grid-cols-[minmax(0,5fr)_minmax(0,3fr)_auto] items-center gap-3">
                <span className="text-xs text-slate-700 break-words">{cn.chuyenNganh}</span>
                <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-blue-500 rounded-full" style={{ width: `${100 * cn.soBaiBao / Math.max(1,productivity.phanBoTheoChuyenNganh[0].soBaiBao)}%` }} />
                </div>
                <span className="text-xs font-semibold text-slate-700 w-10 text-right">{cn.soBaiBao}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function EmptyChart({ title }: { title: string }) {
  return (
    <div className="card p-5 flex flex-col items-center justify-center gap-3 h-64 text-slate-600">
      <ChartNoAxesColumn aria-hidden="true" size={28} />
      <p className="font-semibold text-sm">{title}</p>
      <p className="text-xs">Chưa có dữ liệu từ hệ thống</p>
    </div>
  );
}

function KnowledgeBaseTab({
  kbStats, kbLoading, onRefresh, showToast,
}: {
  kbStats: KnowledgeBaseAdminStats | null;
  kbLoading: boolean;
  onRefresh: () => void;
  showToast: (msg: string, type: 'success' | 'error' | 'info') => void;
}) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [form, setForm] = useState<KnowledgeBaseChunkDto>({
    soHieu: '', tenVanBan: '', coQuan: 'Bộ Giáo dục và Đào tạo',
    dieuKhoan: '', tieuDe: '', noiDung: '', tuKhoa: [], ngayBanHanh: '', danhMuc: 'Tiến sĩ (TT 18)',
  });
  const [tuKhoaInput, setTuKhoaInput] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.soHieu || !form.tenVanBan || !form.dieuKhoan || !form.tieuDe || !form.noiDung) {
      showToast('Vui lòng điền đầy đủ các trường bắt buộc (*).', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const tuKhoa = tuKhoaInput.split(',').map((k) => k.trim()).filter(Boolean);
      const res = await knowledgeBaseApi.addChunk({ ...form, tuKhoa });
      if (res.data.success) {
        showToast(res.data.message, 'success');
        setShowAddForm(false);
        setForm({ soHieu: '', tenVanBan: '', coQuan: 'Bộ Giáo dục và Đào tạo', dieuKhoan: '', tieuDe: '', noiDung: '', tuKhoa: [], ngayBanHanh: '', danhMuc: 'Tiến sĩ (TT 18)' });
        setTuKhoaInput('');
        onRefresh();
      } else {
        showToast(res.data.message, 'error');
      }
    } catch {
      showToast('Lỗi khi thêm chunk. Vui lòng thử lại.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (id: string, tieuDe: string) => {
    try {
      const res = await knowledgeBaseApi.toggleChunk(id);
      showToast(res.data.message, 'success');
      onRefresh();
    } catch {
      showToast(`Không thể đổi trạng thái điều khoản "${tieuDe}"`, 'error');
    }
  };

  const handleDelete = async (id: string, tieuDe: string) => {
    if (!window.confirm(`Xóa điều khoản "${tieuDe}" khỏi kho quy chế?`)) return;
    try {
      const res = await knowledgeBaseApi.deleteChunk(id);
      if (res.data.success) { showToast(res.data.message, 'success'); onRefresh(); }
      else showToast(res.data.message, 'error');
    } catch {
      showToast('Lỗi khi xóa chunk.', 'error');
    }
  };

  const filtered = kbStats?.chunks.filter((c) =>
    !searchQuery || c.tieuDe.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.soHieu.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.dieuKhoan.toLowerCase().includes(searchQuery.toLowerCase()),
  ) ?? [];

  if (kbLoading) return (
    <div className="space-y-4">{[0,1,2].map((i) => <SkeletonCard key={i} />)}</div>
  );

  return (
    <div className="space-y-6 animate-fade-in">
      {kbStats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatMini label="Số điều khoản" value={kbStats.tongChunk} color="blue" icon="01" />
          <StatMini label="Văn bản pháp lý" value={kbStats.tongVanBan} color="indigo" icon="02" />
          <StatMini label="Từ khóa tra cứu" value={kbStats.tongTuKhoa} color="emerald" icon="03" />
          <div className="card p-4">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Phân bổ văn bản</p>
            <div className="space-y-1">
              {kbStats.phanBoVanBan.map((pb) => (
                <div key={pb.soHieu} className="flex justify-between text-xs">
                  <span className="text-slate-600 truncate max-w-[120px]">{pb.soHieu}</span>
                  <span className="font-semibold text-blue-600">{pb.soChunk}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center gap-3 flex-wrap">
        <button id="kb-add-chunk-btn" onClick={() => setShowAddForm(!showAddForm)} className="btn-primary text-xs px-4 py-2">
          {showAddForm ? 'Đóng biểu mẫu' : 'Thêm điều khoản'}
        </button>
        <button id="kb-refresh-btn" onClick={onRefresh} className="btn-secondary text-xs px-4 py-2">Làm mới</button>
        <input id="kb-search" type="search" aria-label="Tìm trong kho quy chế" placeholder="Tìm tiêu đề, điều khoản, số hiệu..." value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="flex-1 basis-64 min-w-0 rounded-xl border border-slate-200 px-3 py-3 text-sm focus:ring-2 focus:ring-emerald-700 focus:outline-none" />
      </div>

      {showAddForm && (
        <form onSubmit={handleAdd} className="card p-6 space-y-4 border-2 border-blue-200 bg-blue-50/30">
          <h3 className="font-semibold text-blue-900 text-sm">Bổ sung điều khoản</h3>
          <p className="text-xs text-slate-500">Tutor có thể tra cứu điều khoản ngay sau khi lưu. Hãy kiểm tra số hiệu và phạm vi áp dụng trước khi thêm.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField id="kb-soHieu" label="Số hiệu văn bản *" value={form.soHieu} onChange={(v) => setForm({...form, soHieu: v})} placeholder="VD: 18/2021/TT-BGDĐT" />
            <FormField id="kb-tenVanBan" label="Tên văn bản *" value={form.tenVanBan} onChange={(v) => setForm({...form, tenVanBan: v})} placeholder="VD: Quy chế tuyển sinh tiến sĩ" />
            <FormField id="kb-coQuan" label="Cơ quan ban hành" value={form.coQuan || ''} onChange={(v) => setForm({...form, coQuan: v})} placeholder="VD: Bộ Giáo dục và Đào tạo" />
            <FormField id="kb-dieuKhoan" label="Điều khoản *" value={form.dieuKhoan} onChange={(v) => setForm({...form, dieuKhoan: v})} placeholder="VD: Điều 15" />
            <FormField id="kb-ngayBanHanh" label="Ngày ban hành" value={form.ngayBanHanh || ''} onChange={(v) => setForm({...form, ngayBanHanh: v})} placeholder="VD: 28/06/2021" />
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="kb-danhMuc">Danh mục</label>
              <select id="kb-danhMuc" value={form.danhMuc} onChange={(e) => setForm({...form, danhMuc: e.target.value})}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none">
                <option>Tiến sĩ (TT 18)</option><option>Thạc sĩ (TT 23)</option>
                <option>Công văn Bộ GD&ĐT</option><option>Quy định Nội bộ</option>
              </select>
            </div>
          </div>
          <FormField id="kb-tieuDe" label="Tiêu đề điều khoản *" value={form.tieuDe} onChange={(v) => setForm({...form, tieuDe: v})} placeholder="VD: Tiêu chuẩn thành lập Hội đồng đánh giá luận án" />
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="kb-noiDung">Nội dung điều khoản *</label>
            <textarea id="kb-noiDung" rows={5} value={form.noiDung} onChange={(e) => setForm({...form, noiDung: e.target.value})}
              placeholder="Dán nội dung điều khoản quy chế vào đây..." className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none resize-none" />
          </div>
          <FormField id="kb-tuKhoa" label="Từ khóa tra cứu (phân cách bởi dấu phẩy)" value={tuKhoaInput} onChange={setTuKhoaInput} placeholder="VD: hội đồng, thành lập, phản biện, cơ cấu" />
          <div className="flex gap-3">
            <button id="kb-submit-btn" type="submit" disabled={submitting} className="btn-primary text-xs px-5 py-2 disabled:opacity-50">
              {submitting ? 'Đang lưu…' : 'Lưu điều khoản'}
            </button>
            <button type="button" onClick={() => setShowAddForm(false)} className="btn-secondary text-xs px-4 py-2">Hủy</button>
          </div>
        </form>
      )}

      <section className="card overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-semibold text-slate-900 text-sm">Các điều khoản</h3>
          <span className="text-xs text-slate-500">{filtered.length}/{kbStats?.chunks.length ?? 0} chunks</span>
        </div>
        <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
          {filtered.length === 0 && <div className="py-10 text-center text-slate-400 text-sm">Không tìm thấy điều khoản phù hợp.</div>}
          {filtered.map((chunk) => {
            const isDisabled = chunk.id.startsWith('_disabled_');
            const isCustom = chunk.id.includes('custom-');
            return (
              <div key={chunk.id} className={`p-4 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row gap-3 items-start ${isDisabled ? 'bg-slate-50' : ''}`}>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className="text-xs font-mono bg-blue-100 text-blue-700 px-2 py-0.5 rounded">{chunk.soHieu}</span>
                    <span className="text-xs text-slate-500">{chunk.dieuKhoan}</span>
                    {isCustom && <span className="text-xs bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded font-semibold">Bổ sung</span>}
                    {isDisabled && <span className="text-xs bg-red-100 text-red-600 px-1.5 py-0.5 rounded font-semibold">ẨN</span>}
                  </div>
                  <p className="font-semibold text-slate-800 text-sm">{chunk.tieuDe}</p>
                  <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{chunk.noiDungTomTat}</p>
                  {chunk.tuKhoa.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {chunk.tuKhoa.slice(0, 5).map((kw) => <span key={kw} className="text-xs bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">{kw}</span>)}
                      {chunk.tuKhoa.length > 5 && <span className="text-xs text-slate-400">+{chunk.tuKhoa.length - 5}</span>}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button id={`kb-toggle-${chunk.id}`} onClick={() => handleToggle(chunk.id, chunk.tieuDe)}
                    title={isDisabled ? 'Kích hoạt lại' : 'Ẩn khỏi kết quả tra cứu'}
                    aria-label={(isDisabled ? "Hiện " : "Ẩn ")+chunk.tieuDe} className="p-3 rounded-lg hover:bg-slate-200 transition-colors text-slate-700">
                    {isDisabled ? <Eye size={18}/> : <EyeOff size={18}/>} 
                  </button>
                  {isCustom && (
                    <button id={`kb-delete-${chunk.id}`} onClick={() => handleDelete(chunk.id, chunk.tieuDe)}
                      title="Xóa điều khoản bổ sung"
                      aria-label={"Xóa "+chunk.tieuDe} className="p-3 rounded-lg text-slate-700 transition-colors hover:bg-paper-deep hover:text-red-800">
                      <Trash2 size={18}/>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function StatMini({ label, value, color, icon }: { label: string; value: number; color: string; icon: string }) {
  const colors: Record<string, string> = {
    blue: 'text-blue-800',
    indigo: 'text-indigo-800',
    emerald: 'text-emerald-800',
    amber: 'text-amber-900',
  };
  return (
    <article className="border-t border-[#9B743E] bg-paper-raised p-4">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="folio-index">{icon}</span>
        <span className="text-right text-xs font-semibold text-slate-700">{label}</span>
      </div>
      <p className={`font-display text-3xl font-medium tabular-nums ${colors[color] || 'text-slate-900'}`}>{value}</p>
    </article>
  );
}

function FormField({ id, label, value, onChange, placeholder }: { id: string; label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor={id}>{label}</label>
      <input id={id} type="text" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none" />
    </div>
  );
}
