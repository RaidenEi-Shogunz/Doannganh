import { displayAcademicDate } from '../lib/dates';
import { Camera as PortalCamera } from 'lucide-react';
import { GraduationDecisionForm } from '../components/GraduationDecisionForm';
import { FinalSubmission } from '../components/FinalSubmission';
import { LearnerSupport, MasterPlan } from '../components/LearnerSupport';
import { FormEvent, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import {
  baiBaoApi, BaiBao, ChecklistBaoVe, deTaiApi, DeTai, donHocVuApi,
  LoaiMinhChung, tienDoApi, TienDo, TrangThaiMinhChung,
} from '../lib/api';
import { OcrScannerModal, ExtractedAcademicInfo } from '../components/ocr/OcrScannerModal';
import { FileUploadZone } from '../components/ui/FileUploadZone';
import { FileAttachment } from '../components/ui/PdfViewerModal';
import { exportBaiBaoToExcel } from '../lib/exportService';

const editableStatuses = ['DaDuyet', 'DangThucHien', 'KhongDat'];
const evidenceStatuses: Record<TrangThaiMinhChung, string> = {
  ChoDuyet: 'Chờ duyệt',
  DaDuyet: 'Đã xác nhận',
  CanBoSung: 'Cần bổ sung',
};
const progressStatuses: Record<string, string> = {
  DatYeuCau: 'Đạt yêu cầu', Dat: 'Đạt yêu cầu', XuatSac: 'Xuất sắc', CanBoSung: 'Cần bổ sung',
};

function messageFromError(error: any, fallback: string) {
  const message = error?.response?.data?.message;
  return Array.isArray(message) ? message.join('. ') : typeof message === 'string' ? message : fallback;
}

export function DeTaiDetailPage() {
  const { maDt = '' } = useParams<{ maDt: string }>();
  const { user } = useAuth();
  const [data, setData] = useState<{ topic: DeTai; reports: TienDo[]; papers: BaiBao[]; checklist: ChecklistBaoVe }>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function refresh() {
    setError('');
    try {
      const [topic, reports, checklist] = await Promise.all([
        deTaiApi.getById(maDt), tienDoApi.listByDeTai(maDt), deTaiApi.checklist(maDt),
      ]);
      const learner = topic.data.hocVien?.maHv;
      const papers = learner ? (await baiBaoApi.listByHocVien(learner)).data : [];
      setData({ topic: topic.data, reports: reports.data, papers, checklist: checklist.data });
    } catch (err) {
      setError(messageFromError(err, 'Không tải được hồ sơ. Vui lòng thử lại.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setData(undefined);
    setLoading(true);
    setNotice('');
    void refresh();
  }, [maDt]);

  const {hash}=useLocation();
  useEffect(()=>{
    if(loading || !hash) return;
    const target=document.getElementById(hash.slice(1));
    if(target) target.scrollIntoView({block:'start'});
  },[hash,loading]);

  async function confirm() {
    setBusy(true);
    setError('');
    try {
      await deTaiApi.xacNhanDuDieuKien(maDt);
      await refresh();
      setNotice('Đã xác nhận đủ điều kiện lập hội đồng bảo vệ.');
    } catch (err) {
      setError(messageFromError(err, 'Chưa thể xác nhận hồ sơ.'));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <AppShell title="Hồ sơ đề tài"><p role="status">Đang tải hồ sơ…</p></AppShell>;
  if (!data) return (
    <AppShell title="Hồ sơ đề tài">
      <p role="alert" className="text-rose-800">{error}</p>
      <button type="button" className="btn-secondary mt-3" onClick={refresh}>Thử lại</button>
    </AppShell>
  );

  const { topic, reports, papers, checklist } = data;
  const student = user?.vaiTro === 'HocVien';
  const doctoral = topic.hocVien?.trinhDo === 'TienSi';
  const isStudying = topic.hocVien?.trangThai === 'DangHoc';
  const canEdit = editableStatuses.includes(topic.trangThai);
  const canRequestExtension = isStudying && ['DaDuyet', 'DangThucHien', 'DuDKBaoVe', 'DuDieuKienBaoVe'].includes(topic.trangThai);

  function updateChecklist(value: ChecklistBaoVe) {
    setData((current) => current && { ...current, checklist: value });
  }

  return (
    <AppShell title={topic.tenDt} subtitle={topic.tenDtEn}>
      <nav className="record-index record-index-wide" aria-label="Mục hồ sơ đề tài">
        <a href="#thong-tin">Thông tin đề tài</a>
        <a href="#defense-checklist">Điều kiện bảo vệ</a>
        <a href="#bao-cao">Báo cáo ({reports.length})</a>
        {doctoral && <a href="#cong-bo">Công bố ({papers.length})</a>}
      </nav>
      <div className="space-y-6">
        <section id="thong-tin" className="card space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={topic.trangThai} />
            <span className="text-sm font-medium text-slate-700">{doctoral ? 'Tiến sĩ' : 'Thạc sĩ'}</span>
          </div>
          <dl className="grid gap-4 border-y border-slate-200 py-4 text-sm sm:grid-cols-2">
            <div><dt className="text-slate-600">Học viên</dt><dd className="font-semibold text-slate-900">{topic.hocVien?.nguoiDung?.hoTen || 'Chưa cập nhật'}</dd></div>
            <div><dt className="text-slate-600">Người hướng dẫn</dt><dd className="font-semibold text-slate-900">
              {[topic.giangVienHuongDan?.nguoiDung?.hoTen, topic.giangVienHuongDan2?.nguoiDung?.hoTen].filter(Boolean).join(', ') || 'Chưa cập nhật'}
            </dd></div>
          </dl>
          {checklist.thoiHan && <div className="space-y-1 rounded-lg bg-brand-50 p-3 text-sm text-slate-800">
            <p className="font-semibold">Hạn theo dõi {displayAcademicDate(checklist.thoiHan.deadline)}{checklist.thoiHan.provisional ? ' · tạm tính' : ''}</p>
            <p>Tính từ {displayAcademicDate(checklist.thoiHan.start)} · Hạn tối đa trình luận án {displayAcademicDate(checklist.thoiHan.maximum)}</p>
            <p>{topic.hocVien?.canCuDaoTao || 'Cần đối chiếu ngày hiệu lực quyết định công nhận.'}</p>
          </div>}
          {!doctoral && topic.hocVien?.trinhDo==='ThacSi' && canEdit && isStudying && !topic.ngayXacNhanBaoVe && user?.vaiTro==='Admin' &&
            <MasterPlan key={topic.maDt} topic={topic} refresh={refresh}/>}
          {doctoral && user?.vaiTro === 'Admin' && ['DaDuyet','DangThucHien'].includes(topic.trangThai) &&
            <DoctoralPlanForm topic={topic} onSaved={refresh} />}
          {topic.hanNopLuanAn && !topic.ngayTrinhLuanAn && <p className="text-sm text-slate-800">
            Hạn nộp luận văn, luận án <strong>{topic.hanNopLuanAn.split('-').reverse().join('/')}</strong>
          </p>}
          {user?.vaiTro === 'Admin' && ['DaDuyet', 'DangThucHien'].includes(topic.trangThai) &&
            (!topic.hanNopLuanAn || !topic.tongSoThangGiaHan) &&
            <SubmissionDeadlineForm maDt={maDt} current={topic.hanNopLuanAn} onSaved={refresh} />}
          {(topic.thuyetMinh || topic.fileDeCuong) && (
            <details className="rounded-xl border border-slate-200 p-3 text-sm">
              <summary className="cursor-pointer font-semibold text-slate-900">Đề cương và thuyết minh</summary>
              {topic.thuyetMinh && <p className="mt-2 whitespace-pre-wrap break-words text-slate-700">{topic.thuyetMinh}</p>}
              {topic.fileDeCuong && <div className="mt-2"><FileAttachment fileUrl={topic.fileDeCuong}>Mở đề cương</FileAttachment></div>}
            </details>
          )}
          {student && canRequestExtension && <GiaHanForm maDt={maDt} />}
          {topic.hocVien?.soQuyetDinhTotNghiep && <p className="text-sm font-semibold text-emerald-800">
            Đã công nhận tốt nghiệp · {topic.hocVien.soQuyetDinhTotNghiep} · {topic.hocVien.ngayQuyetDinhTotNghiep?.split('-').reverse().join('/')}
          </p>}
          {topic.trangThai==='DaBaoVe' && <FinalSubmission maDt={maDt} key={maDt} editable={isStudying}>
            {user?.vaiTro==='Admin' && isStudying && <GraduationDecisionForm maDt={maDt} onSaved={refresh} />}
          </FinalSubmission>}
        </section>

        {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
        {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}

        {doctoral && <LearnerSupport key={topic.maDt} topic={topic} reports={reports}/>}
        <section aria-labelledby="defense-checklist" className="card space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="defense-checklist" className="font-display text-2xl font-medium text-slate-900">Điều kiện bảo vệ</h2>
              <p className="mt-1 text-sm text-slate-600">
                {checklist.tieuChi.filter((item) => item.dat).length}/{checklist.tieuChi.length} tiêu chí đã đạt
              </p>
            </div>
            {checklist.coTheXacNhan && (
              <button type="button" className="btn-primary" disabled={busy || !checklist.duDieuKien} onClick={confirm}>
                {busy ? 'Đang xác nhận…' : 'Xác nhận đủ điều kiện'}
              </button>
            )}
          </div>
          <ul className="divide-y divide-slate-200 border-y border-slate-200">
            {checklist.tieuChi.map((item) => (
              <EvidenceRow papers={papers} key={item.id} maDt={maDt} item={item} onUpdated={updateChecklist} />
            ))}
          </ul>
          {user?.vaiTro==='Admin' && <Link to="/kiem-tra-dao-van" className="text-sm font-semibold text-blue-700 underline">
            Mở công cụ đối sánh văn bản
          </Link>}
        </section>

        <div className={`grid gap-6 ${doctoral ? 'lg:grid-cols-2' : ''}`}>
          <section id="bao-cao" className="space-y-3">
            <h2 className="font-display text-2xl font-medium text-slate-900">Báo cáo tiến độ</h2>
            {student && isStudying && canEdit && <TaoTienDoForm maDt={maDt} lanTiepTheo={Math.max(0, ...reports.map((report) => report.lanBaoCao)) + 1} onCreated={refresh} />}
            {reports.length === 0 && <p className="text-sm text-slate-600">Chưa có báo cáo tiến độ.</p>}
            {reports.map((report) => (
              <article key={report.maTd} className="card space-y-2 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold text-slate-900">{report.kyBaoCao ? 'Kỳ ' + report.kyBaoCao + ' · bản ' + report.phienBan : 'Chưa xác nhận kỳ'} · lượt nộp {report.lanBaoCao}</h3>
                  <time className="text-slate-600" dateTime={report.ngayBaoCao}>
                    {new Date(report.ngayBaoCao).toLocaleDateString('vi-VN')}
                  </time>
                </div>
                <p className="whitespace-pre-wrap break-words text-slate-700">{report.noiDung}</p>
                {report.lyDoNopBu && <p className="text-sm text-slate-800">Nộp bù do {report.lyDoNopBu}</p>}
                {report.ngayDuyet && <p className="text-sm text-slate-700">Đã nhận xét ngày {new Date(report.ngayDuyet).toLocaleDateString('vi-VN')}</p>}
                {report.fileBaoCaoUrl && <FileAttachment fileUrl={report.fileBaoCaoUrl}>Mở báo cáo</FileAttachment>}
                <p className="font-semibold text-slate-800">{progressStatuses[report.danhGiaKq || ''] || 'Chờ nhận xét'}</p>
                {report.nhanXetGvhd && <p className="break-words text-slate-700">{report.nhanXetGvhd}</p>}
                {!student && canEdit && <NhanXetForm maTd={report.maTd} unassigned={!report.kyBaoCao} onSaved={refresh} />}
              </article>
            ))}
          </section>
          {doctoral && <section id="cong-bo" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-medium text-slate-900">Công bố khoa học</h2>
              {papers.length > 0 && <button className="btn-secondary text-sm" onClick={() => exportBaiBaoToExcel(papers)}>Xuất Excel</button>}
            </div>
            {student && isStudying && canEdit && <TaoBaiBaoForm onCreated={refresh} />}
            {papers.length === 0 && <p className="text-sm text-slate-600">Chưa có công bố được khai báo.</p>}
            {papers.map((paper) => (
              <article key={paper.maBb} className="card space-y-2 text-sm">
                <h3 className="break-words font-semibold text-slate-900">{paper.tieuDe}</h3>
                <p className="text-slate-700">{[paper.tenTapChiHoiThao, paper.phanLoai, paper.vaiTroTacGia].filter(Boolean).join(' · ')}</p>
                <p className="break-words text-slate-600">{[paper.doi && 'DOI ' + paper.doi, paper.issn && 'ISSN ' + paper.issn].filter(Boolean).join(' · ')}</p>
                <p className="text-slate-700">{paper.ngayCongBo && paper.ngayCongBo<=publicationCutoff()
                  ? 'Công bố ngày '+displayAcademicDate(paper.ngayCongBo)
                  : 'Chưa có ngày công bố hợp lệ để thống kê.'}</p>
                {student && isStudying && <CompletePublication paper={paper} onSaved={refresh} />}
                {paper.fileMinhChung && <FileAttachment fileUrl={paper.fileMinhChung}>Mở minh chứng</FileAttachment>}
              </article>
            ))}
          </section>}
        </div>
      </div>
    </AppShell>
  );
}

function SubmissionDeadlineForm({ maDt, current, onSaved }: { maDt: string; current?: string; onSaved: () => Promise<void> }) {
  const [deadline, setDeadline] = useState(current ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      await deTaiApi.capNhatHanNop(maDt, deadline);
      await onSaved();
      setSaved(true);
    } catch (err) { setError(messageFromError(err, 'Chưa lưu được hạn nộp.')); }
    finally { setBusy(false); }
  }

  return <details className="rounded-xl border border-slate-200 p-3 text-sm">
    <summary className="cursor-pointer font-semibold text-blue-800">Cập nhật hạn nộp</summary>
    <form className="mt-3 space-y-3" onSubmit={submit}>
      <label className="block">Hạn nộp theo kế hoạch đào tạo
        <input type="date" value={deadline} onChange={(event) => setDeadline(event.target.value)} className="input-field mt-1" required />
      </label>
      <button type="submit" disabled={busy} className="btn-primary">{busy ? 'Đang lưu…' : 'Lưu hạn nộp'}</button>
      {saved && <p role="status" className="text-emerald-800">Đã lưu hạn nộp.</p>}
      {error && <p role="alert" className="text-rose-800">{error}</p>}
    </form>
  </details>;
}

function DoctoralPlanForm({topic,onSaved}: { topic: DeTai; onSaved: () => void }) {
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      await deTaiApi.recordPlan(topic.maDt, {
        quyCheDaoTao: data.get('policy') === 'ThongTu53' ? 'ThongTu53' : 'ChuyenTiep2021',
        ngayTrinhLuanAn: String(data.get('filed') || '') || undefined, ngayCongNhan: String(data.get('start')), thangChuan: Number(data.get('std')),
        thangToiDa: Number(data.get('max')), canCuDaoTao: String(data.get('basis')).trim() });
      onSaved();
    } catch (err) { setError(messageFromError(err,'Không cập nhật được quyết định.')); }
    finally { setBusy(false); }
  }
  const profile = topic.hocVien;
  if (topic.ngayTrinhLuanAn) return <p className="text-sm text-emerald-900">Đã chốt kế hoạch khi trình luận án ngày {topic.ngayTrinhLuanAn}.</p>;
  return <details className="text-sm text-slate-900">
    <summary className="cursor-pointer font-semibold text-emerald-800">Đối chiếu quyết định công nhận</summary>
    <form onSubmit={save} className="mt-3 grid gap-3 sm:grid-cols-2">
      <label>Quy chế theo quyết định của trường<select className="input-field" name="policy" required defaultValue={topic.quyCheDaoTao || ''}>
        <option value="">Chọn quy chế</option>
        <option value="ChuyenTiep2021" disabled={(profile?.ngayThongBaoTuyenSinh || '') >= '2027-01-01'}>TT 18/2021 chuyển tiếp</option>
        <option value="ThongTu53">TT 53/2026 đã sửa đổi</option>
      </select></label>
      <label>Ngày hoàn tất thủ tục trình luận án<input type="date" name="filed" className="input-field" />
        <span className="text-xs">Để trống khi lập kế hoạch. Ghi sau đánh giá tại đơn vị và trước phản biện độc lập. Lưu ngày này sẽ chốt kế hoạch.</span>
      </label>
      <label>Ngày có hiệu lực<input className="input-field" type="date" name="start" required defaultValue={profile?.ngayCongNhan} /></label>
      <label>Quyết định và quy chế áp dụng<input className="input-field" name="basis" maxLength={200} required defaultValue={profile?.canCuDaoTao} /></label>
      <label>Thời gian chuẩn (tháng)<input className="input-field" name="std" type="number" min={36} max={48} required defaultValue={profile?.thangChuan} /></label>
      <label>Hạn tối đa (tháng)<input className="input-field" name="max" type="number" min={36} max={120} required defaultValue={profile?.thangToiDa} /></label>
      <button className="btn-secondary w-fit" disabled={busy}>Ghi nhận quyết định</button>
      {error && <p role="alert" className="text-rose-800">{error}</p>}
    </form>
  </details>;
}

function EvidenceRow({ maDt, item, papers, onUpdated }: {
  papers: BaiBao[];
  maDt: string;
  item: ChecklistBaoVe['tieuChi'][number];
  onUpdated: (value: ChecklistBaoVe) => void;
}) {
  const [fileUrl, setFileUrl] = useState('');
  const [paper, setPaper] = useState('');
  const [authorRole, setAuthorRole] = useState('');
  const [substitute, setSubstitute] = useState('');
  const [reason, setReason] = useState('');
  const [decision, setDecision] = useState<TrangThaiMinhChung>('DaDuyet');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const editable = item.canSubmit || (item.canReview && item.evidence);

  async function save(action: 'upload' | 'review') {
    setBusy(true);
    setError('');
    try {
      const { data } = action === 'upload'
        ? await deTaiApi.nopMinhChung(maDt, item.id as LoaiMinhChung, fileUrl, reason || undefined)
        : await deTaiApi.duyetMinhChung(maDt, item.id as LoaiMinhChung, decision, note,
          item.id === 'CongBo' && decision === 'DaDuyet' ?
            (paper ? { maBb: paper, vaiTroXacMinh: authorRole } : { canCuThayThe: substitute }) : undefined);
      setFileUrl('');
      setNote('');
      setReason('');
      onUpdated(data);
    } catch (err) {
      setError(messageFromError(err, 'Chưa lưu được minh chứng.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="space-y-2 py-3 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold text-slate-900">{item.ten}</h3>
          {item.chiTiet && <p className="mt-1 break-words text-slate-600">{item.chiTiet}</p>}
        </div>
        <span className={`rounded-md px-2 py-1 text-xs font-semibold ${item.dat ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>
          {item.evidence ? evidenceStatuses[item.evidence.trangThai] : item.dat ? 'Đạt' : 'Chưa đủ'}
        </span>
      </div>
      {item.evidence?.maBb && <p>Bài đã đối chiếu · {papers.find(p => p.maBb === item.evidence?.maBb)?.tieuDe} · {item.evidence.vaiTroXacMinh}</p>}
      {item.evidence?.canCuThayThe && <p>Căn cứ thay thế · {item.evidence.canCuThayThe}</p>}
      {item.evidence?.fileUrl && <FileAttachment fileUrl={item.evidence.fileUrl}>Mở minh chứng</FileAttachment>}
      {editable && <details className="rounded-xl border border-slate-200 p-3">
        <summary className="cursor-pointer font-semibold text-blue-800">Cập nhật minh chứng</summary>
        <div className="mt-3 space-y-3">
          {item.canSubmit && <div className="space-y-2">
            {item.evidence && <label className="block text-sm">Lý do thay minh chứng<input className="input-field mt-1" value={reason} maxLength={500} onChange={e => setReason(e.target.value)} /></label>}
            <FileUploadZone key={item.evidence?.fileUrl || item.id} accept=".pdf,.docx,.jpg,.jpeg,.png" onUploadSuccess={(file) => setFileUrl(file.url)} disabled={busy} />
            <button type="button" className="btn-secondary text-sm" disabled={!fileUrl || busy || (!!item.evidence && !reason.trim())} onClick={() => save('upload')}>Gửi minh chứng</button>
          </div>}
          {item.canReview && item.evidence && <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); void save('review'); }}>
            <label className="block font-medium text-slate-800">
              Kết quả
              <select value={decision} onChange={(event) => setDecision(event.target.value as TrangThaiMinhChung)} className="input-field mt-1">
                <option value="DaDuyet">Xác nhận đạt</option>
                <option value="CanBoSung">Yêu cầu bổ sung</option>
              </select>
            </label>
            {item.id === 'CongBo' && decision === 'DaDuyet' && <>
              <label className="block">Công bố đã đối chiếu
                <select className="input-field mt-1" value={paper} onChange={e => setPaper(e.target.value)}>
                  <option value="">Sản phẩm thay thế có căn cứ</option>
                  {papers.map(p => <option key={p.maBb} value={p.maBb}>{p.tieuDe} {p.doi}</option>)}
                </select>
              </label>
              {paper ? <label className="block">Vai trò tác giả đã xác minh<input required maxLength={100} value={authorRole} onChange={e => setAuthorRole(e.target.value)} className="input-field mt-1" /></label>
                : <label className="block">Căn cứ chấp nhận sản phẩm thay thế<input required maxLength={500} value={substitute} onChange={e => setSubstitute(e.target.value)} className="input-field mt-1" /></label>}
            </>}
            <label className="block font-medium text-slate-800">
              Căn cứ hoặc nội dung cần bổ sung
              <textarea value={note} required maxLength={1000} onChange={(event) => setNote(event.target.value)} className="input-field mt-1" rows={2} />
            </label>
            <button className="btn-primary text-sm" disabled={!note.trim() || busy}>Lưu xét duyệt</button>
          </form>}
          {error && <p role="alert" className="text-rose-800">{error}</p>}
        </div>
      </details>}
    </li>
  );
}

function GiaHanForm({ maDt }: { maDt: string }) {
  const [months, setMonths] = useState(6);
  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await donHocVuApi.create({ maDt, loaiDon: 'GiaHan', soThang: months, lyDo: reason.trim() });
      setNotice('Đã gửi đơn gia hạn, chờ người hướng dẫn xem xét.');
      setReason('');
    } catch (err) {
      setError(messageFromError(err, 'Không gửi được đơn gia hạn.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="rounded-xl border border-slate-200 p-3 text-sm">
      <summary className="cursor-pointer font-semibold text-slate-900">Xin gia hạn đào tạo</summary>
      <form onSubmit={submit} className="mt-3 space-y-3">
        <label className="block font-medium text-slate-800">
          Số tháng đề nghị
          <input type="number" required min={1} max={24} value={months} onChange={(event) => setMonths(event.target.valueAsNumber)} className="input-field mt-1" />
        </label>
        <label className="block font-medium text-slate-800">
          Lý do và kế hoạch hoàn thành
          <textarea required value={reason} onChange={(event) => setReason(event.target.value)} className="input-field mt-1" rows={3} />
        </label>
        <button className="btn-primary" disabled={busy || !reason.trim()}>Gửi đơn</button>
        {notice && <p role="status" className="text-emerald-800">{notice}</p>}
        {error && <p role="alert" className="text-rose-800">{error}</p>}
      </form>
    </details>
  );
}

function TaoTienDoForm({ maDt, lanTiepTheo, onCreated }: { maDt: string; lanTiepTheo: number; onCreated: () => void }) {
  const [noiDung, setNoiDung] = useState('');
  const [uploadedFileUrl, setUploadedFileUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const data = new FormData(e.currentTarget as HTMLFormElement);
      await tienDoApi.create({ maDt, noiDung, kyBaoCao: Number(data.get('period')) || undefined,
        lyDoNopBu: String(data.get('reason') || '').trim() || undefined, fileBaoCaoUrl: uploadedFileUrl });
      setNoiDung('');
      setUploadedFileUrl('');
      onCreated();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Không nộp được báo cáo tiến độ. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card border-2 border-brand-500/20 bg-brand-50/20 p-4 space-y-3">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">Báo cáo tiến độ · lượt nộp {lanTiepTheo}</h3>
      <div className="grid gap-3 text-sm sm:grid-cols-3">
        <label>Kỳ báo cáo (6 tháng)<input name="period" className="input-field mt-1" type="number" min={1} max={120} placeholder="Tự chọn kỳ còn thiếu" /></label>
        <label className="sm:col-span-2">Lý do nộp bù nếu quá hạn<input name="reason" className="input-field mt-1" maxLength={500} /></label>
      </div>
      <p className="text-xs text-slate-700">Bỏ trống để chọn kỳ còn thiếu hoặc cần bổ sung sớm nhất. Nếu đã đủ, hệ thống chọn kỳ đang mở. Nộp sớm không cản xét các kỳ đã đến hạn.</p>
      <textarea
        value={noiDung}
        onChange={(e) => setNoiDung(e.target.value)}
        required
        minLength={10}
        maxLength={10000}
        rows={3}
        className="input-field text-xs"
        placeholder="Mô tả chi tiết khối lượng công việc, bài báo đang viết và kết quả nghiên cứu đã hoàn thành trong 6 tháng qua..."
      />

      <FileUploadZone
        label="Đính kèm tệp Báo cáo tiến độ chi tiết (PDF, DOCX):"
        onUploadSuccess={(res) => setUploadedFileUrl(res.url)}
      />

      <button type="submit" disabled={submitting} className="btn-primary text-xs cursor-pointer">
        {submitting ? 'Đang gửi…' : 'Gửi Báo Cáo Tiến Độ'}
      </button>
    </form>
  );
}

function NhanXetForm({ maTd, onSaved, unassigned }: { maTd: string; unassigned: boolean; onSaved: () => void }) {
  const [nhanXet, setNhanXet] = useState('');
  const [diemSo, setDiemSo] = useState<number | ''>('');
  const [danhGiaKq, setDanhGiaKq] = useState<'XuatSac' | 'Dat' | 'CanBoSung'>('Dat');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (diemSo === '' || Number(diemSo) < 0 || Number(diemSo) > 10) {
      alert('Điểm đánh giá báo cáo tiến độ phải nằm trong thang 0.0 – 10.0.');
      return;
    }
    setSubmitting(true);
    try {
      const data = new FormData(e.currentTarget as HTMLFormElement);
      await tienDoApi.nhanXet(maTd, nhanXet, Number(diemSo), danhGiaKq, Number(data.get('period')) || undefined);
      setNhanXet('');
      setDiemSo('');
      onSaved();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Không lưu được nhận xét. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
      {unassigned && <label className="text-sm">Xác nhận kỳ gốc<input type="number" min={1} max={120} name="period" required className="input-field" /></label>}
      <input
        value={nhanXet}
        onChange={(e) => setNhanXet(e.target.value)}
        required
        maxLength={5000}
        className="input-field text-xs flex-1"
        placeholder="Viết nhận xét đánh giá kết quả kỳ 6 tháng của GVHD..."
      />
      <input
        type="number"
        step="0.1"
        min={0}
        max={10}
        value={diemSo}
        onChange={(e) => setDiemSo(e.target.value === '' ? '' : Number(e.target.value))}
        required
        aria-label="Điểm đánh giá báo cáo tiến độ (thang 10)"
        placeholder="Điểm /10"
        className="input-field text-xs w-24 shrink-0"
      />
      <select
        value={danhGiaKq}
        onChange={(e) => setDanhGiaKq(e.target.value as 'XuatSac' | 'Dat' | 'CanBoSung')}
        aria-label="Kết quả đánh giá kỳ báo cáo"
        className="input-field text-xs w-36 shrink-0"
      >
        <option value="XuatSac">Xuất sắc</option>
        <option value="Dat">Đạt</option>
        <option value="CanBoSung">Cần bổ sung</option>
      </select>
      <button type="submit" disabled={submitting} className="btn-primary py-1.5 px-3 text-xs shrink-0 cursor-pointer">
        {submitting ? 'Đang lưu…' : 'Gửi Nhận xét'}
      </button>
    </form>
  );
}

function publicationCutoff() {
  return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
}

function PublicationRoles() {
  return <>
    <option value="">Chọn vai trò</option>
    <option value="Tác giả thứ nhất (First Author)">Tác giả thứ nhất (First Author)</option>
    <option value="Tác giả liên hệ (Corresponding Author)">Tác giả liên hệ (Corresponding Author)</option>
    <option value="Đồng tác giả (Co-Author)">Đồng tác giả (Co-Author)</option>
  </>;
}

function CompletePublication({paper,onSaved}:{paper:BaiBao;onSaved:()=>Promise<void>}) {
  const [date,setDate]=useState('');
  const [role,setRole]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const cutoff=publicationCutoff();
  const needsDate=!paper.ngayCongBo || paper.ngayCongBo>cutoff;
  const needsRole=!paper.vaiTroTacGia?.trim();
  if (!needsDate && !needsRole) return null;
  async function save(event:FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await baiBaoApi.complete(paper.maBb,{
        ngayCongBo: needsDate ? date || undefined : undefined,
        vaiTroTacGia: needsRole ? role || undefined : undefined,
      });
      setDate('');
      setRole('');
      await onSaved();
    } catch(err) { setError(messageFromError(err,'Chưa lưu được thông tin. Vui lòng thử lại.')); }
    finally { setBusy(false); }
  }
  return <details className="border-t border-slate-200 pt-2">
    <summary className="cursor-pointer py-2 font-semibold text-blue-800">Bổ sung {needsDate && needsRole ? 'ngày và vai trò' : needsDate ? 'ngày công bố' : 'vai trò tác giả'}</summary>
    <form onSubmit={save} className="grid gap-3 py-2">
      <p className="text-xs leading-5 text-slate-700">Chỉ điền thông tin còn thiếu. Sau khi lưu, bạn cần liên hệ phòng đào tạo nếu muốn sửa.</p>
      {needsDate && <label>Ngày công bố
        <input type="date" className="input-field mt-1" value={date} max={cutoff} onChange={e=>setDate(e.target.value)} />
      </label>}
      {needsRole && <label>Vai trò tác giả
        <select className="input-field mt-1" value={role} onChange={e=>setRole(e.target.value)}><PublicationRoles /></select>
      </label>}
      <button className="btn-primary justify-self-start" disabled={busy || (!date && !role)}>{busy ? 'Đang lưu…' : 'Lưu bổ sung'}</button>
      {error && <p role="alert" className="text-rose-800">{error}</p>}
    </form>
  </details>;
}

function TaoBaiBaoForm({ onCreated }: { onCreated: () => void }) {
  const [tieuDe, setTieuDe] = useState('');
  const [tenTapChi, setTenTapChi] = useState('');
  const [doi, setDoi] = useState('');
  const [issn, setIssn] = useState('');
  const [phanLoai, setPhanLoai] = useState('');
  const [publishedOn, setPublishedOn] = useState('');
  const [vaiTro, setVaiTro] = useState('');
  const [uploadedUrl, setUploadedUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [showOcrModal, setShowOcrModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [uploadKey, setUploadKey] = useState(0);

  const handleApplyOcr = (info: ExtractedAcademicInfo) => {
    if (info.tieuDe) setTieuDe(info.tieuDe);
    if (info.tenTapChiHoiThao) setTenTapChi(info.tenTapChiHoiThao);
    if (info.doi) setDoi(info.doi);
    if (info.issn) setIssn(info.issn);
  };

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (uploading || submitting || !uploadedUrl) return;
    setError('');
    setSubmitting(true);
    try {
      await baiBaoApi.create({
        tieuDe,
        tenTapChiHoiThao: tenTapChi,
        phanLoai,
        doi: doi.trim() || undefined,
        issn: issn.trim() || undefined,
        vaiTroTacGia: vaiTro,
        ngayCongBo: publishedOn || undefined,
        fileMinhChung: uploadedUrl,
      });
      setTieuDe('');
      setTenTapChi('');
      setDoi('');
      setIssn('');
      setUploadedUrl('');
      setPublishedOn('');
      setVaiTro('');
      setPhanLoai('');
      setUploadKey((key) => key + 1);
      onCreated();
    } catch (err) {
      setError(messageFromError(err, 'Không lưu được minh chứng bài báo. Vui lòng thử lại.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="card border-2 border-emerald-500/20 bg-emerald-50/20 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
            Nộp Minh chứng Bài báo Khoa học
          </h3>
          <button
            type="button"
            onClick={() => setShowOcrModal(true)}
            className="rounded-xl border border-blue-300 bg-blue-50 hover:bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700 transition-all flex items-center gap-1 cursor-pointer shadow-2xs"
          >
            <PortalCamera size={17} aria-hidden="true" className="shrink-0 text-brand-700"/>
            <span>Đọc thông tin từ ảnh hoặc PDF</span>
          </button>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-600 block mb-1">Tiêu đề bài báo khoa học *</label>
          <input
            value={tieuDe}
            onChange={(e) => setTieuDe(e.target.value)}
            required
            minLength={5}
            className="input-field text-xs"
            placeholder="Tiêu đề bài báo đăng ký công nhận"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Tên tạp chí hoặc hội thảo quốc tế *</label>
            <input
              value={tenTapChi}
              onChange={(e) => setTenTapChi(e.target.value)}
              required
              className="input-field text-xs"
              placeholder="VD: IEEE Transactions on Knowledge Eng"
            />
          </div>
          <div>
            <label htmlFor="publication-type" className="text-xs font-semibold text-slate-700 block mb-1">Phân loại công bố *</label>
            <select id="publication-type" required value={phanLoai} onChange={(e) => setPhanLoai(e.target.value)} className="input-field text-xs">
              <option value="">Chọn phân loại</option>
              <option value="ISI">ISI / Web of Science</option>
              <option value="Scopus">Scopus</option>
              <option value="HDGSNN">Danh mục Hội đồng Giáo sư Nhà nước</option>
              <option value="TrongNuoc">Công bố trong nước khác</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Mã định danh DOI</label>
            <input value={doi} onChange={(e) => setDoi(e.target.value)} className="input-field text-xs font-mono" placeholder="VD: 10.1109/..." />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Chỉ số ISSN / ISBN</label>
            <input value={issn} onChange={(e) => setIssn(e.target.value)} className="input-field text-xs font-mono" placeholder="VD: 1939-1382" />
          </div>
          <div>
            <label htmlFor="publication-role" className="text-xs font-semibold text-slate-600 block mb-1">Vai trò tác giả *</label>
            <select id="publication-role" required value={vaiTro} onChange={(e) => setVaiTro(e.target.value)} className="input-field text-xs">
              <PublicationRoles />
            </select>
          </div>
        </div>

        <label className="block text-xs font-semibold text-slate-700">Ngày công bố
          <input type="date" max={publicationCutoff()} value={publishedOn} onChange={(event) => setPublishedOn(event.target.value)} className="input-field mt-1" />
        </label>
        <p className="text-xs text-slate-700">Bài thiếu ngày công bố vẫn lưu trong hồ sơ và được tách khỏi thống kê theo ngày chốt.</p>
        <FileUploadZone key={uploadKey} accept=".pdf,.png,.jpg,.jpeg"
          label="Tệp minh chứng (PDF hoặc ảnh)"
          disabled={submitting}
          onUploadingChange={setUploading}
          onUploadSuccess={(res) => setUploadedUrl(res.url)}
        />

        <button type="submit" disabled={submitting || uploading || !uploadedUrl} className="btn-primary text-xs cursor-pointer">
          {submitting ? 'Đang lưu…' : 'Lưu công bố'}
        </button>
        {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
      </form>

      <OcrScannerModal
        isOpen={showOcrModal}
        onClose={() => setShowOcrModal(false)}
        onApply={handleApplyOcr}
      />
    </>
  );
}
