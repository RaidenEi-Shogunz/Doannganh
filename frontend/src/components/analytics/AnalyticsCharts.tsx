import React, { useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  PointElement,
  LineElement,
  Filler,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import {
  SlaWarningItem,
  PublicationTrendItem,
  MajorDistributionItem,
  SupervisorWorkloadItem,
} from '../../lib/api';
import { exportSlaReportExcel } from '../../lib/exportService';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  PointElement,
  LineElement,
  Filler,
);

export function SlaWarningChart({ warnings }: { warnings: SlaWarningItem[] }) {
  const anToan = warnings.filter((w) => w.mucDoCanhBao === 'AnToan').length;
  const canDayNhanh = warnings.filter((w) => w.mucDoCanhBao === 'CanDayNhanh').length;
  const baoDongDo = warnings.filter((w) => w.mucDoCanhBao === 'BaoDongDo').length;
  const total = warnings.length || 1;

  const pctAnToan = Math.round((anToan / total) * 100);
  const pctCanDayNhanh = Math.round((canDayNhanh / total) * 100);
  const pctBaoDongDo = Math.round((baoDongDo / total) * 100);

  return (
    <article className="card flex flex-col justify-between">
      <header className="flex items-start justify-between border-b border-slate-300 pb-3">
        <div>
          <h3 className="mt-1 font-display text-xl font-medium text-slate-900">
            Nguy cơ quá hạn đào tạo
          </h3>
          <p className="mt-1 text-sm text-slate-600">Đối chiếu ngày công nhận và hạn của từng hồ sơ.</p>
        </div>
        <span className="rounded-md border border-slate-300 px-2.5 py-1 font-mono text-xs font-semibold text-slate-800">
          NCS
        </span>
      </header>

      <div className="my-5 space-y-2">
        <div className="flex justify-between text-xs font-semibold text-slate-600">
          <span>Phân khúc thời gian đào tạo:</span>
          <span>{warnings.length} Nghiên cứu sinh</span>
        </div>

        <div className="flex h-3 w-full overflow-hidden bg-slate-200">
          <div
            style={{ width: `${pctAnToan}%` }}
            className="h-full bg-emerald-700 transition-all duration-500 hover:opacity-90"
            title={`An toàn: ${anToan} NCS (${pctAnToan}%)`}
          />
          <div
            style={{ width: `${pctCanDayNhanh}%` }}
            className="h-full bg-amber-500 transition-all duration-500 hover:opacity-90"
            title={`Cần đẩy nhanh: ${canDayNhanh} NCS (${pctCanDayNhanh}%)`}
          />
          <div
            style={{ width: `${pctBaoDongDo}%` }}
            className="h-full bg-rose-700 transition-all duration-500 hover:opacity-90"
            title={`Báo động đỏ: ${baoDongDo} NCS (${pctBaoDongDo}%)`}
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="border-t-2 border-emerald-700 bg-emerald-50/50 p-2.5">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-500 mb-1" />
          <p className="font-semibold text-emerald-900">{anToan} NCS</p>
          <p className="text-xs text-emerald-700 font-medium">Dưới 50% và còn trên 180 ngày</p>
          <p className="text-xs text-emerald-600 font-semibold mt-0.5">An toàn</p>
        </div>

        <div className="border-t-2 border-amber-600 bg-amber-50/50 p-2.5">
          <span className="inline-block h-2 w-2 rounded-full bg-amber-500 mb-1" />
          <p className="font-semibold text-amber-900">{canDayNhanh} NCS</p>
          <p className="text-xs text-amber-700 font-medium">Từ 50% hoặc còn tối đa 180 ngày</p>
          <p className="text-xs text-amber-600 font-semibold mt-0.5">Cần đẩy nhanh</p>
        </div>

        <div className="border-t-2 border-rose-700 bg-rose-50/50 p-2.5">
          <span className="inline-block h-2 w-2 rounded-full bg-rose-500 mb-1" />
          <p className="font-semibold text-rose-900">{baoDongDo} NCS</p>
          <p className="text-xs text-rose-700 font-medium">Từ 75% hoặc còn tối đa 90 ngày</p>
          <p className="text-xs text-rose-600 font-semibold mt-0.5">Báo động đỏ</p>
        </div>
      </div>
    </article>
  );
}

export function PublicationTrendChart({ trends }: { trends: PublicationTrendItem[] }) {
  const chartData = {
    labels: trends.map((t) => `Năm ${t.nam}`),
    datasets: [
      {
        label: 'ISI / Scopus',
        data: trends.map((t) => t.isiScopus),
        backgroundColor: '#365D43',
        borderRadius: 2,
      },
      {
        label: 'HĐGSNN',
        data: trends.map((t) => t.hdgsnn),
        backgroundColor: '#9B743E',
        borderRadius: 2,
      },
      {
        label: 'Trong nước',
        data: trends.map((t) => t.trongNuoc),
        backgroundColor: '#8C9F8D',
        borderRadius: 2,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom' as const,
        labels: {
          boxWidth: 12,
          font: { size: 12, family: 'Be Vietnam Pro, sans-serif' },
          padding: 12,
        },
      },
      tooltip: {
        backgroundColor: '#192C25',
        padding: 10,
        cornerRadius: 8,
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { font: { size: 11 } },
      },
      y: {
        beginAtZero: true,
        grid: { color: '#DEDDD3' },
        ticks: { precision:0, font: { size: 12 } },
      },
    },
  };

  return (
    <article className="card flex flex-col justify-between">
      <header className="flex items-start justify-between border-b border-slate-300 pb-3">
        <div>
          <h3 className="mt-1 font-display text-xl font-medium text-slate-900">
            Bài báo theo năm
          </h3>
          <p className="mt-1 text-sm text-slate-600">ISI / Scopus, tạp chí HĐGSNN và hội thảo quốc tế</p>
        </div>
      </header>

      <div className="h-64 w-full my-3">
        <Bar aria-label={trends.map(row=>row.nam+' · ISI/Scopus '+row.isiScopus+', HĐGSNN '+row.hdgsnn+', trong nước '+row.trongNuoc).join('. ')} data={chartData} options={chartOptions} />
      </div>
    </article>
  );
}

export function MajorDistributionChart({ distributions }: { distributions: MajorDistributionItem[] }) {
  const total = distributions.reduce((s,item)=>s+item.soLuongDeTai,0);
  const sorted = [...distributions].sort((a,b)=>b.soLuongDeTai-a.soLuongDeTai || a.tenCn.localeCompare(b.tenCn,'vi'));
  const [all,setAll] = useState(false);
  return <article className="card flex min-w-0 flex-col">
    <header className="mb-4 border-b border-slate-200 pb-3">
      <h3 className="mt-1 font-display text-xl font-medium">Đề tài theo chuyên ngành</h3>
      <p className="mt-1 text-sm text-slate-600">{total} đề tài · {sorted.filter(d=>d.soLuongDeTai>0).length} chuyên ngành có đề tài</p>
    </header>
    {!sorted.length ? <p className="text-sm">Chưa có dữ liệu chuyên ngành.</p> : <ol className="space-y-3">
      {sorted.slice(0,all?undefined:5).map(row=>{
        const percentage=total?100*row.soLuongDeTai/total:0;
        return <li key={row.tenCn} className="text-[13px]">
          <div className="mb-1.5 flex justify-between gap-3"><span>{row.tenCn}</span>
            <span className="shrink-0 font-semibold">{row.soLuongDeTai} <span className="font-normal text-slate-600">· {Math.round(percentage)}%</span></span>
          </div>
          <div aria-hidden="true" className="h-1.5 rounded-full bg-paper-deep">
            <div style={{width: percentage+'%'}} className="h-full rounded-full bg-brand-600"/>
          </div>
        </li>;
      })}
    </ol>}
    {sorted.length>5 && <button type="button" aria-expanded={all} onClick={()=>setAll(!all)} className="mt-2 min-h-11 self-start text-[13px] font-semibold text-brand-700 underline-offset-4 hover:underline">
      {all?'Thu gọn':'Xem cả '+sorted.length+' chuyên ngành'}</button>}
  </article>;
}

export function SupervisorWorkloadGauge({ workloads }: { workloads: SupervisorWorkloadItem[] }) {
  return (
    <article className="card flex flex-col justify-between">
      <header className="flex items-start justify-between border-b border-slate-300 pb-3">
        <div>
          <h3 className="mt-1 font-display text-xl font-medium text-slate-900">
            Định mức giảng viên
          </h3>
          <p className="mt-1 text-sm text-slate-600">GS ≤ 7 · PGS ≤ 5 · TS ≤ 3 nghiên cứu sinh</p>
        </div>
      </header>

      <div className="my-4 space-y-3">
        {workloads.map((w, idx) => {
          const pct = Math.round((w.trungBinhDangHuongDan / w.dinhMucToiDa) * 100);
          return (
            <div key={idx} className="space-y-2 border-b border-slate-300 py-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">{w.hocHamVi} ({w.soLuongGv} Giảng viên)</span>
                <span className="font-semibold text-slate-600">
                  TB {w.trungBinhDangHuongDan} / Max {w.dinhMucToiDa} NCS ({pct}%)
                </span>
              </div>

              <div className="h-2 w-full overflow-hidden bg-slate-200">
                <div
                  style={{ width: `${Math.min(pct, 100)}%` }}
                  className={`h-full transition-all duration-700 ${
                    pct > 90 ? 'bg-rose-700' : pct > 70 ? 'bg-amber-600' : 'bg-emerald-700'
                  }`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </article>
  );
}

export function AcademicRiskTable({ warnings }: { warnings: SlaWarningItem[] }) {
  const [filter, setFilter] = useState<'All' | 'BaoDongDo' | 'CanDayNhanh' | 'AnToan'>('All');

  const filtered = warnings.filter((w) => filter === 'All' || w.mucDoCanhBao === filter);

  return (
    <section className="card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-300 pb-3">
        <div>
          <h3 className="mt-1 font-display text-xl font-medium text-slate-900">
            Nghiên cứu sinh cần lưu ý
          </h3>
          <p className="mt-1 text-sm text-slate-600">Các mức cảnh báo hỗ trợ rà soát, không thay thế đánh giá của cán bộ.</p>
        </div>

      <div className="flex items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setFilter('All')}
            className={`border-b-2 px-3 py-1.5 font-semibold cursor-pointer ${
              filter === 'All' ? 'border-[#9B743E] text-slate-900' : 'border-transparent text-slate-700 hover:text-slate-900'
            }`}
          >
            Tất cả ({warnings.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('BaoDongDo')}
            className={`border-b-2 px-3 py-1.5 font-semibold cursor-pointer ${
              filter === 'BaoDongDo' ? 'border-rose-700 text-rose-900' : 'border-transparent text-slate-700 hover:text-rose-900'
            }`}
          >
            Báo động đỏ
          </button>
          <button
            type="button"
            onClick={() => setFilter('CanDayNhanh')}
            className={`border-b-2 px-3 py-1.5 font-semibold cursor-pointer ${
              filter === 'CanDayNhanh' ? 'border-amber-700 text-amber-950' : 'border-transparent text-slate-700 hover:text-amber-950'
            }`}
          >
            Cần đẩy nhanh
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="data-table text-left text-xs">
          <thead>
            <tr className="border-b border-slate-300 text-slate-700">
              <th className="px-3 py-3 text-left">Nghiên cứu sinh</th>
              <th className="px-3 py-3 text-left">Đề tài</th>
              <th className="px-3 py-3 text-left">Thời gian đào tạo</th>
              <th className="px-3 py-3 text-left">Bài báo ISI/Scopus</th>
              <th className="px-3 py-3 text-left">GVHD</th>
              <th className="px-3 py-3 text-left">Mức cảnh báo</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((w) => (
              <tr key={w.id}>
                <td className="px-3 py-3 font-semibold text-slate-900">
                  <p>{w.hoTen}</p>
                  <p className="text-xs text-slate-700 font-mono">{w.mshv} · {w.chuyenNganh}</p>
                </td>
                <td className="max-w-xs px-3 py-3 text-slate-700">{w.tenDt}</td>
                <td className="px-3 py-3 font-mono font-semibold tabular-nums text-slate-800">{w.soThangDaDaoTao} tháng
                  {w.thieuLichSuBaoLuu && <small className="block text-amber-800">Cần đối chiếu lịch sử bảo lưu</small>}
                </td>
                <td className="px-3 py-3">
                  <span className={`inline-block rounded-md border px-2 py-0.5 text-xs font-semibold ${
                    w.soBaiBaoIsiScopus >= 1 ? 'border-emerald-300 bg-emerald-50 text-emerald-950' : 'border-rose-300 bg-rose-50 text-rose-950'
                  }`}>
                    {w.soBaiBaoIsiScopus} bài báo
                  </span>
                </td>
                <td className="px-3 py-3 text-slate-700">{w.gvhd}</td>
                <td className="px-3 py-3">
                  <span className={`inline-block rounded-md border px-2 py-1 text-xs font-semibold ${
                    w.mucDoCanhBao === 'BaoDongDo'
                      ? 'bg-rose-50 text-rose-950 border-rose-300'
                      : w.mucDoCanhBao === 'CanDayNhanh'
                      ? 'bg-amber-50 text-amber-950 border-amber-300'
                      : 'bg-emerald-50 text-emerald-950 border-emerald-300'
                  }`}>
                    {w.mucDoCanhBao === 'BaoDongDo' ? 'Báo động đỏ' : w.mucDoCanhBao === 'CanDayNhanh' ? 'Cần đẩy nhanh' : 'An toàn'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function ReportExportModal({
  isOpen,
  onClose,
  warnings,
}: {
  isOpen: boolean;
  onClose: () => void;
  warnings: SlaWarningItem[];
}) {
  const [exportError,setExportError]=useState(false);
  const [exporting,setExporting]=useState(false);
  if (!isOpen) return null;
  const urgentCount = warnings.filter((item) => item.mucDoCanhBao === 'BaoDongDo').length;
  const accelerateCount = warnings.filter((item) => item.mucDoCanhBao === 'CanDayNhanh').length;
  const stableCount = warnings.filter((item) => item.mucDoCanhBao === 'AnToan').length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
    >
      <article className="card w-full max-w-3xl max-h-[90vh] overflow-y-auto animate-modal">
        <header className="flex items-start justify-between border-b border-slate-300 pb-3">
          <div>
            <h3 className="mt-2 font-display text-2xl font-medium text-slate-900">
              Xuất danh sách theo dõi tiến độ
            </h3>
            <p className="mt-1 text-sm text-slate-700">Chọn định dạng cho {warnings.length} hồ sơ đang trong danh sách theo dõi.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 text-lg font-semibold cursor-pointer"
          >
            ✕
          </button>
        </header>

        <div className="my-5 space-y-4 text-xs font-sans">
          <div className="grid grid-cols-2 gap-4 rounded-lg border border-slate-300 bg-paper-deep p-4">
            <div>
              <p className="font-semibold text-slate-900">Đơn vị: Phòng Đào tạo Sau Đại học</p>
              <p className="mt-1 text-slate-700">Ngày lập: {new Date().toLocaleDateString('vi-VN')}</p>
            </div>
            <div className="text-right text-slate-800">
              <p className="font-semibold">{urgentCount} cảnh báo đỏ · {accelerateCount} cần đẩy nhanh</p>
              <p className="mt-1">{stableCount} trong mức theo dõi ổn định</p>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="font-semibold text-slate-900 text-sm">Chọn định dạng tệp</h4>
            {exportError && <p role="alert">Hãy tải lại trang để cập nhật danh sách và thử lại.</p>}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={exporting || !warnings.length}
                onClick={async () => {
                  setExporting(true);
                  setExportError(false);
                  try { await exportSlaReportExcel(warnings); onClose(); }
                  catch { setExportError(true); }
                  finally { setExporting(false); }
                }}
                className="group space-y-2 border border-slate-300 bg-paper-raised p-4 text-left transition-colors hover:border-[#9B743E] hover:bg-white cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <span className="folio-index">XLSX</span>
                  <span className="text-xs font-semibold text-slate-800">BẢNG TÍNH</span>
                </div>
                <p className="font-semibold text-slate-900 text-sm">Tải danh sách Excel</p>
                <p className="text-xs leading-5 text-slate-700">Mã học viên, đề tài, thời gian, bài báo và mức cảnh báo.</p>
              </button>

              <button
                type="button"
                onClick={() => {
                  window.print();
                  onClose();
                }}
                className="group space-y-2 border border-slate-300 bg-paper-raised p-4 text-left transition-colors hover:border-[#9B743E] hover:bg-white cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <span className="folio-index">PDF</span>
                  <span className="text-xs font-semibold text-slate-800">BẢN IN</span>
                </div>
                <p className="font-semibold text-slate-900 text-sm">In hoặc lưu PDF</p>
                <p className="text-xs leading-5 text-slate-700">Mở hộp thoại in của trình duyệt để chọn máy in hoặc “Lưu thành PDF”.</p>
              </button>
            </div>
          </div>
        </div>

        <footer className="flex justify-end gap-2 pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary text-xs py-2 px-4 font-semibold cursor-pointer"
          >
            Đóng
          </button>
        </footer>
      </article>
    </div>
  );
}
