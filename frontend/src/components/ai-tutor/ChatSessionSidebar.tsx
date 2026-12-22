import { Trash2 } from 'lucide-react';
import { searchKey } from '../../lib/search';
import { ChatSession } from '../../pages/AiTutorPage';

interface ChatSessionSidebarProps {
  state: 'waiting' | 'error' | 'ready';
  onRetry: () => void;
  sessions: ChatSession[];
  activeSessionId: string;
  historySearch: string;
  onSearchChange: (v: string) => void;
  onNewSession: () => void;
  onSelectSession: (id: string) => void;
  onDeleteSession: (id: string, e: React.MouseEvent) => void;
  onClearAll: () => void;
}

export function ChatSessionSidebar({
  state, onRetry, sessions,
  activeSessionId,
  historySearch,
  onSearchChange,
  onNewSession,
  onSelectSession,
  onDeleteSession,
  onClearAll,
}: ChatSessionSidebarProps) {
  const filtered=sessions.filter(s=>searchKey(s.title).includes(searchKey(historySearch)));
  return (
    <aside aria-label="Lịch sử trao đổi" className="flex max-h-[45%] w-full shrink-0 flex-col border-b border-slate-200 bg-[#f4f5f0] md:max-h-none md:w-72 md:border-b-0 md:border-r">
      <div className="p-4">
        <h2 className="mb-3 font-display text-xl font-medium">Lịch sử trao đổi</h2>
        <input type="search" aria-label="Tìm hội thoại" placeholder="Tìm hội thoại…" className="input-field" value={historySearch} onChange={e=>onSearchChange(e.target.value)}/>
      </div>
      {state==='waiting' && <p role="status" className="px-4 pb-3 text-sm">Đang tải lịch sử…</p>}
      {state==='error' && <div role="alert" className="px-4 pb-3 text-sm text-rose-900">Không tải được lịch sử. <button className="min-h-11 underline" onClick={onRetry}>Thử lại</button></div>}
      <ul className="min-h-0 flex-1 divide-y divide-slate-200 overflow-y-auto">
        {filtered.map(s=><li key={s.id} className={'flex items-center pl-1 hover:bg-white '+(activeSessionId===s.id?'border-l-[3px] border-brand-600 bg-white':'')}>
          <button type="button" aria-current={activeSessionId===s.id?true:undefined} className="min-w-0 flex-1 p-3 text-left focus-visible:-outline-offset-2" onClick={()=>onSelectSession(s.id)}>
            <span className="line-clamp-2 break-words text-[13px] font-medium leading-5 text-slate-900">{s.title}</span>
            <span className="mt-2 flex flex-wrap justify-between gap-1 text-xs text-slate-600"><span>{s.updatedAt||s.createdAt}</span><span>{s.messageCount} tin nhắn</span></span>
          </button>
          <button className="grid h-11 w-11 shrink-0 place-items-center rounded text-slate-600 hover:text-rose-800" aria-label={'Xóa hội thoại '+s.title} onClick={event=>onDeleteSession(s.id,event)}><Trash2 size={16} aria-hidden="true"/></button>
        </li>)}
        {state==='ready' && !filtered.length && <li className="px-5 py-3 text-[13px] leading-6 text-slate-600">
          {sessions.length?'Không tìm thấy hội thoại.':'Chưa có cuộc trao đổi nào. Câu hỏi đầu tiên của bạn sẽ xuất hiện ở đây.'}
        </li>}
      </ul>
      {!!sessions.length && <footer className="flex shrink-0 justify-between border-t border-slate-200 px-4 text-[13px]">
        <button className="min-h-11 font-medium text-brand-700" onClick={onNewSession}>Tạo mới</button>
        <button className="min-h-11 text-rose-800" onClick={onClearAll}>Xóa tất cả</button>
      </footer>}
    </aside>
  );
}
