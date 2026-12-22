import { Send } from 'lucide-react';
import { FormEvent, RefObject } from 'react';

interface SuggestedPrompt {
  icon: string;
  category: string;
  title: string;
  query: string;
}

interface ChatInputBarProps {
  input: string;
  loading: boolean;
  isConversationEmpty: boolean;
  activeSuggestedPrompts: SuggestedPrompt[];
  textareaRef: RefObject<HTMLTextAreaElement>;
  onInputChange: (v: string) => void;
  onSubmit: (e: FormEvent) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onQuickSend: (query: string) => void;
}

export function ChatInputBar({
  input,
  loading,
  isConversationEmpty,
  activeSuggestedPrompts,
  textareaRef,
  onInputChange,
  onSubmit,
  onKeyDown,
  onQuickSend,
}: ChatInputBarProps) {
  return (
    <footer className={isConversationEmpty?'mb-4 sm:mb-6':'shrink-0 border-t border-slate-200 bg-white p-3 sm:px-6 sm:py-4'}>
      <div className="max-w-[46rem] mx-auto space-y-2.5">

        {!isConversationEmpty && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none text-xs">
            <span className="folio-index shrink-0">HỎI NHANH</span>
            {activeSuggestedPrompts.slice(0, 4).map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onQuickSend(p.query)}
                className="min-h-10 shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-800 hover:border-[#9B743E] transition-colors cursor-pointer"
              >
                {p.icon} {p.title}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={onSubmit}
          className="relative flex items-end gap-2 rounded-lg border border-[#97aea2] bg-[#f8faf8] p-2 focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-100"
        >
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => {
              onInputChange(e.target.value);
              e.target.style.height = 'auto';
              e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
            }}
            onKeyDown={onKeyDown}
            rows={isConversationEmpty?2:1}
            aria-describedby="tutor-keys"
            placeholder={isConversationEmpty?"Nhập câu hỏi của bạn…":"Hỏi tiếp…"}
            className="min-w-0 flex-1 bg-transparent px-2 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none resize-none max-h-32"
            aria-label="Nhập câu hỏi"
          />

          <button
            type="submit"
            aria-label="Gửi câu hỏi" disabled={!input.trim() || loading}
            className="btn-primary py-2 px-5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-60 disabled:cursor-not-allowed shrink-0"
          >
            <span className="hidden sm:inline">{loading ? 'Đang tra cứu…' : 'Gửi'}</span>
            <Send size={16} aria-hidden="true"/>
          </button>
        </form>

        <div className="flex flex-wrap justify-between gap-1 text-xs text-slate-600">
          <p id="tutor-keys">Enter để gửi · Shift + Enter để xuống dòng</p>
          <p className="hidden lg:block">Đối chiếu nguồn trước khi áp dụng.</p>
        </div>
      </div>
    </footer>
  );
}
