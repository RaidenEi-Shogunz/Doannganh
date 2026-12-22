import { createContext, ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { isAxiosError } from 'axios';
import { authApi, CurrentUser, VaiTro } from '../lib/api';

interface AuthContextValue {
  user: CurrentUser | null;
  isLoading: boolean;
  login: (email: string, matKhau: string) => Promise<void>;
  register: (data: { hoTen: string; email: string; matKhau: string; vaiTro?: VaiTro }) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const tabs = useRef<BroadcastChannel | null>(null);
  const [problem,setProblem]=useState('');
  const [retry,setRetry]=useState(0);
  useEffect(() => {
    // The former browser client persisted both the bearer token and profile.
    try {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('user');
    } catch { /* Storage may be disabled. The portal only uses the session cookie. */ }
    let active = true;
    setIsLoading(true);
    setProblem('');
    void authApi.me().then(({data}) => {
      if(active) persist(data);
    }).catch((err:unknown) => {
      if (!active) return;
      setUser(null);
      if (!isAxiosError(err) || err.response?.status!==401) setProblem('Chưa thể xác nhận phiên đăng nhập. Kiểm tra kết nối rồi thử lại.');
    }).finally(() => { if (active) setIsLoading(false); });
    const channel = typeof BroadcastChannel==='function' ? new BroadcastChannel('qldt-account') : null;
    tabs.current = channel;
    if (channel) channel.onmessage = () => window.location.reload();
    return () => { active = false; channel?.close(); tabs.current = null; };
  }, [retry]);

  function notifyTabs() {
    // Reuse the receiving channel so the tab that initiated the change won't reload itself.
    tabs.current?.postMessage('changed');
  }

  function persist(profile: CurrentUser) {
    const cleanedUser = {
      ...profile,
      hoTen: profile.hoTen.replace(/\s*\((NCS|Admin|GV)\)\s*$/i, '').trim(),
    };
    setUser(cleanedUser);
  }

  async function login(email: string, matKhau: string) {
    const { data } = await authApi.login(email.trim(), matKhau);
    persist(data.user);
    notifyTabs();
  }

  async function register(payload: { hoTen: string; email: string; matKhau: string; vaiTro?: VaiTro }) {
    const { data } = await authApi.register(payload);
    persist(data.user);
    notifyTabs();
  }

  async function logout() {
    try {
      await authApi.logout();
    } catch(err) {
      if (!isAxiosError(err) || err.response?.status!==401) {
        setProblem('Chưa thể kết thúc phiên trên máy chủ. Vui lòng thử đăng xuất lại.');
        return;
      }
    }
    notifyTabs();
    window.location.replace('/dang-nhap');
  }

  if (problem) return <main className="mx-auto my-16 max-w-md space-y-4 rounded-xl bg-paper-raised p-6">
    <p role="alert">{problem}</p>
    <button className="btn-primary" onClick={()=>user?void logout():setRetry(v=>v+1)}>Thử lại</button>
  </main>;
  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải được gọi bên trong <AuthProvider>');
  return ctx;
}
