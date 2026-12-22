import { useEffect, useRef, useState } from 'react';
import { BookOpenCheck, History, LibraryBig, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AppShell } from '../components/layout/AppShell';
import { ChatInputBar } from '../components/ai-tutor/ChatInputBar';
import { ChatMessageThread } from '../components/ai-tutor/ChatMessageThread';
import { ChatSessionSidebar } from '../components/ai-tutor/ChatSessionSidebar';
import { CitationModal } from '../components/ai-tutor/CitationModal';
import { DocumentLibraryModal } from '../components/ai-tutor/DocumentLibraryModal';
import { AiCitation, aiTutorApi } from '../lib/api';

interface Message {
  role: 'user' | 'ai';
  text: string;
  citations?: AiCitation[];
  time?: string;
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
}

const allPrompts = [
  { icon: '', category: 'Ôn tập', title: 'Thử sức với 3 tình huống', query: 'Ôn tập quy chế' },
  { icon: '', category: 'Kế hoạch hỗ trợ', title: 'Xem việc cần làm và hạn nộp', query: 'Kế hoạch hỗ trợ của em là gì?' },
  { icon: '', category: 'Lộ trình học tập', title: 'Kiểm tra điểm và môn còn thiếu', query: 'Lộ trình học tập của em thế nào?' },
  { icon: '', category: 'Hồ sơ cá nhân', title: 'Kiểm tra điều kiện bảo vệ', query: 'Em còn thiếu gì để được bảo vệ?' },
  { icon: '', category: 'Lộ trình học tập', title: 'So sánh điểm từng kỳ', query: 'So sánh GPA theo học kỳ của em. Có môn nào đang chờ điểm không?' },
  { icon: '', category: 'Lộ trình học tập', title: 'Mô phỏng mục tiêu GPA', query: 'Muốn đạt GPA 8,0/10 với 6 tín chỉ mới, em cần trung bình bao nhiêu điểm?' },
  { icon: '', category: 'Tốt nghiệp', title: 'Đối chiếu hồ sơ sau bảo vệ', query: 'Em đã đủ điều kiện tốt nghiệp chưa?' },
  { icon: '', category: 'Áp dụng theo khóa', title: 'Điều khoản chuyển tiếp', query: 'Thông tư 53/2026 áp dụng cho khóa nào?' },
  { icon: '', category: 'Tiến sĩ', title: 'Hội đồng luận án', query: 'Hội đồng đánh giá luận án theo Thông tư 53 có những yêu cầu nào?' },
  { icon: '', category: 'Thạc sĩ', title: 'Yêu cầu của đề án ứng dụng', query: 'Theo TT 23, đề án thạc sĩ ứng dụng được tổ chức đánh giá ra sao?' },
  { icon: '', category: 'Thạc sĩ', title: 'Bảo vệ luận văn', query: 'Theo Thông tư 23, học viên cần những điều kiện gì để bảo vệ luận văn?' },
  { icon: '', category: 'Tiến sĩ', title: 'Công bố khoa học', query: 'Điều 14 Thông tư 18 quy định thế nào về công bố trước đánh giá tại đơn vị chuyên môn?' },
];
const displayTime = (date: string) => new Date(date).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
const now = () => displayTime(new Date().toISOString());

export function AiTutorPage() {
  const {user}=useAuth();
  const prompts=user?.vaiTro==='HocVien'?allPrompts:allPrompts.filter(p=>!['Kế hoạch hỗ trợ','Lộ trình học tập','Hồ sơ cá nhân','Tốt nghiệp'].includes(p.category));
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeId, setActiveId] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [search, setSearch] = useState('');
  const [input, setInput] = useState(() => user?.vaiTro==='HocVien' && new URLSearchParams(window.location.search).get('goi-y')==='hoc-ky'
    ? 'So sánh GPA theo học kỳ của em. Có môn nào đang chờ điểm không?' : '');
  const [busy, setBusy] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState('');
  const [showHistory, setShowHistory] = useState(()=>window.innerWidth>=1152);
  const [showDocuments, setShowDocuments] = useState(false);
  const [citation, setCitation] = useState<AiCitation | null>(null);
  const [copied, setCopied] = useState<number | null>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const messagesEnd = useRef<HTMLDivElement>(null);
  const inFlight = useRef<AbortController | null>(null);
  const selection = useRef(0);

  const historyRequest = useRef(0);
  const [historyState,setHistoryState] = useState<'waiting'|'error'|'ready'>('waiting');
  async function loadSessions() {
    const request = ++historyRequest.current;
    setHistoryState('waiting');
    try {
      const { data } = await aiTutorApi.listSessions();
      if (request !== historyRequest.current) return;
      setSessions(data.map((session) => ({
      id: session.maHt, title: session.chuDe || 'Hội thoại',
      createdAt: displayTime(session.thoiGianBatDau), updatedAt: displayTime(session.capNhatLuc || session.thoiGianBatDau),
      messageCount: session.soTinNhan,
      })));
      setHistoryState('ready');
    } catch {
      if (request===historyRequest.current) setHistoryState('error');
    }
  }

  useEffect(() => {
    void loadSessions();
    return () => { inFlight.current?.abort(); selection.current++; historyRequest.current++; };
  }, []);

  function newSession() {
    if (busy) return;
    selection.current++;
    setLoadingHistory(false);
    setActiveId('');
    setMessages([]);
    setInput('');
    setError('');
    textarea.current?.focus();
  }

  async function select(id: string) {
    if (busy || id === activeId) return;
    const version = ++selection.current;
    setLoadingHistory(true);
    setError('');
    setActiveId(id);
    setMessages([]);
    try {
      const { data } = await aiTutorApi.readSession(id);
      if (version !== selection.current) return;
      setMessages(data.map((message) => ({
        role: message.nguoiGui === 'User' ? 'user' : 'ai',
        text: message.noiDung,
        time: displayTime(message.thoiGian),
        citations: message.citations,
      })));
    } catch {
      if (version === selection.current) {
        setError('Không mở được hội thoại đã chọn.');
        setActiveId('');
      }
    } finally {
      if (version === selection.current) setLoadingHistory(false);
    }
  }

  async function remove(id: string, event: React.MouseEvent) {
    event.stopPropagation();
    if (busy || !window.confirm('Xóa hội thoại này?')) return;
    try {
      await aiTutorApi.deleteSession(id);
      historyRequest.current++;
      setHistoryState('ready');
      setSessions((old) => old.filter((session) => session.id !== id));
      if (activeId === id) newSession();
    } catch {
      setError('Không xóa được hội thoại.');
    }
  }

  async function clear() {
    if (busy || !window.confirm('Xóa tất cả lịch sử hội thoại?')) return;
    try {
      await aiTutorApi.clearSessions();
      historyRequest.current++;
      setHistoryState('ready');
      setSessions([]);
      newSession();
    } catch {
      setError('Không xóa được lịch sử hội thoại.');
    }
  }

  async function send(raw: string) {
    const question = raw.trim();
    if (!question || inFlight.current || loadingHistory) return;
    if (question.length > 3000) { setError('Câu hỏi tối đa 3.000 ký tự.'); return; }
    const controller = new AbortController();
    inFlight.current = controller;
    setBusy(true);
    setInput('');
    setError('');
    const before = messages;
    let reply = '';
    let sources: AiCitation[] = [];
    let storedId = '';
    let modelUsed = '';
    let asked: Message = { role: 'user', text: 'Đang gửi câu hỏi…', time: now() };
    const showAnswer = () => setMessages([...before, asked, { role: 'ai', text: reply, citations: sources, time: modelUsed }]);
    showAnswer();
    try {
      const response = await fetch('/api/v1/ai-tutor/chat/stream', {
        method: 'POST', signal: controller.signal,
        headers: { 'Content-Type': 'application/json', 'X-QLDT-Client':'web' },
        body: JSON.stringify({ cauHoi: question, maHt: activeId || undefined }),
      });
      if (response.status===401) {
        window.location.replace('/dang-nhap');
        return;
      }
      if (!response.ok || !response.body) throw new Error('Không kết nối được trợ lý. Vui lòng thử lại.');
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = '';
      try {
        while (true) {
          const frame = await reader.read();
          if (frame.done) break;
          const parts = (buffer + frame.value).split('\n\n');
          buffer = parts.pop() || '';
          for (const line of parts) {
            if (!line.startsWith('data: ') || line === 'data: [DONE]') continue;
            const update = JSON.parse(line.slice(6));
            if (update.error) throw new Error(update.error);
            if (typeof update.safeQuestion==='string') asked = {...asked,text:update.safeQuestion};
            if (update.citations) sources = update.citations;
            if (update.token) reply += update.token;
            if (update.done) {
              storedId = update.maHt;
              reply = update.reply;
              modelUsed = update.modelUsed;
            }
            showAnswer();
          }
        }
      } finally {
        reader.releaseLock();
      }
      if (!storedId || !reply) throw new Error('Phiên trả lời bị gián đoạn. Vui lòng thử lại.');
      setActiveId(storedId);
      historyRequest.current++;
      setSessions(old => {
        const previous = old.find(session=>session.id === storedId);
        const updated = {id:storedId, title:previous?.title || asked.text.slice(0,80),
          createdAt:previous?.createdAt || now(), updatedAt:now(), messageCount:(previous?.messageCount ?? 0)+2};
        return [updated,...old.filter(session=>session.id!==storedId)].slice(0,50);
      });
      if (historyState!=='ready') void loadSessions();
    } catch (err: any) {
      if (!controller.signal.aborted) {
        setMessages(before);
        setInput(question);
        setError(err?.message || 'Chưa nhận được câu trả lời.');
        requestAnimationFrame(()=>textarea.current?.focus());
      }
    } finally {
      if (inFlight.current === controller) inFlight.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  const composer = <ChatInputBar input={input} loading={busy || loadingHistory} isConversationEmpty={!messages.length}
            activeSuggestedPrompts={prompts} textareaRef={textarea} onInputChange={setInput} onQuickSend={send}
            onSubmit={(event) => { event.preventDefault(); void send(input); }}
            onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault(); void send(input);
            } }} />;
  return (
    <AppShell title="AI Tutor" subtitle="Trợ lý học vụ">
      <div className="tutor-workspace flex min-h-[25rem] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white md:flex-row">
        {showHistory && <ChatSessionSidebar state={historyState} onRetry={()=>void loadSessions()} sessions={sessions} activeSessionId={activeId} historySearch={search}
          onSearchChange={setSearch} onNewSession={()=>{if(window.innerWidth<768)setShowHistory(false); newSession();}} onSelectSession={id=>{if(window.innerWidth<768)setShowHistory(false);void select(id)}} onDeleteSession={remove} onClearAll={clear} />}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <header className="flex items-center justify-between gap-1 border-b border-slate-200 px-2 py-2 sm:px-5">
            <div className="mr-auto hidden items-center gap-2 text-sm font-medium text-brand-800 xl:flex"><BookOpenCheck aria-hidden="true" size={19}/>AI Tutor</div>
            <button type="button" onClick={() => setShowHistory(value=>!value)} aria-expanded={showHistory}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-xs font-medium text-slate-700 hover:bg-paper-deep sm:px-3 sm:text-sm"><History className="hidden sm:block" size={16} aria-hidden="true"/>Lịch sử</button>
            <button type="button" onClick={() => setShowDocuments(true)} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-xs font-medium text-slate-700 hover:bg-paper-deep sm:px-3 sm:text-sm"><LibraryBig className="hidden sm:block" size={16} aria-hidden="true"/>Kho quy chế</button>
            <button type="button" onClick={()=>{if(window.innerWidth<768)setShowHistory(false);newSession()}} disabled={busy} className="btn-primary px-3 text-xs sm:text-sm"><Plus size={16} aria-hidden="true"/>Hội thoại mới</button>
          </header>
          {error && <p role="alert" className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</p>}
          {loadingHistory && <p role="status" className="px-4 py-2 text-sm text-slate-700">Đang mở hội thoại…</p>}
          <ChatMessageThread composer={composer} messages={messages} loading={busy} isConversationEmpty={!messages.length}
            activeSuggestedPrompts={prompts} messagesEndRef={messagesEnd} copiedIndex={copied} onSend={send}
            onDraft={question=>{
              setInput(question);
              requestAnimationFrame(()=>{
                const field=textarea.current;
                if (!field) return;
                field.focus();
                field.style.height='auto';
                field.style.height=Math.min(field.scrollHeight,120)+'px';
                field.setSelectionRange(question.length,question.length);
              });
            }} onSelectCitation={setCitation} onCopyCitation={(content, index) => {
              navigator.clipboard.writeText(content).then(() => {
                setCopied(index);
                window.setTimeout(() => setCopied(null), 1500);
              }).catch(() => setError('Không sao chép được câu trả lời.'));
            }} />
          {!!messages.length && composer}
        </div>
      </div>
      {citation && <CitationModal citation={citation} onClose={() => setCitation(null)} />}
      {showDocuments && <DocumentLibraryModal onClose={() => setShowDocuments(false)} onAskAboutDoc={(document) => {
        setShowDocuments(false);
        setInput(`Giải thích ${document.dieuKhoan} (${document.tieuDe}) theo ${document.soHieu}.`);
        textarea.current?.focus();
      }} />}
    </AppShell>
  );
}
