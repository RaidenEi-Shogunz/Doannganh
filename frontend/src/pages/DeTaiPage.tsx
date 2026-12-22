import { Printer as PortalPrinter } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { searchKey } from '../lib/search';
import { Search, Download, FileText, Check, X, ArrowRight, CalendarDays } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { StatusBadge, thesisStatusLabels } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { FileUploadZone } from '../components/ui/FileUploadZone';
import { AcademicStore, ACADEMIC_STATE_EVENT } from '../lib/academicStore';
import { deTaiApi, DeTai, userApi, GiangVienOption } from '../lib/api';
import { exportDeTaiToExcel } from '../lib/exportService';

export function DeTaiPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<DeTai[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [selectedTopicDecision, setSelectedTopicDecision] = useState<DeTai | null>(null);

  async function refresh() {
    setLoading(true);
    setLoadError(false);
    try {
      const res = await deTaiApi.getAll();
      if (res.data) {
        setItems(res.data);
        AcademicStore.saveDeTaiList(res.data);
      }
    } catch {
      setLoadError(true);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
    const handleSync = () => {
      refresh();
    };
    window.addEventListener(ACADEMIC_STATE_EVENT, handleSync);
    return () => window.removeEventListener(ACADEMIC_STATE_EVENT, handleSync);
  }, []);

  const [search,setSearch]=useState('');
  const [degree,setDegree]=useState('');
  const [order,setOrder]=useState('recent');
  const searchInput=useRef<HTMLInputElement>(null);
  const [params,setParams]=useSearchParams();
  const [decision,setDecision]=useState<{topic:DeTai;action:'DaDuyet'|'TuChoi'}>();
  const [processing,setProcessing]=useState(false);
  const [feedback,setFeedback]=useState('');
  const [saveError,setSaveError]=useState('');
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    if(decision) dialog.current?.showModal();
    else dialog.current?.close();
  },[decision]);
  async function submitDecision() {
    if (!decision || processing) return;
    setProcessing(true);
    setSaveError('');
    try {
      await deTaiApi.updateTrangThai(decision.topic.maDt, decision.action);
      setFeedback((decision.action==='DaDuyet'?'Đã duyệt':'Đã từ chối')+' đề tài “'+decision.topic.tenDt+'”.');
      setDecision(undefined);
      await refresh();
    } catch {
      setSaveError('Chưa lưu được quyết định. Kiểm tra lại trạng thái đề tài và định mức hướng dẫn.');
    } finally { setProcessing(false); }
  }
  const title = user?.vaiTro==='HocVien'?'Đề tài của tôi':user?.vaiTro==='GiangVien'?'Đề tài hướng dẫn':'Quản lý đề tài';
  const tabs=Object.entries(thesisStatusLabels).filter(([key])=>key!=='DuDieuKienBaoVe');
  const requested=params.get('trangThai');
  const status=requested==='DuDieuKienBaoVe'?'DuDKBaoVe':tabs.find(([key])=>key===requested)?.[0] || '';
  const reset=()=>{ setDegree(''); setSearch(''); setParams({}); searchInput.current?.focus(); };
  const query=searchKey(search);
  const matches=items.filter(item=>(!degree || item.hocVien?.trinhDo===degree) && searchKey([item.tenDt,item.tenDtEn,item.hocVien?.nguoiDung?.hoTen,
    item.giangVienHuongDan?.nguoiDung?.hoTen,item.maDt,item.hocVien?.mshv].join(' ')).includes(query));
  const byStatus=(item:DeTai,key:string)=>!key || item.trangThai===key || (key==='DuDKBaoVe' && item.trangThai==='DuDieuKienBaoVe');
  const filteredItems=matches.filter(item=>byStatus(item,status)).sort((a,b)=>{
    if (order==='title') return a.tenDt.localeCompare(b.tenDt,'vi');
    const difference = Date.parse(b.ngayDangKy) - Date.parse(a.ngayDangKy);
    return order==='recent'?difference:-difference;
  });
  return (
    <AppShell title={title} subtitle="Tiến độ nghiên cứu, phiếu giao đề tài và hồ sơ bảo vệ">
      <dialog ref={dialog} aria-labelledby="review-title" onCancel={e=>{if(processing)e.preventDefault();else setDecision(undefined)}}
        className="m-auto w-[min(92vw,28rem)] rounded-xl bg-paper-raised p-6 shadow-lg backdrop:bg-slate-950/50">
        <h2 id="review-title" className="font-display text-2xl">{decision?.action==='DaDuyet'?'Duyệt đề tài?':'Từ chối đề tài?'}</h2>
        <p className="my-3 text-sm leading-relaxed">{decision?.topic.tenDt}</p>
        <p className="text-sm text-slate-600">{decision?.topic.hocVien?.nguoiDung?.hoTen}</p>
        {saveError && <p role="alert" className="mt-3 text-sm text-rose-800">{saveError}</p>}
        <footer className="mt-6 flex justify-end gap-2">
          <button className="btn-secondary" disabled={processing} onClick={()=>setDecision(undefined)}>Quay lại</button>
          <button className={decision?.action==='DaDuyet'?'btn-primary':'btn-primary bg-rose-800 hover:bg-rose-900'} disabled={processing} onClick={submitDecision}>{processing?'Đang lưu…':'Xác nhận'}</button>
        </footer>
      </dialog>
      {feedback && <p role="status" className="mb-4 rounded-lg bg-brand-100 p-4 text-sm text-brand-900">{feedback}</p>}
      <nav aria-label="Lọc đề tài theo trạng thái" className="topic-filters mb-4 grid grid-cols-[minmax(0,1fr)_minmax(0,1.65fr)] items-end gap-3 rounded-xl border border-slate-200 bg-paper-raised p-4 sm:flex sm:flex-wrap">
        <label className="col-span-2 min-w-0 basis-full text-sm font-semibold sm:min-w-64 sm:flex-1">
          Tìm đề tài
          <span className="relative mt-1.5 block">
            <Search className="absolute left-3 top-3.5 text-slate-500" size={17} aria-hidden="true"/>
            <input ref={searchInput} type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Tên đề tài, học viên, giảng viên…" className="input-field pl-10 font-normal"/>
          </span>
        </label>
        {user?.vaiTro!=='HocVien' && <label className="min-w-0 text-sm font-semibold">Trình độ
          <select className="input-field mt-1.5 block px-2 font-normal sm:w-32" value={degree} onChange={e=>setDegree(e.target.value)}>
            <option value="">Tất cả</option>
            <option value="ThacSi">Thạc sĩ</option>
            <option value="TienSi">Tiến sĩ</option>
          </select>
        </label>}
        <label className="min-w-0 flex-1 text-sm font-semibold sm:flex-none [&:nth-child(2)]:col-span-2">Trạng thái
          <select className="input-field mt-1.5 block px-2 font-normal sm:w-52" value={status} onChange={e=>setParams(e.target.value?{trangThai:e.target.value}:{})}>
            <option value="">Tất cả ({matches.length})</option>
            {tabs.map(([key,label])=><option key={key} value={key}>{label} ({matches.filter(row=>byStatus(row,key)).length})</option>)}
          </select>
        </label>
        <div className="col-span-2 flex flex-wrap gap-2 max-sm:[&>*]:flex-1">
          <button type="button" disabled={loading || loadError || !filteredItems.length}
            onClick={() => exportDeTaiToExcel(filteredItems)} className="btn-secondary">
            <Download size={17} aria-hidden="true"/> Xuất Excel
          </button>
          {user?.vaiTro === 'HocVien' && !loading && !loadError && items.every(dt => dt.trangThai === 'TuChoi') && (
            <CreateDeTaiForm
              onCreated={async () => {
                const list = await AcademicStore.fetchDeTaiList();
                setItems(list);
              }}
            />
          )}
        </div>
      </nav>

      {loading && (
        <section aria-busy="true" role="status" aria-label="Trạng thái tải dữ liệu" className="card text-center py-10">
          <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" aria-hidden="true" />
          <p className="mt-2 text-xs font-semibold text-slate-500">Đang tải dữ liệu đề tài...</p>
        </section>
      )}

      {loadError && (
        <section role="alert" className="card py-8 text-center text-sm">
          Không tải được danh sách đề tài. <button className="btn-secondary ml-2" onClick={refresh}>Thử lại</button>
        </section>
      )}
      {!loading && !loadError && filteredItems.length === 0 && (
        <section aria-label="Không có đề tài" className="card py-12 text-center text-sm text-slate-500">
          {search || status || degree ? <>Không tìm thấy đề tài phù hợp. <button className="btn-secondary ml-2" onClick={reset}>Xóa bộ lọc</button></>:'Chưa có đề tài trong hồ sơ.'}
        </section>
      )}
      <section aria-label="Danh sách đề tài đào tạo sau đại học">
        {!loading && !loadError && filteredItems.length>0 && <div className="mb-3 flex flex-wrap items-center justify-between gap-x-2">
          <p aria-live="polite" className="mr-auto text-[13px] text-slate-700"><strong>{filteredItems.length}</strong> / {items.length} đề tài</p>
          {(search || status || degree) && <button className="min-h-11 px-1 text-[13px] font-medium text-brand-700 underline underline-offset-4" type="button" onClick={reset}>Xóa bộ lọc</button>}
          <select className="min-h-11 rounded-lg border border-transparent bg-transparent px-2 text-[13px] font-medium hover:border-slate-300" aria-label="Sắp xếp đề tài" value={order} onChange={e=>setOrder(e.target.value)}>
            <option value="recent">Đăng ký mới nhất</option><option value="old">Đăng ký cũ nhất</option><option value="title">Tên đề tài A–Z</option>
          </select>
        </div>}
        <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white empty:hidden">
          {filteredItems.map((dt) => (
            <li key={dt.maDt}>
              <article className="topic-record transition-colors">
                <header className="min-w-0">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={dt.trangThai} />
                    <span className="text-xs text-slate-600">
                      {dt.hocVien?.trinhDo==='TienSi'?'Tiến sĩ':dt.hocVien?.trinhDo==='ThacSi'?'Thạc sĩ':''} {dt.hocVien?.mshv}
                    </span>
                  </div>
                  <h3 className="break-words text-[15px] font-semibold leading-relaxed text-brand-900 sm:text-base">
                    <Link to={`/de-tai/${dt.maDt}`} className="underline-offset-4 hover:text-blue-800 hover:underline">
                      {dt.tenDt}
                    </Link>
                  </h3>
                  <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-slate-600">
                    <span className="inline-flex items-center gap-1.5"><CalendarDays size={15} aria-hidden="true"/><span className="sr-only">Đăng ký ngày</span><time dateTime={dt.ngayDangKy}>{new Date(dt.ngayDangKy).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</time></span>
                    {dt.giangVienHuongDan?.nguoiDung?.hoTen && <span>Hướng dẫn · {dt.giangVienHuongDan.nguoiDung.hoTen}</span>}
                    {dt.hocVien?.nguoiDung?.hoTen && <span>Học viên · {dt.hocVien.nguoiDung.hoTen}</span>}
                  </p>
                </header>

                <footer className="flex shrink-0 items-center gap-2 flex-wrap">
                  {(user?.vaiTro === 'Admin' || user?.vaiTro === 'GiangVien') && dt.trangThai !== 'ChoDuyet' && (
                    <button
                      type="button"
                      onClick={() => setSelectedTopicDecision(dt)}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-slate-700 hover:bg-paper-deep"
                      title="Xem và in thông tin giao đề tài"
                    >
                      <FileText size={16} aria-hidden="true"/>
                      <span>Phiếu giao đề tài</span>
                    </button>
                  )}

                  {(user?.vaiTro === 'GiangVien' || user?.vaiTro === 'Admin') && dt.trangThai === 'ChoDuyet' && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {setSaveError('');setDecision({topic:dt,action:'DaDuyet'})}}
                        className="btn-primary py-1.5 px-3 text-xs cursor-pointer font-semibold shadow-sm"
                      >
                        <Check size={16} aria-hidden="true"/>Duyệt
                      </button>
                      <button
                        type="button"
                        onClick={() => {setSaveError('');setDecision({topic:dt,action:'TuChoi'})}}
                        className="btn-secondary py-1.5 px-3 text-xs text-rose-600 hover:bg-rose-50 cursor-pointer font-semibold"
                      >
                        <X size={16} aria-hidden="true"/>Từ chối
                      </button>
                    </div>
                  )}
                  <Link to={`/de-tai/${dt.maDt}`} className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-[13px] font-semibold text-brand-700 hover:bg-brand-50">
                    Chi tiết <ArrowRight aria-hidden="true" size={15}/>
                  </Link>
                </footer>
              </article>
            </li>
          ))}
        </ul>
      </section>

      {selectedTopicDecision && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
        >
          <article className="card max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl animate-in fade-in zoom-in duration-200">
            <header className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 border border-blue-200">
                  Bản tham khảo
                </span>
                <h3 className="font-sans text-lg font-semibold text-slate-900 mt-1">
                  Thông tin giao đề tài và phân công hướng dẫn
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTopicDecision(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 text-lg font-semibold cursor-pointer"
              >
                ✕
              </button>
            </header>

            <div className="print-document my-5 space-y-3 text-sm text-slate-800">
              <h4 className="text-lg font-semibold text-slate-900">Tóm tắt thông tin giao đề tài</h4>
              <p className="text-slate-600">Bản tham khảo để lập quyết định</p>
              <dl className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
                <div className="sm:col-span-2"><dt className="font-semibold">Đề tài</dt><dd>{selectedTopicDecision.tenDt}</dd></div>
                <div><dt className="font-semibold">Học viên</dt><dd>{selectedTopicDecision.hocVien?.nguoiDung?.hoTen || 'Chưa có dữ liệu'}</dd></div>
                <div><dt className="font-semibold">Chuyên ngành</dt><dd>{selectedTopicDecision.hocVien?.chuyenNganh?.tenCn || 'Chưa có dữ liệu'}</dd></div>
                <div><dt className="font-semibold">Người hướng dẫn chính</dt><dd>{selectedTopicDecision.giangVienHuongDan?.nguoiDung?.hoTen || 'Chưa có dữ liệu'}</dd></div>
                {selectedTopicDecision.giangVienHuongDan2?.nguoiDung?.hoTen && <div><dt className="font-semibold">Đồng hướng dẫn</dt><dd>{selectedTopicDecision.giangVienHuongDan2.nguoiDung.hoTen}</dd></div>}
                <div><dt className="font-semibold">Mã đề tài</dt><dd className="break-all">{selectedTopicDecision.maDt}</dd></div>
              </dl>
            </div>

            <footer className="flex justify-end gap-3 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setSelectedTopicDecision(null)}
                className="btn-secondary text-xs py-2 px-4 cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="btn-primary text-xs py-2 px-5 flex items-center gap-1.5 cursor-pointer shadow-md font-semibold"
              >
                <PortalPrinter size={17} aria-hidden="true" className="shrink-0 text-brand-700"/>
                <span>In tóm tắt đề tài</span>
              </button>
            </footer>
          </article>
        </div>
      )}
    </AppShell>
  );
}

function CreateDeTaiForm({ onCreated }: { onCreated: () => void | Promise<void> }) {
  const { user } = useAuth();
  const doctoral = user?.hocVien?.trinhDo === 'TienSi';
  const [tenDt, setTenDt] = useState('');
  const [tenDtEn, setTenDtEn] = useState('');
  const [mucTieu, setMucTieu] = useState('');
  const [phuongPhap, setPhuongPhap] = useState('');
  const [duKienIsi, setDuKienIsi] = useState('');
  const [fileDeCuong, setFileDeCuong] = useState<string>();
  const [giangVienList, setGiangVienList] = useState<GiangVienOption[]>([]);
  const [maGvhd, setMaGvhd] = useState('');
  const [maGvhd2, setMaGvhd2] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    userApi
      .giangVienList()
      .then((res) => {
        setGiangVienList(res.data || []);
      })
      .catch(() => setFormError('Không tải được danh mục giảng viên hướng dẫn từ máy chủ.'));
  }, [open]);

  const slots = (gv: GiangVienOption) => doctoral ? gv.conTrong : gv.hanMucThacSi - gv.soThacSiDangHd;
  function moTaGiangVien(gv: GiangVienOption): string {
    const hocHam = [gv.hocHam, gv.hocVi].filter(Boolean).join('. ');
    const chuyenMon = gv.chuyenMon ? ` — ${gv.chuyenMon}` : '';
    return `${hocHam ? hocHam + ' ' : ''}${gv.hoTen}${chuyenMon} (${doctoral ? gv.soNcsDangHd + '/' + gv.hanMucToiDa + ' NCS' : gv.soThacSiDangHd + '/' + gv.hanMucThacSi + ' thạc sĩ'})`;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!maGvhd) {
      setFormError('Vui lòng chọn Cán bộ hướng dẫn 1.');
      return;
    }
    if (maGvhd2 && maGvhd2 === maGvhd) {
      setFormError('Cán bộ hướng dẫn 2 không được trùng với Cán bộ hướng dẫn 1.');
      return;
    }

    const advisors = giangVienList.filter(gv => gv.maGv === maGvhd || gv.maGv === maGvhd2);
    if (advisors.some(gv => slots(gv) < (maGvhd2 ? 0.5 : 1))) {
      setFormError('Giảng viên chưa đủ suất hướng dẫn. Chọn đồng hướng dẫn hoặc đổi giảng viên.');
      return;
    }
    setSubmitting(true);
    try {
      const thuyetMinh = [
        'Mục tiêu và phạm vi\n' + mucTieu.trim(),
        'Phương pháp\n' + phuongPhap.trim(),
        duKienIsi.trim() && 'Kế hoạch công bố\n' + duKienIsi.trim(),
      ].filter(Boolean).join('\n\n');
      await deTaiApi.create({ tenDt, tenDtEn, thuyetMinh, fileDeCuong, maGvhd, maGvhd2: maGvhd2 || undefined });
      setTenDt('');
      setTenDtEn('');
      setMucTieu('');
      setPhuongPhap('');
      setDuKienIsi('');
      setFileDeCuong(undefined);
      setOpen(false);
      await onCreated();
    } catch (err: any) {
      setFormError(
        err?.response?.data?.message || err?.message || 'Không thể đăng ký đề tài. Vui lòng thử lại.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      {!open ? (
        <button onClick={() => setOpen(true)} className="btn-primary cursor-pointer shadow-md text-xs font-semibold">
          + Đăng ký Thuyết minh Đề tài Mới
        </button>
      ) : (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
        >
          <article className="card max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl animate-in fade-in zoom-in duration-200">
            <header className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 border border-blue-200">
                  Hồ sơ đăng ký
                </span>
                <h3 className="font-sans text-lg font-semibold text-slate-900 mt-1">
                  Đăng ký đề cương và thuyết minh
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 text-lg font-semibold cursor-pointer"
              >
                ✕
              </button>
            </header>

            <form onSubmit={handleSubmit} className="my-5 space-y-4 text-xs font-sans">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Tên đề tài bằng tiếng Việt *</label>
                <textarea
                  value={tenDt}
                  onChange={(e) => setTenDt(e.target.value)}
                  required
                  rows={2}
                  className="input-field text-xs font-semibold"
                  placeholder="VD: Nghiên cứu phát triển mô hình RAG tối ưu hóa truy xuất ngữ nghĩa trong quản trị học vụ sau đại học"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">Tên đề tài bằng tiếng Anh *</label>
                <textarea
                  value={tenDtEn}
                  onChange={(e) => setTenDtEn(e.target.value)}
                  required
                  rows={2}
                  className="input-field text-xs"
                  placeholder="VD: Research on Developing RAG Model for Optimizing Semantic Retrieval in Postgraduate Academic Governance"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Người hướng dẫn chính *</label>
                  <select
                    value={maGvhd}
                    onChange={(e) => setMaGvhd(e.target.value)}
                    required
                    className="input-field text-xs"
                  >
                    <option value="">— Chọn cán bộ hướng dẫn —</option>
                    {giangVienList.map((gv) => (
                      <option key={gv.maGv} value={gv.maGv} disabled={slots(gv) < 0.5}>
                        {moTaGiangVien(gv)}
                        {slots(gv) < 0.5 ? ' — ĐÃ ĐỦ ĐỊNH MỨC' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Người đồng hướng dẫn</label>
                  <select value={maGvhd2} onChange={(e) => setMaGvhd2(e.target.value)} className="input-field text-xs">
                    <option value="">Không có người đồng hướng dẫn</option>
                    {giangVienList
                      .filter((gv) => gv.maGv !== maGvhd)
                      .map((gv) => (
                        <option key={gv.maGv} value={gv.maGv} disabled={slots(gv) < 0.5}>
                          {moTaGiangVien(gv)}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">Mục tiêu và đối tượng nghiên cứu *</label>
                <textarea
                  value={mucTieu}
                  onChange={(e) => setMucTieu(e.target.value)}
                  required
                  rows={3}
                  className="input-field text-xs"
                  placeholder="Mô tả cụ thể mục tiêu tổng quát, mục tiêu cụ thể và đối tượng, phạm vi nghiên cứu của đề tài luận án..."
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">Phương pháp và cách tiếp cận nghiên cứu *</label>
                <textarea
                  value={phuongPhap}
                  onChange={(e) => setPhuongPhap(e.target.value)}
                  required
                  rows={3}
                  className="input-field text-xs"
                  placeholder="Nêu rõ phương pháp lý thuyết, mô hình hóa toán học, phương pháp thực nghiệm và công cụ kiểm chứng..."
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">Kế hoạch công bố quốc tế *</label>
                <input
                  value={duKienIsi}
                  onChange={(e) => setDuKienIsi(e.target.value)}
                  required
                  className="input-field text-xs"
                />
              </div>

              <FileUploadZone label="Đề cương đính kèm" accept=".pdf,.docx" onUploadSuccess={(file) => setFileDeCuong(file.url)} />

              {formError && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
                >
                  {formError}
                </p>
              )}

              <footer className="flex justify-end gap-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="btn-secondary text-xs py-2 px-4 cursor-pointer"
                >
                  Hủy
                </button>
                <button type="submit" disabled={submitting} className="btn-primary text-xs py-2 px-6 cursor-pointer font-semibold shadow-md">
                  {submitting ? 'Đang gửi hồ sơ…' : 'Nộp Đề Cương Thuyết Minh'}
                </button>
              </footer>
            </form>
          </article>
        </div>
      )}
    </div>
  );
}
