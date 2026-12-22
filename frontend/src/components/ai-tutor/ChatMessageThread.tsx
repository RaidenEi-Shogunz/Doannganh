import { RefObject, useRef, useState, useLayoutEffect, useEffect } from 'react';
import { ArrowUpRight, ChevronDown, PencilLine, CornerDownRight } from 'lucide-react';
import { AiCitation } from '../../lib/api';

interface Message {
  role: 'user' | 'ai';
  text: string;
  citations?: AiCitation[];
  time?: string;
}

interface SuggestedPrompt {
  icon: string;
  category: string;
  title: string;
  query: string;
}

interface ChatMessageThreadProps {
  composer: React.ReactNode;
  messages: Message[];
  loading: boolean;
  isConversationEmpty: boolean;
  activeSuggestedPrompts: SuggestedPrompt[];
  messagesEndRef: RefObject<HTMLDivElement>;
  copiedIndex: number | null;
  onSend: (query: string) => void;
  onDraft: (query: string) => void;
  onCopyCitation: (text: string, index: number) => void;
  onSelectCitation: (c: AiCitation) => void;
}

function getContextualFollowUps(lastAiText: string): string[] {
  const lower = lastAiText.toLowerCase();

  if (lower.includes('trả lời a hoặc b')) return ['A','B'];
  if (lower.includes('cần ôn thêm')) return ['Luyện lại câu sai', 'Ôn tập quy chế'];
  if (lower.includes('kế hoạch hỗ trợ') || lower.includes('tín chỉ đạt')) {
    return ['Em còn thiếu gì để bảo vệ?', 'Lộ trình học tập của em thế nào?', 'Em đã đủ điều kiện tốt nghiệp chưa?'];
  }
  if (lower.includes('hội đồng') || lower.includes('phản biện')) {
    return ['Theo TT 53, hội đồng tiến sĩ họp online 7 thành viên, có mặt 6 thì sao?',
      'Theo TT 95, hai phản biện không đồng ý thì xử lý thế nào?', 'Ôn tập quy chế'];
  }
  if (lower.includes('thạc sĩ') || lower.includes('23/2021')) {
    return ['Theo TT 23, học viên làm luận văn nghiên cứu tối thiểu mấy tháng?',
      'Theo TT 23, học viên thạc sĩ có thể bảo lưu khi nào?', 'Lộ trình học tập của em'];
  }
  if (lower.includes('tiến sĩ') || lower.includes('nghiên cứu sinh') || lower.includes('tiến độ')) {
    return ['Theo TT 18, nghiên cứu sinh báo cáo định kỳ mấy tháng một lần?',
      'Kế hoạch hỗ trợ của em là gì?', 'Em còn thiếu gì để bảo vệ?'];
  }
  return ['Em còn thiếu gì để được bảo vệ?', 'Theo TT 53, thời gian chuẩn đào tạo tiến sĩ là bao lâu?', 'Ôn tập quy chế'];
}

function renderFormattedText(text: string) {
  return text.split('\n').map((line, index) => {
    if (!line.trim()) return <div key={index} className="h-2" />;
    const content = line.replace(/^(###\s+|[-*]\s+)/, '').split(/(\*\*[^*]+\*\*)/g).map((part, position) =>
      part.startsWith('**') && part.endsWith('**') ? <strong key={position}>{part.slice(2, -2)}</strong> : part,
    );
    if (line.startsWith('### ')) {
      return <h4 key={index} className="mt-3 mb-1 text-sm font-semibold text-slate-900">{content}</h4>;
    }
    return <p key={index} className="my-1 break-words leading-relaxed text-slate-800">{/^[-*]\s/.test(line) ? '• ' : ''}{content}</p>;
  });
}

export function ChatMessageThread({
  composer,
  messages,
  loading,
  isConversationEmpty,
  activeSuggestedPrompts,
  copiedIndex,
  onSend,
  onDraft,
  onCopyCitation,
  onSelectCitation,
}: ChatMessageThreadProps) {
  const [more,setMore]=useState(false);
  const [topic,setTopic]=useState('');
  const suggestions = topic ? activeSuggestedPrompts.filter(p=>p.category===topic) : activeSuggestedPrompts;
  useEffect(()=>{
    if (!isConversationEmpty) { setTopic(''); setMore(false); }
    if (isConversationEmpty) { autoScrollPinnedRef.current=true; setShowScrollBtn(false); }
  },[isConversationEmpty]);
  const containerRef = useRef<HTMLDivElement>(null);
  const autoScrollPinnedRef = useRef(true);
  const [showScrollBtn, setShowScrollBtn] = useState(false);

  // Lắng nghe sự kiện người dùng chủ động lăn chuột hoặc vuốt chạm lên trên
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.deltaY < 0) {
      // Người dùng lăn chuột LÊN -> HỦY GHIM CUỘN NGAY LẬP TỨC
      autoScrollPinnedRef.current = false;
      setShowScrollBtn(true);
    }
  };

  const handleTouchStart = () => {
    // Khi chạm tay vào màn hình vuốt -> tạm thời bỏ ghim tự động
    autoScrollPinnedRef.current = false;
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const target = e.currentTarget;
    const distanceFromBottom = target.scrollHeight - target.scrollTop - target.clientHeight;

    // Nếu người dùng đã cuộn xuống sát đáy (< 30px) -> KÍCH HOẠT LẠI GHIM CUỘN TỰ ĐỘNG
    if (distanceFromBottom <= 30) {
      autoScrollPinnedRef.current = true;
      setShowScrollBtn(false);
    } else {
      setShowScrollBtn(true);
    }
  };

  // Khi có token stream hoặc tin nhắn mới: CHỈ CUỘN KHI NGƯỜI DÙNG ĐANG Ở ĐÁY
  useLayoutEffect(() => {
    if (isConversationEmpty && containerRef.current) containerRef.current.scrollTop = 0;
    else if (autoScrollPinnedRef.current && containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const handleScrollToBottomClick = () => {
    autoScrollPinnedRef.current = true;
    setShowScrollBtn(false);
    if (containerRef.current) {
      containerRef.current.scrollTo({
        top: containerRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  };

  // Lấy câu trả lời AI cuối cùng để sinh gợi ý đào sâu
  const lastAiMessage = [...messages].reverse().find((m) => m.role === 'ai' && m.text.length > 30);
  const followUpPrompts = lastAiMessage && !lastAiMessage.text.startsWith('**Chưa tìm được điều khoản') ? getContextualFollowUps(lastAiMessage.text) : [];

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      onWheel={handleWheel}
      onTouchStart={handleTouchStart}
      className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain bg-white px-4 py-5 sm:px-8 sm:py-6 space-y-6"
    >
      <div className="max-w-4xl mx-auto space-y-6" role="log" aria-label="Hội thoại học vụ" aria-live="polite" aria-relevant="additions text" aria-busy={loading}>
        {messages.map((m, i) => (
          <div
            key={i}
            className={`flex gap-2.5 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {m.role === 'ai' && (
              <div className="folio-index hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#9B743E]/50 bg-paper-raised text-[#7A5B31]">
                AI
              </div>
            )}

            <div className={`space-y-1.5 ${m.role === 'user' ? 'max-w-[75%]' : 'max-w-[88%]'}`}>
              <div
                className={`rounded-xl px-4 py-3 text-sm leading-6 [overflow-wrap:anywhere] ${
                  m.role === 'user'
                    ? 'bg-[#203A30] text-white rounded-tr-none'
                    : 'bg-paper-raised text-slate-900 border border-slate-300 rounded-tl-none'
                }`}
              >
                {m.role === 'user' ? (
                  <p className="font-medium whitespace-pre-wrap">{m.text}</p>
                ) : m.text === '' ? (
                  <div className="flex items-center gap-1.5 py-1">
                    {[0, 0.2, 0.4].map((delay, di) => (
                      <span
                        key={di}
                        style={{
                          display: 'inline-block',
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                           background: '#365D43',
                          animation: 'typingFade 1.2s infinite ease-in-out',
                          animationDelay: `${delay}s`,
                        }}
                      />
                    ))}
                    <style>{`
                      @keyframes typingFade {
                        0%, 80%, 100% { opacity: 0.35; }
                        40% { opacity: 1; }
                      }
                    `}</style>
                  </div>
                ) : (
                  <div className="prose prose-sm max-w-none text-slate-800">
                    {renderFormattedText(m.text)}
                  </div>
                )}

                {/* Khối Căn Cứ Điều Khoản Pháp Lý */}
                {m.citations && m.citations.length > 0 && (
                  <div className="mt-3.5 border-t border-slate-100 pt-3">
                    <span className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">
                      Nguồn đối chiếu
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {m.citations.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => onSelectCitation(c)}
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-md bg-paper-deep px-2.5 py-1 text-xs font-semibold text-slate-800 border border-slate-300 hover:border-[#9B743E] transition-colors cursor-pointer"
                        >
                          <span>{c.soHieu} · {c.dieuKhoan}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Thanh Thông Tin Dưới Tin Nhắn */}
              <div
                className={`flex items-center gap-3 px-2 text-xs text-slate-600 font-medium ${
                  m.role === 'user' ? 'justify-end' : 'justify-between'
                }`}
              >
                {m.time && <span>{m.time}</span>}
                {m.role === 'ai' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onCopyCitation(m.text, i)}
                      className="hover:text-blue-600 font-semibold cursor-pointer transition-colors"
                    >
                      {copiedIndex === i ? 'Đã sao chép' : 'Sao chép'}
                    </button>

                  </div>
                )}
              </div>
            </div>

            {m.role === 'user' && (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-white font-semibold text-xs shadow-md">
                Tôi
              </div>
            )}
          </div>
        ))}

        {isConversationEmpty && <section aria-label="Gợi ý hỏi Tutor" className="mx-auto max-w-[46rem] pb-2 sm:pt-2">
          <header className="mb-3 sm:mb-5">
            <h2 className="font-display text-[1.65rem] font-medium leading-tight text-brand-900 sm:text-[2.15rem]">Tra cứu học vụ</h2>
            <p className="mt-2 text-[13px] leading-relaxed text-slate-600 sm:text-sm">Khi hỏi về quy chế, hãy ghi rõ bậc học và khóa tuyển sinh.</p>
          </header>
          {composer}
          <div role="group" aria-label="Chủ đề câu hỏi" className="flex gap-5 border-b border-slate-300 sm:gap-7">
            {['','Thạc sĩ','Tiến sĩ'].map(label=><button type="button" key={label} aria-pressed={topic===label}
              className="min-h-11 border-b-2 border-transparent text-[13px] font-medium text-slate-600 hover:text-brand-700 aria-pressed:border-[#9b743e] aria-pressed:font-semibold aria-pressed:text-brand-800 sm:text-sm"
              onClick={()=>{setTopic(label); setMore(false);}}>{label||'Gợi ý'}</button>)}
          </div>
          <ul className="divide-y divide-slate-200 border-b border-slate-200">
            {suggestions.slice(0,more?undefined:4).map((prompt,idx)=><li key={prompt.query} className="flex items-center gap-1 hover:bg-paper-raised sm:gap-3">
              <button type="button" onClick={()=>onSend(prompt.query)} title={prompt.query}
                className="group flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 text-left sm:min-h-[3.7rem] sm:gap-5">
                <span className="hidden font-mono text-xs text-slate-600 sm:inline" aria-hidden="true">{String(idx+1).padStart(2,'0')}</span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-4">
                  <span className="text-xs font-medium text-[#765428] sm:w-32 sm:shrink-0">{prompt.category}</span>
                  <span className="text-[13px] font-medium text-slate-900 group-hover:text-brand-700 group-hover:underline sm:text-sm">{prompt.title}</span>
                </span>
                <ArrowUpRight size={17} aria-hidden="true" className="shrink-0 text-brand-600"/>
              </button>
              <button type="button" aria-label={'Soạn lại câu hỏi về '+prompt.title.toLowerCase()} title="Chỉnh câu hỏi trước khi gửi" onClick={()=>onDraft(prompt.query)}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-brand-100 hover:text-brand-800">
                <PencilLine size={17} aria-hidden="true"/>
              </button>
            </li>)}
          </ul>
          {suggestions.length>4 && <button className="mt-1 flex min-h-11 items-center gap-2 text-[13px] font-medium text-brand-700 hover:underline" aria-expanded={more} onClick={()=>setMore(!more)}>
            {more?'Thu gọn':'Xem thêm '+(suggestions.length-4)+' gợi ý'}<ChevronDown aria-hidden="true" size={16} className={more?'rotate-180':''}/>
          </button>}
        </section>}

        {/* Khối Gợi Ý Đào Sâu Thông Minh Theo Ngữ Cảnh Sau Khi AI Trả Lời */}
        {!loading && !isConversationEmpty && followUpPrompts.length > 0 && (
          <div className="pt-2 pb-1 border-t border-slate-200/60">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 mb-2">
              <span className="text-xs font-medium text-slate-600">Hỏi tiếp về nội dung này</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {followUpPrompts.map((fPrompt, fIdx) => (
                <button
                  key={fIdx}
                  type="button"
                  onClick={() => onSend(fPrompt)}
                  className="inline-flex items-center gap-1 rounded-md bg-paper-raised px-3 py-1.5 text-xs font-semibold text-slate-800 border border-slate-300 hover:border-[#9B743E] hover:bg-white transition-colors cursor-pointer"
                >
                  <CornerDownRight size={14} aria-hidden="true"/>
                  <span>{fPrompt}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Trạng Thái AI Đang Tìm Kiếm & Xử Lý */}
        {loading && (
          <div className="flex gap-3.5 justify-start animate-fade-in">
              <div className="folio-index hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#9B743E]/50 bg-paper-raised text-[#7A5B31]">
                AI
            </div>
            <div className="rounded-lg bg-white p-4 border border-slate-200 text-xs text-slate-600 space-y-2 shadow-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-800">Đang tra cứu…</span>
                <span className="flex gap-1 items-center">
                  <span className="h-2 w-2 rounded-full bg-blue-600 animate-pulse" style={{ animationDelay: '0ms' }} />
                  <span className="h-2 w-2 rounded-full bg-blue-600 animate-pulse" style={{ animationDelay: '200ms' }} />
                  <span className="h-2 w-2 rounded-full bg-blue-600 animate-pulse" style={{ animationDelay: '400ms' }} />
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Nút Nổi Thông Minh: Cuộn Xuống Tin Nhắn Mới Khi Người Dùng Đang Đọc Ở Trên */}
      {!isConversationEmpty && showScrollBtn && (
        <div className="sticky bottom-2 flex justify-center z-20 pointer-events-none">
          <button
            type="button"
            onClick={handleScrollToBottomClick}
            className="pointer-events-auto flex items-center gap-2 rounded-full bg-slate-900/90 hover:bg-slate-900 text-white text-xs font-semibold px-4 py-2 shadow-xl backdrop-blur-md transition-all hover:scale-105 cursor-pointer border border-white/20 animate-fade-in"
          >
            <ChevronDown aria-hidden="true" size={15}/>
            <span>Cuộn xuống câu trả lời mới</span>
          </button>
        </div>
      )}
    </div>
  );
}
