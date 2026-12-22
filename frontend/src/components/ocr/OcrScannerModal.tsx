import { Camera as PortalCamera, Clipboard as PortalClipboard, FileText as PortalFileText } from 'lucide-react';
import React, { useState, useRef } from 'react';

export interface ExtractedAcademicInfo {
  tieuDe?: string;
  tacGia?: string;
  tenTapChiHoiThao?: string;
  phanLoai?: 'ISI' | 'Scopus' | 'HDGSNN' | 'HoiThao' | 'Khac';
  issn?: string;
  doi?: string;
  ngayCongBo?: string;
  rawText: string;
}

interface OcrScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApply?: (data: ExtractedAcademicInfo) => void;
}

export function OcrScannerModal({ isOpen, onClose, onApply }: OcrScannerModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [extractedInfo, setExtractedInfo] = useState<ExtractedAcademicInfo | null>(null);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      setFile(selectedFile);
      setImagePreview(URL.createObjectURL(selectedFile));
      setExtractedInfo(null);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const selectedFile = e.dataTransfer.files[0];
      setFile(selectedFile);
      setImagePreview(URL.createObjectURL(selectedFile));
      setExtractedInfo(null);
    }
  };

  const runOcr = async () => {
    if (!file && !imagePreview) return;
    setProcessing(true);
    setProgress(10);
    setStatusText('Đang khởi tạo động cơ OCR Tesseract...');

    try {
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker(['vie', 'eng'], 1, {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            setProgress(Math.round(m.progress * 100));
            setStatusText(`Đang quét nhận dạng chữ viết: ${Math.round(m.progress * 100)}%`);
          } else if (m.status === 'loading tesseract core') {
            setStatusText('Đang nạp thư viện Tesseract Core...');
          }
        },
      });

      setStatusText('Đang phân tích quang học tài liệu...');
      const targetSource = imagePreview || file;
      const { data: { text } } = await worker.recognize(targetSource as any);
      await worker.terminate();

      setStatusText('Đang trích xuất cấu trúc thực thể học thuật...');
      const parsed = parseAcademicText(text);
      setExtractedInfo(parsed);
      setProgress(100);
      setStatusText('Nhận dạng OCR hoàn tất!');
    } catch (err: any) {
      alert(`Lỗi khi quét OCR: ${err.message || 'Không thể đọc tệp tin'}`);
    } finally {
      setProcessing(false);
    }
  };

  function parseAcademicText(raw: string): ExtractedAcademicInfo {
    const lines = raw
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    let tieuDe = '';
    let tacGia = '';
    let tenTapChiHoiThao = '';
    let issn = '';
    let doi = '';
    let ngayCongBo = '';

    for (let i = 0; i < Math.min(lines.length, 5); i++) {
      if (lines[i].length > 15 && !lines[i].toLowerCase().includes('issn') && !lines[i].toLowerCase().includes('doi')) {
        tieuDe = lines[i];
        break;
      }
    }

    const doiMatch = raw.match(/10\.\d{4,9}\/[-._;()/:A-Z0-9]+/i);
    if (doiMatch) doi = doiMatch[0].replace(/[.,;]+$/, '');

    const issnMatch = raw.match(/ISSN[\s:]*([0-9]{4}-[0-9]{3}[0-9xX])/i);
    if (issnMatch) {
      issn = issnMatch[1];
    }

    const isoDate = raw.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
    const localDate = raw.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2})\b/);
    const dateParts = isoDate
      ? [Number(isoDate[1]), Number(isoDate[2]), Number(isoDate[3])]
      : localDate
        ? [Number(localDate[3]), Number(localDate[2]), Number(localDate[1])]
        : null;
    if (dateParts) {
      const [year, month, day] = dateParts;
      const date = new Date(Date.UTC(year, month - 1, day));
      if (date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day) {
        ngayCongBo = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      }
    }

    const journalLine = lines.find((l) =>
      /journal|tạp chí|conference|ieee|acm|springer|elsevier|hội thảo|transactions|proceedings/i.test(l),
    );
    if (journalLine) {
      tenTapChiHoiThao = journalLine.slice(0, 100);
    }

    const authorLine = lines.find((l) => /author|tác giả|by[\s:]|nghiên cứu sinh|dr\.|prof\./i.test(l));
    if (authorLine) {
      tacGia = authorLine.replace(/author|tác giả|by[\s:]/gi, '').trim();
    }

    return {
      tieuDe: tieuDe || undefined,
      tacGia: tacGia || undefined,
      tenTapChiHoiThao: tenTapChiHoiThao || undefined,
      issn: issn || undefined,
      doi: doi || undefined,
      ngayCongBo: ngayCongBo || undefined,
      rawText: raw,
    };
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
    >
      <article className="card max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl animate-in fade-in zoom-in duration-200">
        <header className="flex items-start justify-between border-b border-slate-200 pb-3">
          <div>
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 border border-blue-200">
              Công Nghệ OCR Thông Minh (Tesseract AI)
            </span>
            <h3 className="font-sans text-lg font-semibold text-slate-900 mt-1">
              Quét Minh Chứng Bài Báo Khoa Học &amp; Tự Động Trích Xuất
            </h3>
            <p className="text-xs text-slate-700">
              OCR chỉ gợi ý nội dung đọc được từ ảnh. Hãy kiểm tra lại với tài liệu gốc; OCR không xác minh DOI, ISSN hay danh mục tạp chí.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 text-lg font-semibold cursor-pointer"
          >
            ✕
          </button>
        </header>

        <div className="my-5 grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs font-sans">

          <div className="space-y-3">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-300 hover:border-blue-500 bg-slate-50 hover:bg-blue-50/40 rounded-xl p-6 text-center cursor-pointer transition-all space-y-2"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/jpg,image/webp"
                className="hidden"
                onChange={handleFileChange}
              />
              <PortalCamera size={26} aria-hidden="true" className="shrink-0 text-brand-700"/>
              <p className="font-semibold text-slate-800 text-xs">
                Kéo thả ảnh bài báo khoa học hoặc bấm để chọn tệp
              </p>
              <p className="text-xs text-slate-400">Hỗ trợ định dạng PNG, JPG, JPEG, WEBP (Tối đa 15MB)</p>
            </div>

            {imagePreview && (
              <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-900/5 p-2">
                <p className="text-xs font-semibold text-slate-600 mb-1.5 flex items-center justify-between">
                  <span>Ảnh minh chứng đã chọn:</span>
                  <span className="text-blue-600">{file?.name}</span>
                </p>
                <img
                  src={imagePreview}
                  alt="Preview OCR"
                  className="max-h-60 w-full object-contain rounded-xl bg-white"
                />
              </div>
            )}

            <button
              type="button"
              disabled={!imagePreview || processing}
              onClick={runOcr}
              className="btn-primary w-full py-2.5 text-xs font-semibold flex items-center justify-center gap-2 shadow-md disabled:opacity-50 cursor-pointer"
            >
              
              <span>{processing ? 'Đang Quét Nhận Dạng OCR...' : 'Tiến Hành Quét OCR Trích Xuất'}</span>
            </button>

            {processing && (
              <div className="space-y-1.5 p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-900">
                <div className="flex justify-between font-semibold text-xs">
                  <span>{statusText}</span>
                  <span>{progress}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-blue-200 overflow-hidden">
                  <div
                    style={{ width: `${progress}%` }}
                    className="h-full bg-blue-600 transition-all duration-300"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <h4 className="font-semibold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
              <PortalClipboard size={17} aria-hidden="true" className="shrink-0 text-brand-700"/>
              <span>Thông tin nhận dạng được</span>
            </h4>

            {extractedInfo ? (
              <div className="space-y-2.5 rounded-xl bg-slate-50 p-4 border border-slate-200 animate-fade-in">
                <div>
                  <label className="text-xs font-semibold text-slate-400 uppercase">Tên bài báo (Title):</label>
                  <p className="font-semibold text-slate-900 bg-white p-2 rounded-lg border border-slate-200 mt-0.5 text-xs">
                    {extractedInfo.tieuDe || 'Không nhận diện được; vui lòng nhập thủ công'}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-semibold text-slate-400 uppercase">Tác giả chính:</label>
                    <p className="font-semibold text-slate-800 bg-white p-2 rounded-lg border border-slate-200 mt-0.5 text-xs">
                      {extractedInfo.tacGia || 'Không nhận diện được'}
                    </p>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-400 uppercase">Phân loại bài báo:</label>
                    <div className="mt-0.5">
                      <span className="inline-block rounded-md bg-amber-50 text-amber-950 font-semibold px-2.5 py-1 text-xs border border-amber-200">
                        {extractedInfo.phanLoai || 'Chưa được xác minh'}
                      </span>
                      <p className="mt-1 text-xs text-slate-700">Đối chiếu danh mục và minh chứng riêng; OCR không xác nhận bài báo đạt chuẩn.</p>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-400 uppercase">Tạp chí / Hội thảo:</label>
                  <p className="font-medium text-slate-800 bg-white p-2 rounded-lg border border-slate-200 mt-0.5 text-xs">
                    {extractedInfo.tenTapChiHoiThao || 'Không nhận diện được'}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-semibold text-slate-400 uppercase">Mã số ISSN:</label>
                    <p className="font-mono font-semibold text-blue-700 bg-white p-1.5 rounded-lg border border-slate-200 mt-0.5 text-xs">
                      {extractedInfo.issn || 'Không nhận diện được'}
                    </p>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-400 uppercase">Mã định danh DOI:</label>
                    <p className="font-mono font-semibold text-blue-700 bg-white p-1.5 rounded-lg border border-slate-200 mt-0.5 text-xs truncate">
                      {extractedInfo.doi || 'Không nhận diện được'}
                    </p>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-400 uppercase">Văn bản OCR toàn phần:</label>
                  <div className="max-h-28 overflow-y-auto p-2 bg-white rounded-lg border border-slate-200 text-xs text-slate-600 whitespace-pre-wrap font-mono">
                    {extractedInfo.rawText}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-8 text-center text-slate-400 space-y-2">
                <PortalFileText size={26} aria-hidden="true" className="shrink-0 text-brand-700"/>
                <p className="font-medium text-xs">Chưa có kết quả OCR.</p>
                <p className="text-xs">Vui lòng tải ảnh minh chứng bên trái và bấm Quét OCR để nhận diện.</p>
              </div>
            )}
          </div>
        </div>

        <footer className="flex justify-between items-center pt-3 border-t border-slate-200">
          <div className="flex items-center gap-2">
            {extractedInfo && (
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(extractedInfo.rawText);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="btn-secondary text-xs py-1.5 px-3 font-semibold cursor-pointer"
              >
                {copied ? 'Đã sao chép' : 'Sao chép Raw Text'}
              </button>
            )}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary text-xs py-2 px-4 font-semibold cursor-pointer"
            >
              Đóng
            </button>

            {extractedInfo && onApply && (
              <button
                type="button"
                onClick={() => {
                  onApply(extractedInfo);
                  onClose();
                }}
                className="btn-primary text-xs py-2 px-5 font-semibold flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <span>✓</span>
                <span>Điền vào thông tin bài báo</span>
              </button>
            )}
          </div>
        </footer>
      </article>
    </div>
  );
}
