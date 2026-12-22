import { Wordmark } from '../components/layout/Wordmark';
import { Campus } from '../components/ui/Campus';
import { Mail, LockKeyhole, Eye, EyeOff, ArrowRight, ArrowLeft, LoaderCircle } from 'lucide-react';
import { FormEvent, useState, useEffect } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { isAxiosError } from 'axios';

export function LoginPage() {
  const { user, login, register, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [matKhau, setMatKhau] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [caps, setCaps] = useState(false);
  const [applying, setApplying] = useState(false);
  const [name, setName] = useState('');

  useEffect(()=>{document.title=(applying?'Dự tuyển':'Đăng nhập')+' · Sau đại học Cà Mau';},[applying]);
  if (user) return <Navigate to={user.vaiTro === 'HocVien' && !user.hocVien ? '/ho-so' : '/'} replace />;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (applying) {
        await register({ hoTen: name.trim(), email: email.trim(), matKhau });
        navigate('/ho-so', { replace: true });
        return;
      }
      await login(email.trim(), matKhau);
      const dest = (location.state as { from?: Location })?.from?.pathname ?? '/';
      navigate(dest, { replace: true });
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 401) {
        setError('Email hoặc mật khẩu không chính xác.');
      } else if (isAxiosError(err) && err.response?.data?.message) {
        const message = err.response.data.message;
        setError(Array.isArray(message) ? message.join('. ') : String(message));
      } else {
        setError('Không thể kết nối máy chủ hoặc thông tin xác thực không hợp lệ.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  const PasswordIcon = showPassword ? EyeOff : Eye;
  const busy = submitting || isLoading;
  return (
    <main aria-label="Màn hình đăng nhập hệ thống" className="entry-page">
      <div className="entry-sheet">
        <div className="entry-cover">
          <Wordmark />
          <div className="entry-art" aria-hidden="true">
            <svg viewBox="0 0 480 296" fill="none" className="entry-sun">
              <circle cx="240" cy="196" r="121" fill="#e7c482"/>
              {Array.from({length:18},(_,i)=><path key={i} d={'M104 '+(145+i*7)+'h272'} stroke="#1c3b33" strokeWidth={0.7+i*.24}/>)}
              {[146,151,176].map(r=><circle key={r} cx="240" cy="195" r={r} stroke="currentColor" strokeWidth=".7" strokeDasharray={r>160?'1 4':undefined}/>)}
            </svg>
            <Campus className="entry-building"/>
          </div>
          <div className="entry-imprint"><span>Học vụ</span><span>·</span><span>Nghiên cứu</span><span>·</span><span>Đào tạo</span></div>
        </div>
        <section className="entry-form">
          <div className="w-full">
            <h1 className="font-display text-[2rem] font-medium leading-tight text-brand-900 sm:text-[2.5rem]">
              {applying ? 'Đăng ký dự tuyển' : 'Đăng nhập'}
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {applying ? 'Dùng email bạn có thể truy cập để theo dõi hồ sơ.' : 'Dùng tài khoản học vụ hoặc tài khoản dự tuyển.'}
            </p>
          <form onSubmit={handleSubmit} aria-label={applying ? 'Tạo tài khoản dự tuyển' : 'Đăng nhập'} aria-busy={busy}
            className="mt-7 space-y-5 text-sm font-medium text-slate-800 sm:mt-9">
            {applying && <label className="block">Họ và tên
              <input autoComplete="name" minLength={2} maxLength={100} required value={name} onChange={event=>setName(event.target.value)}
                className="input-field mt-2 min-h-12 font-normal" />
            </label>}
            <div>
              <label htmlFor="email">Email đăng nhập</label>
              <div className="relative mt-2">
                <Mail className="pointer-events-none absolute left-4 top-3.5 text-slate-500" size={19} aria-hidden="true"/>
                <input id="email" type="email" required maxLength={100} autoComplete="username" value={email}
                  onChange={e=>setEmail(e.target.value)} className="input-field min-h-12 pl-12 text-base font-normal sm:text-sm" placeholder="ten@truong.edu.vn"/>
              </div>
            </div>
            <div>
              <label htmlFor="matKhau">Mật khẩu</label>
              <div className="relative mt-2">
                <LockKeyhole className="pointer-events-none absolute left-4 top-3.5 text-slate-500" size={19} aria-hidden="true"/>
                <input id="matKhau" type={showPassword ? 'text' : 'password'} required autoComplete={applying ? 'new-password' : 'current-password'}
                  minLength={applying ? 8 : undefined} value={matKhau} onChange={e=>setMatKhau(e.target.value)}
                  onKeyUp={event=>setCaps(event.getModifierState('CapsLock'))} onBlur={()=>setCaps(false)}
                  className="input-field min-h-12 px-12 text-base font-normal sm:text-sm" placeholder={applying ? 'Ít nhất 8 ký tự' : 'Nhập mật khẩu'}/>
                <button type="button" onClick={()=>setShowPassword(!showPassword)} aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-lg text-slate-600 hover:text-brand-900">
                  <PasswordIcon size={19} aria-hidden="true"/>
                </button>
              </div>
              {caps && <p role="status" className="mt-2 text-xs text-amber-800">Caps Lock đang bật.</p>}
            </div>
            {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
            <button type="submit" disabled={busy} className="btn-primary min-h-12 w-full">
              {submitting ? <>Đang xử lý…<LoaderCircle size={18} className="animate-spin" aria-hidden="true"/></> :
                <>{applying ? 'Tạo tài khoản dự tuyển' : 'Đăng nhập'} <ArrowRight size={18} aria-hidden="true"/></>}
            </button>
          </form>
          <div className="mt-7 border-t border-slate-200 pt-5 text-sm text-slate-600">
            {!applying && <p>Bạn muốn nộp hồ sơ sau đại học?</p>}
            <button type="button" className="inline-flex min-h-11 items-center gap-2 font-semibold text-brand-700 underline-offset-4 hover:underline" disabled={busy}
              onClick={()=>{setApplying(!applying); setError(null); setMatKhau(''); setShowPassword(false);}}>
              {applying ? <><ArrowLeft size={16} aria-hidden="true"/>Quay lại đăng nhập</> : <>Đăng ký tài khoản dự tuyển <ArrowRight size={16} aria-hidden="true"/></>}
            </button>
          </div>
        </div>
      </section>
      </div>
    </main>
  );
}
