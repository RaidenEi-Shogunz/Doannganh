import { ReactNode, useState, useEffect, useRef } from 'react';
import { LogOut, Menu, Search } from 'lucide-react';
import { Wordmark } from './Wordmark';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { useAuth } from '../../context/AuthContext';
import { ROLE_LABEL } from '../../lib/roles';
import { ThongBao, VaiTro } from '../../lib/api';

import { AcademicStore, ACADEMIC_STATE_EVENT } from '../../lib/academicStore';
import { AVATAR_UPDATED_EVENT, useUploadedAvatar } from '../../lib/avatarService';

export interface NotificationItem {
  id: string;
  title: string;
  desc: string;
  time: string;
  type: 'info' | 'warning' | 'success' | 'alert';
  read: boolean;
  link?: string;
  roles?: VaiTro[];
}

function nhanThoiGian(iso: string): string {
  const moc = new Date(iso).getTime();
  if (Number.isNaN(moc)) return '';
  const phut = Math.floor((Date.now() - moc) / 60000);
  if (phut < 1) return 'Vừa xong';
  if (phut < 60) return `${phut} phút trước`;
  const gio = Math.floor(phut / 60);
  if (gio < 24) return `${gio} giờ trước`;
  const ngay = Math.floor(gio / 24);
  return ngay < 30 ? `${ngay} ngày trước` : new Date(iso).toLocaleDateString('vi-VN');
}

const KIEU_THEO_LOAI: Record<string, NotificationItem['type']> = {
  DeTai: 'info',
  DonHocVu: 'warning',
  TuyenSinh: 'info',
  HoiDong: 'success',
  BaiBao: 'success',
  HeThong: 'info',
};

function mapThongBao(tb: ThongBao): NotificationItem {
  return {
    id: tb.maTb,
    title: tb.tieuDe,
    desc: tb.noiDung,
    time: nhanThoiGian(tb.thoiGian),
    type: KIEU_THEO_LOAI[tb.loaiTb] || 'info',
    read: tb.daDoc,
    link: tb.duongDan,
  };
}

export function AppShell({ title, subtitle, auxiliary, children }: { title: string; subtitle?: string; auxiliary?: ReactNode; children: ReactNode }) {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const tutor = pathname==='/ai-tutor';
  const detail = pathname.startsWith('/de-tai/');
  useEffect(()=>{
    if(!window.location.hash) window.scrollTo({top:0,behavior:'instant'});
  },[pathname]);
  useEffect(()=>{document.title=(detail?'Hồ sơ đề tài':title)+' · Sau đại học Cà Mau';},[title,detail]);
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notificationFilter, setNotificationFilter] = useState<'all' | 'unread'>('all');
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentRole: VaiTro = user?.vaiTro || 'HocVien';

  const [avatarUrl, setAvatarUrl] = useState(user?.hocVien?.anhDaiDienUrl);
  const userAvatar = useUploadedAvatar(avatarUrl);
  useEffect(() => {
    setAvatarUrl(user?.hocVien?.anhDaiDienUrl);
    const updateAvatar = (event: Event) => {
      setAvatarUrl((event as CustomEvent<{ url?: string }>).detail?.url);
    };
    window.addEventListener(AVATAR_UPDATED_EVENT, updateAvatar);
    return () => window.removeEventListener(AVATAR_UPDATED_EVENT, updateAvatar);
  }, [user?.maNd, user?.hocVien?.anhDaiDienUrl]);

  const [notificationError, setNotificationError] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const taiThongBao = async () => {
    try {
      const list = await AcademicStore.fetchNotifications(30);
      setNotificationError(false);
      setNotifications(list.map(mapThongBao));
    } catch {
      setNotificationError(true);
    }
  };

  useEffect(() => {
    if (!user) return;
    taiThongBao();

    const controller = new AbortController();
    if (user) {
      void fetch('/api/v1/notification/stream', {
        headers: { 'X-QLDT-Client':'web' },
        signal: controller.signal,
      }).then(async (response) => {
        if (!response.ok || !response.body) return;
        const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
        let buffer = '';
        try {
          while (!controller.signal.aborted) {
            const { done, value } = await reader.read();
            if (done) break;
            const frames = (buffer + value).split('\n\n');
            buffer = frames.pop() || '';
            if (frames.some((frame) => frame.startsWith('data:'))) void taiThongBao();
          }
        } finally {
          reader.releaseLock();
        }
      }).catch(() => { /* periodic refresh also covers disconnected streams */ });
    }
    const refreshTimer = window.setInterval(taiThongBao, 60_000);
    window.addEventListener('focus', taiThongBao);

    const handleAcademicChange = (e: any) => {
      if (e?.detail?.topic === 'notification') return;
      taiThongBao();
    };
    window.addEventListener(ACADEMIC_STATE_EVENT, handleAcademicChange);
    return () => {
      window.removeEventListener(ACADEMIC_STATE_EVENT, handleAcademicChange);
      controller.abort();
      window.clearInterval(refreshTimer);
      window.removeEventListener('focus', taiThongBao);
    };
  }, [user?.maNd]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    };
    if (showNotifications) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showNotifications]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const displayedNotifications = notifications.filter((n) =>
    notificationFilter === 'unread' ? !n.read : true,
  );

  const markAllAsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    try {
      await AcademicStore.markAllNotificationsRead();
    } catch {
      taiThongBao();
    }
  };

  const markSingleAsRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    try {
      await AcademicStore.markNotificationRead(id);
    } catch {
      taiThongBao();
    }
  };

  const handleNotificationClick = (item: NotificationItem) => {
    if (!item.read) void markSingleAsRead(item.id);
    if (item.link) {
      setShowNotifications(false);
      navigate(item.link);
    }
  };

  return (
    <div id="app-root" className="app-canvas min-h-dvh">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-white focus:p-3">Đến nội dung chính</a>
      <header role="banner" className="portal-head">
        <div className="portal-width flex h-16 items-center justify-between gap-2 lg:h-[76px]">
          <div className="flex min-w-0 items-center gap-2">
            <button type="button" aria-label="Mở danh mục điều hướng" aria-expanded={mobileMenuOpen} onClick={()=>setMobileMenuOpen(true)}
              className="-ml-2 grid h-11 w-11 shrink-0 place-items-center text-brand-900 lg:hidden"><Menu size={22}/></button>
            <Link to="/" className="text-brand-900"><Wordmark/></Link>
          </div>
          <aside aria-label="Thông tin nhanh tài khoản" className="flex shrink-0 items-center gap-1 sm:gap-4">
            <button type="button" aria-label="Tìm nhanh trong hệ thống" title="Tìm nhanh (Ctrl + K)"
              onClick={()=>window.dispatchEvent(new Event('qldt:find-page'))}
              className="flex h-11 w-11 items-center justify-center gap-3 text-sm text-slate-700 hover:text-brand-900 sm:w-60 sm:justify-start sm:rounded-lg sm:border sm:border-slate-200 sm:bg-[#f6f7f4] sm:px-4">
              <Search aria-hidden="true" size={18}/><span className="hidden sm:inline">Tìm nhanh</span>
              <kbd className="ml-auto hidden text-xs text-slate-500 sm:inline">Ctrl K</kbd>
            </button>
            <div className="relative" ref={dropdownRef}
              onKeyDown={event=>{
                if(event.key==='Escape' && showNotifications){
                  setShowNotifications(false);
                  dropdownRef.current?.querySelector('button')?.focus();
                }
              }}
              onBlur={event=>{
                if(event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setShowNotifications(false);
              }}>
              <button
                type="button"
                onClick={() => setShowNotifications(!showNotifications)}
                className={`relative flex h-11 w-11 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                  showNotifications
                    ? 'border-blue-700 bg-blue-50 text-blue-800'
                    : 'text-slate-700 hover:bg-paper hover:text-slate-900'
                }`}
                aria-expanded={showNotifications}
                aria-label={`Thông báo học vụ (${unreadCount} chưa đọc)`}
                title={`Thông báo học vụ (${unreadCount} chưa đọc)`}
              >
                <svg aria-hidden="true" className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path strokeLinecap="round" strokeLinejoin="round" d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex min-w-[18px] h-[18px] px-1 items-center justify-center rounded-full bg-rose-500 text-xs font-semibold text-white shadow-xs border-2 border-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifications && (
                <section aria-label="Hộp thông báo" className="absolute right-0 z-50 mt-2.5 flex max-h-[calc(100dvh-6rem)] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border border-slate-300 bg-paper-raised shadow-xl">
                  <header className="shrink-0 border-b border-slate-200 px-4 pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <h2 className="font-display text-xl font-medium">Thông báo học vụ</h2>
                      {unreadCount>0 && <button type="button" onClick={markAllAsRead} className="min-h-11 text-xs font-semibold text-brand-700 hover:underline">Đánh dấu đã đọc hết</button>}
                    </div>
                    <div className="mt-1 flex gap-5 text-[13px] font-medium">
                      {(['all','unread'] as const).map(key=><button key={key} type="button" aria-pressed={notificationFilter===key}
                        onClick={()=>setNotificationFilter(key)}
                        className="min-h-11 border-b-2 border-transparent text-slate-600 aria-pressed:border-[#9b743e] aria-pressed:text-brand-800">
                        {key==='all'?'Tất cả ('+notifications.length+')':'Chưa đọc ('+unreadCount+')'}
                      </button>)}
                    </div>
                  </header>
                  {notificationError && <p role="alert" className="p-4 text-sm text-rose-800">Chưa cập nhật được thông báo. Hãy chọn “Làm mới” để thử lại.</p>}
                  <ul className="min-h-0 divide-y divide-slate-200 overflow-y-auto text-sm">
                    {displayedNotifications.map(n=><li key={n.id} className="flex flex-col items-start bg-paper-raised">
                      <button type="button" disabled={n.read && !n.link} onClick={()=>handleNotificationClick(n)}
                        className="group w-full space-y-1 px-4 py-3 text-left enabled:hover:bg-white focus-visible:outline-offset-[-3px]">
                        <span className="flex items-start justify-between gap-3">
                          <span className={n.read?'break-words text-slate-700':'break-words font-semibold text-brand-900'}>
                            {!n.read && <><span className="mr-2 inline-block h-2 w-2 rounded-full bg-amber-600" aria-hidden="true"/><span className="sr-only">Chưa đọc. </span></>}
                            {n.title}
                          </span>
                          <span className="shrink-0 text-xs text-slate-600">{n.time}</span>
                        </span>
                        <span className="block break-words text-[13px] leading-relaxed text-slate-600">{n.desc}</span>
                        {n.link && <span className="block text-xs font-semibold text-brand-700 group-hover:underline">Xem chi tiết →</span>}
                      </button>
                      {!n.read && n.link && <button type="button" onClick={()=>markSingleAsRead(n.id)}
                        className="min-h-11 px-4 text-xs text-slate-700 underline underline-offset-4">Đánh dấu đã đọc</button>}
                    </li>)}
                    {!notificationError && !displayedNotifications.length && <li className="px-4 py-10 text-center text-sm text-slate-600">
                      {notificationFilter==='unread'?'Đã đọc hết thông báo.':'Chưa có thông báo.'}
                    </li>}
                  </ul>
                  <footer className="flex shrink-0 justify-between border-t border-slate-200 px-4 text-[13px] font-medium text-brand-700">
                    <button type="button" className="min-h-11 hover:underline" onClick={taiThongBao}>Làm mới</button>
                    <button type="button" className="min-h-11 hover:underline" onClick={()=>{
                      setShowNotifications(false);
                      dropdownRef.current?.querySelector('button')?.focus();
                    }}>Đóng</button>
                  </footer>
                </section>
              )}
            </div>

            {user && (
              <figure className="hidden items-center gap-3 border-l border-slate-200 pl-5 lg:flex">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-900 text-sm font-semibold text-white ring-2 ring-white">
                  {userAvatar ? (
                    <img src={userAvatar} alt={user.hoTen} className="h-full w-full object-cover" />
                  ) : (
                    user.hoTen.trim().split(/\s+/).slice(-2).map(part=>part.charAt(0)).join('')
                  )}
                </div>
                <figcaption className="max-w-[200px] truncate text-left">
                  <span className="block truncate text-sm font-semibold text-slate-900">{user.hoTen}</span>
                  <span className="block text-xs text-slate-600">{ROLE_LABEL[currentRole]}</span>
                </figcaption>
              </figure>
            )}

            <button type="button" aria-label="Đăng xuất trên mọi thiết bị" title="Đăng xuất trên mọi thiết bị"
              onClick={logout} className="hidden h-11 w-11 place-items-center rounded-md text-slate-600 hover:bg-paper lg:grid"><LogOut size={17}/></button>
          </aside>
        </div>
      </header>
      <Sidebar mobileOpen={mobileMenuOpen} onCloseMobile={() => setMobileMenuOpen(false)} />
      <main id="main-content" tabIndex={-1} className={'portal-width work-area focus:outline-none'+(tutor?' tutor-page':'')+(detail?' topic-page':'')}>
        <div className={tutor?'sr-only':'page-heading'}>
          {detail && <Link className="mb-3 inline-block text-sm font-medium text-brand-700 hover:underline" to="/de-tai">← Danh sách đề tài</Link>}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2"><h1>{title}</h1>{auxiliary}</div>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {children}
      </main>
    </div>
  );
}
