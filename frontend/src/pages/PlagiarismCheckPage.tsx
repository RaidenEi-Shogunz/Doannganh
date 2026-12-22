import { BookOpen as PortalBookOpen, FileText as PortalFileText, LibraryBig as PortalLibraryBig } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { plagiarismApi, PlagiarismScanResult } from '../lib/api';
import { exportPlagiarismReportPdf } from '../lib/exportService';

export function PlagiarismCheckPage() {
  const [inputText, setInputText] = useState('');
  const [docTitle, setDocTitle] = useState('');
  const [queryCrossref, setQueryCrossref] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState('');
  const [scannedText, setScannedText] = useState('');
  const [scannedTitle, setScannedTitle] = useState('');
  const [result, setResult] = useState<PlagiarismScanResult | null>(null);
  const [selectedSnippetId, setSelectedSnippetId] = useState<string | null>(null);
  const selectedSnippet = result?.matchedSnippets.find((snippet) => snippet.id === selectedSnippetId);

  const handleScan = async () => {
    if (scanning || !inputText.trim() || inputText.length > 250000) return;
    const text = inputText.trim();
    const title = docTitle.trim();
    setScanning(true);
    setError('');
    setResult(null);
    setSelectedSnippetId(null);
    try {
      const { data } = await plagiarismApi.check({ text, title: title || undefined, queryCrossref });
      setResult(data);
      setScannedText(text);
      setScannedTitle(title);
    } catch (err: any) {
      const message = err?.response?.data?.message;
      setError(Array.isArray(message) ? message.join('. ') : message || 'Chưa nhận được kết quả đối sánh. Vui lòng thử lại.');
    } finally {
      setScanning(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    setError('');
    try {
      if (file.size > 25 * 1024 * 1024) throw new Error('Tệp vượt giới hạn 25 MB.');
      let text: string;
      if (/\.docx$/i.test(file.name)) {
        const { default: mammoth } = await import('mammoth');
        const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
        text = result.value;
      } else if (/\.txt$/i.test(file.name)) {
        text = await file.text();
      } else {
        throw new Error('Vui lòng chọn tệp TXT hoặc DOCX.');
      }
      if (!text.trim()) throw new Error('Tệp không có văn bản để đối sánh.');
      setDocTitle(file.name.replace(/\.[^.]+$/, '').slice(0, 300));
      setInputText(text);
      setResult(null);
    } catch (err: any) {
      setError(err?.message || 'Không đọc được tệp.');
    }
  };

  return (
    <AppShell
      title="Đối sánh văn bản"
      subtitle="Tìm câu gần khớp với tiêu đề của đề tài đã bảo vệ."
    >
      <div className="space-y-6">
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
          <section aria-labelledby="scan-title" className="card space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="scan-title" className="font-display text-2xl font-medium">Nội dung đối chiếu</h2>
              <label className="btn-secondary relative cursor-pointer overflow-hidden focus-within:ring-2 focus-within:ring-brand-700">
                Chọn tệp TXT hoặc DOCX
                <input type="file" accept=".txt,.docx" onChange={handleFileUpload} className="absolute inset-0 w-full cursor-pointer opacity-0" disabled={scanning}/>
              </label>
            </div>
            <div>
              <textarea aria-label="Nội dung cần đối chiếu" value={inputText} disabled={scanning} rows={11}
                onChange={e=>{setInputText(e.target.value); setResult(null);}}
                className="input-field resize-y text-sm leading-7" placeholder="Dán đoạn văn bản cần kiểm tra hoặc chọn một tệp ở trên…"/>
              <p className="mt-2 text-right text-xs text-slate-600">{inputText.split(/\s+/).filter(Boolean).length} từ · {inputText.length.toLocaleString('vi-VN')} / 250.000 ký tự</p>
              {inputText.length>250000 && <p role="alert" className="text-sm text-rose-800">Văn bản vượt 250.000 ký tự. Hãy chia thành các phần nhỏ.</p>}
            </div>
            <label className="flex items-start gap-3 border-t border-slate-200 pt-4 text-sm">
              <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-brand-700" checked={queryCrossref} disabled={scanning}
                onChange={e=>{setQueryCrossref(e.target.checked);setResult(null);}}/>
              Gửi riêng tiêu đề tới Crossref để tra DOI và thông tin công bố
            </label>
            <label className="block text-sm font-medium">{queryCrossref?'Tiêu đề gửi tới Crossref':'Tiêu đề báo cáo (tùy chọn)'}
              <input className="input-field mt-2" value={docTitle} disabled={scanning} onChange={e=>{setDocTitle(e.target.value);setResult(null);}} minLength={10} maxLength={300} placeholder={queryCrossref?'Nhập ít nhất 10 ký tự':'Tên đề tài hoặc bài báo'}/>
              {queryCrossref && docTitle.trim().length<10 && <span className="mt-1 block text-xs text-amber-800">Cần ít nhất 10 ký tự để tra cứu.</span>}
            </label>
            <button type="button" disabled={!inputText.trim()||inputText.length>250000||scanning||(queryCrossref&&docTitle.trim().length<10)} onClick={handleScan} className="btn-primary">
              {scanning?'Đang đối chiếu…':'Đối chiếu văn bản'}
            </button>
            {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
          </section>
          <aside className="space-y-4 border-t-2 border-brand-700 pt-4 text-sm leading-6 text-slate-700">
            <h2 className="font-display text-xl font-medium text-brand-900">Phạm vi kiểm tra</h2>
            <p>Hệ thống đối chiếu các cụm từ với tối đa 300 tiêu đề đề tài đã bảo vệ. Nội dung toàn văn của các đề tài này không nằm trong phạm vi so sánh.</p>
            <p>Kết quả giúp tìm các câu cần đọc lại. Người thẩm định quyết định có vi phạm liêm chính học thuật hay không.</p>
            <p>Tệp tối đa 25 MB. Chỉ bật Crossref khi bạn được phép chia sẻ tiêu đề.</p>
            <Link className="inline-block font-medium text-brand-700 underline underline-offset-4" to="/de-tai">Xem danh sách đề tài</Link>
          </aside>
        </div>
        {result && (
          <div className="space-y-6 animate-fade-in">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className={`card p-5 border-2 ${result.reviewRecommended ? 'border-amber-300 bg-amber-50/50' : 'border-slate-200 bg-white'}`}>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">Tỷ lệ câu khớp tiêu đề</p>
                <div className="flex items-baseline gap-2 mt-2">
                  <span className={`text-4xl font-semibold font-mono ${result.reviewRecommended ? 'text-amber-900' : 'text-slate-900'}`}>
                    {result.comparedTopicCount ? result.matchedSentenceRate + '%' : '—'}
                  </span>
                </div>
                <p className="text-xs font-semibold mt-1 text-slate-700">
                  {result.comparedTopicCount
                    ? `${result.matchedSentencesCount}/${result.analyzedSentenceCount} câu khớp với ít nhất một tiêu đề`
                    : 'Kho hiện chưa có tiêu đề để đối chiếu'}
                </p>
              </div>

              <div className="card p-5 space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">Kết quả sàng lọc</p>
                <p className={`text-xs font-semibold mt-2 ${result.reviewRecommended ? 'text-amber-900' : 'text-slate-800'}`}>
                  {!result.comparedTopicCount
                    ? 'CHƯA CÓ TIÊU ĐỀ ĐỐI CHIẾU'
                    : result.reviewRecommended
                      ? 'CÓ CÂU NÊN RÀ SOÁT'
                      : 'CHƯA TÌM THẤY CÂU KHỚP'}
                </p>
                <p className="text-xs leading-relaxed text-slate-700">Kết quả không xác nhận có hoặc không có đạo văn.</p>
              </div>

              <div className="card p-5 space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">Quy mô văn bản</p>
                <p className="text-xl font-semibold text-slate-900 font-mono mt-1">{result.totalWords} từ</p>
                <p className="text-xs text-slate-600">{result.analyzedSentenceCount} câu đủ điều kiện đối chiếu</p>
              </div>

              <div className="card p-5 space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">Tiêu đề khớp</p>
                <p className="text-xl font-semibold text-slate-900 font-mono mt-1">{result.titleMatches.length}</p>
                <p className="text-xs text-slate-600">từ {result.comparedTopicCount} đề tài đã bảo vệ</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 card p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <h3 className="font-sans text-sm font-semibold text-slate-900 flex items-center gap-2">
                    <PortalBookOpen size={17} aria-hidden="true" className="shrink-0 text-brand-700"/>
                    <span>Văn bản đã đối sánh</span>
                  </h3>
                </div>

                <div className="max-h-[500px] overflow-y-auto p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs leading-relaxed font-sans space-y-2 whitespace-pre-wrap">
                  <p className="break-words text-slate-800">{scannedText}</p>
                </div>
              </div>

              <div className="lg:col-span-5 card p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <h3 className="font-sans text-sm font-semibold text-slate-900 flex items-center gap-2">
                    <PortalLibraryBig size={17} aria-hidden="true" className="shrink-0 text-brand-700"/>
                    <span>Tiêu đề có câu khớp</span>
                  </h3>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                    {result.titleMatches.length} tiêu đề
                  </span>
                </div>
                {!result.titleMatches.length && <p className="text-sm text-slate-700">Không tìm thấy câu khớp trong phạm vi tiêu đề đã đối chiếu. Điều này không chứng minh văn bản không trùng với nguồn khác.</p>}
                {!!result.matchedSnippets.length && <details className="space-y-2">
                  <summary className="cursor-pointer text-sm font-semibold text-blue-800">Xem câu khớp theo n-gram (tối đa 200 câu)</summary>
                  <ul className="max-h-52 space-y-2 overflow-y-auto">
                    {result.matchedSnippets.map((snippet) => <li key={snippet.id}>
                      <button type="button" aria-pressed={snippet.id === selectedSnippetId}
                        className="w-full rounded-lg bg-slate-50 p-2 text-left text-sm text-blue-900 hover:bg-blue-50"
                        onClick={() => setSelectedSnippetId(snippet.id)}>{snippet.text}</button>
                    </li>)}
                  </ul>
                  {selectedSnippet && <p className="text-sm text-slate-700">Tiêu đề gần khớp · {selectedSnippet.matchedTitle} · Độ khớp n-gram: {selectedSnippet.similarity}%</p>}
                </details>}

                <div className="space-y-2.5 max-h-[400px] overflow-y-auto pr-1">
                  {result.titleMatches.map((match, idx) => (
                    <div
                      key={match.title}
                      className="p-3 rounded-xl border border-slate-200 bg-white hover:border-blue-400 hover:shadow-xs transition-all space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900 text-xs truncate max-w-[70%]">
                          {idx + 1}. {match.title}
                        </span>
                        <span className="font-mono font-semibold text-xs text-amber-950 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                          {match.matchedSentenceRate}% câu
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-700">
                        <span>Tiêu đề trong kho nội bộ</span>
                        <span>{match.matchedSentenceCount} câu khớp</span>
                      </div>
                    </div>
                  ))}
                </div>

                <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-800">
                  {result.scopeNote}
                </p>

                <div className="pt-3 border-t border-slate-200 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => exportPlagiarismReportPdf(result, scannedTitle)}
                    className="btn-primary py-2.5 px-4 text-xs font-semibold flex items-center justify-center gap-2 shadow-md cursor-pointer"
                  >
                    <PortalFileText size={17} aria-hidden="true" className="shrink-0 text-brand-700"/>
                    <span>Xuất báo cáo đối sánh PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setResult(null);
                      setInputText('');
                      setDocTitle('');
                    }}
                    className="btn-secondary py-2 text-xs font-semibold text-center cursor-pointer"
                  >
                    Quét Văn Bản Mới
                  </button>
                </div>
              </div>
            </div>
            {result.crossRefVerification && <section className="card space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">Tra cứu metadata tiêu đề qua Crossref</h3>
              {result.crossRefVerification.apiStatus !== 'Live'
                ? <p className="text-sm text-slate-700">Chưa nhận được phản hồi từ Crossref.</p>
                : result.crossRefVerification.topMatches.length > 0
                  ? <ul className="space-y-3 text-sm">
                    {result.crossRefVerification.topMatches.map((match) => <li key={match.doi}>
                      <a className="break-words font-semibold text-blue-800 underline" href={`https://doi.org/${encodeURI(match.doi)}`}
                        target="_blank" rel="noopener noreferrer">{match.title}</a>
                      <p className="break-words text-slate-600">{[match.journal, match.doi].filter(Boolean).join(' · ')}</p>
                    </li>)}
                  </ul>
                  : <p className="text-sm text-slate-700">Chưa tìm thấy tiêu đề phù hợp.</p>}
            </section>}
          </div>
        )}
      </div>
    </AppShell>
  );
}
