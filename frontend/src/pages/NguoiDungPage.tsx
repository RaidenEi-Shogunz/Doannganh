import { ShieldCheck as PortalShieldCheck } from 'lucide-react';
import { searchKey } from '../lib/search';
import { AcademicHistory } from '../components/AcademicHistory';
import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '../components/layout/AppShell';
import { ROLE_LABEL } from '../lib/roles';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import {
  userApi,
  ExtendedUser as ApiExtendedUser,
  CreateUserPayload,
  NhatKyThaoTac,
  VaiTro,
} from '../lib/api';

import { UserStatsCards } from '../components/nguoi-dung/UserStatsCards';
import { UserAccountsTable } from '../components/nguoi-dung/UserAccountsTable';
import { AuditLogTable } from '../components/nguoi-dung/AuditLogTable';
import { UserDetailModal } from '../components/nguoi-dung/UserDetailModal';
import { EditUserModal } from '../components/nguoi-dung/EditUserModal';
import { accountCsv } from '../lib/account-csv';
import { AccountActionModal, PasswordHandover, type AccountAction } from '../components/nguoi-dung/ResetPasswordModal';
import { AddUserModal } from '../components/nguoi-dung/AddUserModal';
import { ImportUsersModal } from '../components/nguoi-dung/ImportUsersModal';
import { BroadcastModal } from '../components/nguoi-dung/BroadcastModal';

export type ExtendedUser = ApiExtendedUser;

export interface AuditLogItem {
  id: string;
  timestamp: string;
  user: string;
  role: string;
  action: string;
  ipAddress: string;
  status: 'Success' | 'Warning' | 'Info';
}

function mapNhatKy(log: NhatKyThaoTac): AuditLogItem {
  return {
    id: log.maLog,
    timestamp: new Date(log.thoiGian).toLocaleString('vi-VN'),
    user: log.hoTen,
    role: log.vaiTro,
    action: log.hanhDong,
    ipAddress: log.diaChiIp || '—',
    status: log.ketQua,
  };
}

export function NguoiDungPage() {
  const { user } = useAuth();
  const [users, setUsers] = useState<ExtendedUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'accounts' | 'audit-log'>('accounts');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'HocVien' | 'GiangVien' | 'Admin'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Active' | 'Graduated' | 'Locked'>('ALL');

  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showBroadcastModal, setShowBroadcastModal] = useState(false);
  const [selectedUserForDetail, setSelectedUserForDetail] = useState<ExtendedUser | null>(null);
  const [selectedUserForEdit, setSelectedUserForEdit] = useState<ExtendedUser | null>(null);
  const [target,setTarget] = useState<AccountAction | null>(null);
  const [handover,setHandover] = useState<{email:string; password:string} | null>(null);
  const [notice,setNotice] = useState('');

  const isAdmin = user?.vaiTro === 'Admin';

  const taiDuLieu = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setLoadError(null);
    try {
      const [usersRes, logsRes] = await Promise.all([userApi.list(), userApi.nhatKy(150)]);
      setUsers(usersRes.data || []);
      setAuditLogs((logsRes.data || []).map(mapNhatKy));
    } catch (err: any) {
      setUsers([]);
      setAuditLogs([]);
      setLoadError(
        err?.response?.data?.message ||
          'Không tải được danh sách người dùng từ máy chủ. Vui lòng kiểm tra kết nối và thử lại.',
      );
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    taiDuLieu();
  }, [taiDuLieu]);

  if (user?.vaiTro !== 'Admin') {
    return (
      <AppShell
        title="Quản lý Người dùng & Phân quyền"
        subtitle="Phân hệ dành riêng cho Quản trị viên Phòng Đào tạo Sau Đại học"
      >
        <div className="card text-center py-12 space-y-4 max-w-lg mx-auto">
          <PortalShieldCheck size={26} aria-hidden="true" className="shrink-0 text-brand-700"/>
          <h3 className="font-sans text-lg font-semibold text-slate-900">Giới hạn truy cập</h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            Tài khoản của bạn (<strong className="text-slate-800">{user?.hoTen}</strong> - Vai trò:{' '}
            <strong>{user ? ROLE_LABEL[user.vaiTro] : ''}</strong>) không có quyền quản trị danh sách người dùng toàn trường.
          </p>
          <div className="pt-2">
            <Link to="/" className="btn-primary py-2 px-5 text-xs inline-block">
              Quay lại Bảng điều khiển
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  const handleAddUser = async (payload: CreateUserPayload) => {
    const { data } = await userApi.create(payload);
    setShowAddModal(false);
    if (data.matKhauKhoiTao) setHandover({ email:data.email, password:data.matKhauKhoiTao });
    setNotice('Đã tạo tài khoản cho ' + data.hoTen + '.');
    await taiDuLieu();
  };

  const confirmAction = async () => {
    if (!target) return;
    const {user: account, action} = target;
    if (action === 'reset') {
      const {data} = await userApi.resetPassword(account.maNd);
      if (data.matKhauKhoiTao) setHandover({ email:account.email, password:data.matKhauKhoiTao });
      setNotice(data.message);
    } else {
      await userApi.setAccess(account.maNd, action==='lock'?'Locked':'Active');
      setNotice((action==='lock'?'Đã khóa':'Đã mở khóa')+' tài khoản của '+account.hoTen+'.');
    }
    setTarget(null);
    await taiDuLieu();
  };

  const handleSaveEdit = async (edited: ExtendedUser) => {
    const previous = selectedUserForEdit;
    if (!previous) return;
    const payload = {
      hoTen: edited.hoTen, email: edited.email, sdt: edited.soDienThoai,
      mshv: edited.mshv, trinhDo: edited.trinhDo, khoaHoc: edited.khoaHoc,
      hocHam: edited.hocHam, hocVi: edited.hocVi, chuyenMon: edited.khoa,
    };
    const original = {...previous, sdt:previous.soDienThoai, chuyenMon:previous.khoa};
    const changes = Object.fromEntries(Object.entries(payload).filter(([key,value]) =>
      value !== original[key as keyof typeof original]));
    if (Object.keys(changes).length) {
      await userApi.update(edited.maNd,changes);
      setNotice('Đã lưu hồ sơ của ' + edited.hoTen + '.');
    }
    setSelectedUserForEdit(null);
    await taiDuLieu();
  };

  const handleImportUsers = async (danhSach: CreateUserPayload[]) => {
    try {
      const res = await userApi.import(danhSach);
      const { thanhCong, thatBai, loi } = res.data;
      alert(
        `Đã nhập ${thanhCong} tài khoản, ${thatBai} dòng lỗi. Dùng thao tác đặt lại mật khẩu để cấp quyền đăng nhập cho tài khoản nhập mới.` +
          (loi.length ? `\n\nChi tiết lỗi:\n${loi.map((l) => `Dòng ${l.dong} (${l.email}): ${l.lyDo}`).join('\n')}` : ''),
      );
      setShowImportModal(false);
      await taiDuLieu();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Không nhập khẩu được danh sách tài khoản.');
    }
  };

  const handleSendBroadcast = async (data: { title: string; message: string; target: 'ALL' | 'HocVien' | 'GiangVien' }) => {
    const {data: result} = await userApi.broadcast({
      tieuDe: data.title, noiDung: data.message, doiTuong: data.target,
    });
    setNotice('Đã lưu thông báo cho '+result.soNguoiNhan+' người nhận. '+(result.thatBai ? result.thatBai+' lượt gửi lỗi.' : ''));
    setShowBroadcastModal(false);
    await taiDuLieu();
  };

  const handleExportCSV = () => {
    const csv = accountCsv([
      ['Mã ND', 'Họ và tên', 'Email', 'SĐT', 'Vai trò', 'Đăng nhập', 'Đã tốt nghiệp', 'MSHV / Học vị', 'Chuyên ngành / Đơn vị'],
      ...filteredUsers.map(u => [u.maNd, u.hoTen, u.email, u.soDienThoai || '', ROLE_LABEL[u.vaiTro],
        u.trangThai === 'Locked'?'Đã khóa':'Hoạt động', u.daTotNghiep?'Có':'',
        u.vaiTro === 'HocVien' ? u.mshv || '' : u.hocVi || '', u.chuyenNganh || u.khoa || '']),
    ]);
    const link = document.createElement('a');
    const url = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    link.href = url;
    link.download = 'Danh_sach_tai_khoan.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  };

  const recipients = users.filter(u=>u.trangThai==='Active');
  const totalUsers = users.length;
  const totalNCS = users.filter((u) => u.vaiTro === 'HocVien' && u.trinhDo === 'TienSi').length;
  const totalLecturers = users.filter((u) => u.vaiTro === 'GiangVien').length;
  const totalAdmins = users.filter((u) => u.vaiTro === 'Admin').length;

  const filteredUsers = users.filter((u) => {
    const matchSearch = searchKey([u.hoTen,u.email,u.mshv,u.chuyenNganh].join(' ')).includes(searchKey(search));
    const matchRole = roleFilter === 'ALL' || u.vaiTro === roleFilter;
    const matchStatus = statusFilter === 'Graduated' ? u.daTotNghiep : statusFilter === 'ALL' || u.trangThai === statusFilter;
    return matchSearch && matchRole && matchStatus;
  });

  return (
    <AppShell
      title="Quản lý người dùng"
      subtitle="Tài khoản, phân quyền và lịch sử thao tác"
    >

      {notice && <div role="status" className="mb-4 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-900">
        {notice}<button className="min-h-11 px-2 underline" onClick={()=>setNotice('')}>Đóng</button>
      </div>}
      {loadError && (
        <div role="alert" className="mb-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-700">
          {loadError}
          <button type="button" onClick={taiDuLieu} className="ml-3 underline font-semibold cursor-pointer">
            Thử lại
          </button>
        </div>
      )}

      <UserStatsCards
        totalUsers={totalUsers}
        totalNCS={totalNCS}
        totalLecturers={totalLecturers}
        totalAdmins={totalAdmins}
      />

      <AcademicHistory />
      <div className="section-tabs" role="group" aria-label="Quản lý tài khoản">
        <button type="button" onClick={()=>setActiveTab('accounts')} aria-pressed={activeTab==='accounts'}>Tài khoản ({users.length})</button>
        <button type="button" onClick={()=>setActiveTab('audit-log')} aria-pressed={activeTab==='audit-log'}>Nhật ký thao tác ({auditLogs.length})</button>
      </div>

      {activeTab === 'accounts' ? (
        <UserAccountsTable
          users={users}
          filteredUsers={filteredUsers}
          search={search}
          roleFilter={roleFilter}
          statusFilter={statusFilter}
          loading={loading}
          onSearchChange={setSearch}
          onRoleFilterChange={setRoleFilter}
          onStatusFilterChange={setStatusFilter}
          onOpenBroadcast={() => setShowBroadcastModal(true)}
          onOpenImport={() => setShowImportModal(true)}
          onExportCSV={handleExportCSV}
          onOpenAddModal={() => setShowAddModal(true)}
          onSelectDetail={(u) => setSelectedUserForDetail(u)}
          onSelectEdit={(u) => setSelectedUserForEdit(u)}
          currentId={user.maNd}
          onSelectResetPass={u => setTarget({user:u,action:'reset'})}
          onToggleStatus={u => setTarget({user:u,action:u.trangThai==='Active'?'lock':'unlock'})}
        />
      ) : (
        <AuditLogTable
          auditLogs={auditLogs}
          onExportLogs={() => {
            const blob = new Blob([JSON.stringify(auditLogs, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Nhat_Ky_Thao_Tac_${new Date().toISOString().split('T')[0]}.json`;
            a.click();
            URL.revokeObjectURL(url);
          }}
        />
      )}

      {selectedUserForDetail && (
        <UserDetailModal
          user={selectedUserForDetail}
          onClose={() => setSelectedUserForDetail(null)}
        />
      )}

      {selectedUserForEdit && (
        <EditUserModal
          user={selectedUserForEdit}
          onSave={handleSaveEdit}
          onClose={() => setSelectedUserForEdit(null)}
        />
      )}

      {target && <AccountActionModal target={target} onConfirm={confirmAction} onClose={()=>setTarget(null)} />}
      {handover && <PasswordHandover {...handover} onClose={()=>setHandover(null)} />}
      {showAddModal && (
        <AddUserModal
          onAdd={handleAddUser}
          onClose={() => setShowAddModal(false)}
        />
      )}

      {showImportModal && (
        <ImportUsersModal
          onImport={handleImportUsers}
          onClose={() => setShowImportModal(false)}
        />
      )}

      {showBroadcastModal && (
        <BroadcastModal
          counts={{ALL:recipients.length,HocVien:recipients.filter(u=>u.vaiTro==='HocVien').length,GiangVien:recipients.filter(u=>u.vaiTro==='GiangVien').length}}
          onSend={handleSendBroadcast}
          onClose={() => setShowBroadcastModal(false)}
        />
      )}
    </AppShell>
  );
}
