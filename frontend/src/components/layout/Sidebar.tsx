import { Wordmark } from './Wordmark';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ROLE_LABEL, ROLE_NAV } from '../../lib/roles';

import { useLayoutEffect, useRef, useState } from 'react';
import { PanelTopClose, PanelTopOpen, LayoutDashboard, UsersRound, Search, LibraryBig, BookOpen, NotebookTabs, FileStack, ChartColumn, BookOpenCheck, GraduationCap, X, LogOut, ScanText, type LucideIcon } from 'lucide-react';

const icons: Record<string,LucideIcon> = {
  '/': LayoutDashboard, '/de-tai': FileStack, '/hoi-dong': GraduationCap,
  '/hoc-phan': LibraryBig, '/ho-so': NotebookTabs, '/nguoi-dung': UsersRound,
  '/analytics-dashboard': ChartColumn, '/kiem-tra-dao-van': ScanText, '/ai-tutor': BookOpenCheck,
};
interface SidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function Sidebar({ mobileOpen = false, onCloseMobile }: SidebarProps) {
  const { user, logout } = useAuth();
  const [compact, setCompact] = useState(() => {
    try { return localStorage.getItem('qldt.nav.compact') === '1'; }
    catch { return false; }
  });
  const toggle = () => {
    setCompact(!compact);
    try { localStorage.setItem('qldt.nav.compact', compact ? '0' : '1'); }
    catch { /* Preference remains in memory when storage is unavailable. */ }
  };
  const menu = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el=menu.current;
    if (!el || !mobileOpen) return;
    const opener = document.activeElement;
    el.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const wider = window.matchMedia('(min-width: 1024px)');
    const close = () => { if(wider.matches) onCloseMobile?.(); };
    wider.addEventListener('change',close);
    return () => {
      wider.removeEventListener('change',close);
      document.body.style.overflow = old;
      el.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({preventScroll:true});
    };
  },[mobileOpen]);
  if (!user) return null;
  const items = ROLE_NAV[user.vaiTro];

  const names:Record<string,string>={
    '/':'Tổng quan','/de-tai':'Đề tài','/hoi-dong':'Hội đồng','/hoc-phan':'Học phần',
    '/ho-so':'Hồ sơ','/nguoi-dung':'Người dùng','/analytics-dashboard':'Phân tích',
    '/kiem-tra-dao-van':'Đối sánh','/ai-tutor':'AI Tutor',
  };
  const Toggle = compact ? PanelTopOpen : PanelTopClose;
  const hint = compact ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng';
  const links=(mobile=false)=>items.map(item=>{
    const Icon=icons[item.to] || BookOpen;
    return <NavLink key={item.to} end={item.to==='/'} to={item.to} onClick={onCloseMobile}
      aria-label={item.label} title={item.label} className="registry-link">
      <Icon size={18} strokeWidth={1.7} aria-hidden="true"/>
      <span>{mobile?item.label:names[item.to]||item.label}</span>
    </NavLink>;
  });
  return <>
    <nav className={'registry-nav hidden lg:block'+(compact?' is-compact':'')} aria-label="Danh mục phân hệ quản lý">
      <div className="portal-width flex items-center">
        {links()}
        <button type="button" title={hint} aria-label={hint} onClick={toggle} className="ml-auto grid h-11 w-11 shrink-0 place-items-center text-white hover:bg-white/10">
          <Toggle size={18} aria-hidden="true"/>
        </button>
      </div>
    </nav>
    {mobileOpen && <dialog ref={menu} aria-label="Thanh điều hướng di động" onCancel={onCloseMobile}
      onClick={event=>{if(event.target===event.currentTarget && event.clientX>event.currentTarget.getBoundingClientRect().right)onCloseMobile?.()}}
      className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-80 max-w-[94%] flex-col bg-[#192F27] p-0 text-white backdrop:bg-slate-950/50 open:flex">
      <header className="flex min-h-[76px] items-center justify-between border-b border-white/20 px-4">
        <Wordmark />
        <button type="button" className="p-3" onClick={onCloseMobile} aria-label="Đóng menu điều hướng"><X size={20}/></button>
      </header>
      <nav aria-label="Danh mục phân hệ quản lý" className="drawer-nav min-h-0 flex-1 overflow-y-auto px-3 py-4">
        <button type="button" className="mb-3 flex min-h-11 w-full items-center gap-3 rounded-md border border-white/30 px-3 text-sm"
          onClick={()=>{ onCloseMobile?.(); requestAnimationFrame(()=>window.dispatchEvent(new Event('qldt:find-page'))); }}>
          <Search size={17} aria-hidden="true"/>Tìm nhanh
        </button>
        {links(true)}
      </nav>
      <footer className="flex items-center gap-3 border-t border-white/20 p-4">
        <div className="min-w-0 flex-1"><p className="truncate text-sm">{user.hoTen}</p><p className="text-xs text-[#dedbca]">{ROLE_LABEL[user.vaiTro]}</p></div>
        <button onClick={logout} aria-label="Đăng xuất trên mọi thiết bị" className="p-3"><LogOut size={18}/></button>
      </footer>
    </dialog>}
  </>;
}
