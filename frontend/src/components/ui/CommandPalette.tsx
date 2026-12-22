import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, Search, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ROLE_NAV } from '../../lib/roles';
import { searchKey } from '../../lib/search';

const keywords: Record<string,string> = {
  '/': 'bảng điều khiển học vụ',
  '/de-tai': 'nghiên cứu báo cáo tiến độ luận văn luận án',
  '/hoc-phan': 'bảng điểm tín chỉ đăng ký',
  '/hoi-dong': 'lịch bảo vệ phản biện',
  '/ho-so': 'lý lịch khoa học dự tuyển',
  '/nguoi-dung': 'tài khoản phân quyền',
  '/analytics-dashboard': 'thống kê báo cáo cảnh báo hỗ trợ',
  '/kiem-tra-dao-van': 'đạo văn',
  '/ai-tutor': 'trợ lý tra cứu quy chế thông tư ôn tập',
};

export function CommandPalette() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const modal = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query,setQuery] = useState('');
  const [selection,setSelection] = useState(0);
  const entries = user ? ROLE_NAV[user.vaiTro] : [];
  const words = searchKey(query).split(' ');
  const results = entries.filter(item => {
    const text = searchKey(item.label+' '+(keywords[item.to] || ''));
    return words.every(word => text.includes(word));
  });

  useEffect(() => {
    const dialog = modal.current;
    if (!user || !dialog) return;
    const open = () => {
      if (document.querySelector('dialog[open]')) return;
      setQuery('');
      setSelection(0);
      dialog.showModal();
      input.current?.focus();
    };
    const shortcuts = (event: KeyboardEvent) => {
      if (event.repeat || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      if (dialog.open) dialog.close();
      else open();
    };
    window.addEventListener('keydown', shortcuts);
    window.addEventListener('qldt:find-page', open);
    return () => {
      dialog.close();
      window.removeEventListener('keydown', shortcuts);
      window.removeEventListener('qldt:find-page', open);
    };
  }, [user?.maNd, user?.vaiTro]);

  useEffect(() => {
    if (modal.current?.open) modal.current.querySelector('[aria-selected="true"]')?.scrollIntoView({block:'nearest'});
  },[selection,query]);

  const go = (path:string) => {
    modal.current?.close();
    navigate(path);
  };
  if (!user) return null;
  return <dialog ref={modal} aria-label="Tìm kiếm và điều hướng nhanh"
    onClick={e=>{if (e.target===e.currentTarget) modal.current?.close();}}
    className="mx-auto mt-[10dvh] max-h-[80dvh] w-[min(92vw,34rem)] rounded-xl bg-paper-raised p-0 shadow-xl backdrop:bg-slate-950/60">
    <div>
      <header className="flex items-center gap-3 border-b border-slate-200 px-4">
        <Search size={20} aria-hidden="true" className="shrink-0 text-brand-700"/>
        <input ref={input} role="combobox" aria-label="Tìm phân hệ" aria-autocomplete="list" aria-expanded="true"
          aria-controls="pages" aria-activedescendant={results[selection] ? 'page-'+selection : undefined}
          value={query} onChange={e=>{setQuery(e.target.value); setSelection(0);}}
          onKeyDown={e=>{
            if (!results.length || e.nativeEvent.isComposing) return;
            if (e.key==='ArrowDown' || e.key==='ArrowUp') {
              e.preventDefault();
              setSelection(i=>(i+(e.key==='ArrowDown'?1:-1)+results.length)%results.length);
            }
            if (e.key==='Enter' && results[selection]) { e.preventDefault(); go(results[selection].to); }
          }}
          placeholder="Tìm phân hệ, chức năng…" className="my-2 min-h-11 w-full min-w-0 rounded bg-transparent px-1 text-base placeholder:text-slate-500"/>
        <button type="button" className="grid min-h-11 w-11 shrink-0 place-items-center rounded-lg hover:bg-paper-deep" onClick={()=>modal.current?.close()} aria-label="Đóng tìm kiếm"><X size={18}/></button>
      </header>
      {!results.length && <p role="status" className="p-6 text-sm text-slate-600">Không có phân hệ phù hợp. Hãy thử từ khóa khác.</p>}
      <ul role="listbox" id="pages" aria-label="Phân hệ của bạn" className="max-h-[50dvh] overflow-y-auto p-2 empty:hidden">
        {results.map(({to,label},index)=><li key={to} id={'page-'+index} role="option" aria-selected={index===selection}
          onMouseMove={()=>setSelection(index)} onClick={()=>go(to)}
          className="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-lg px-4 text-sm text-slate-800 aria-selected:bg-brand-800 aria-selected:text-white">
          {label}<ArrowUpRight aria-hidden="true" size={16}/>
        </li>)}
      </ul>
      <p className="hidden border-t border-slate-200 px-6 py-3 text-xs text-slate-600 sm:block">↑ ↓ Di chuyển　 Enter Mở trang　 Esc Đóng</p>
    </div>
  </dialog>;
}
