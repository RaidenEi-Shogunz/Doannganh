import { Plus, Download, Upload, Send, Eye, PencilLine, KeyRound, LockKeyhole, LockOpen } from 'lucide-react';
import { ExtendedUser } from '../../pages/NguoiDungPage';
import { ROLE_LABEL } from '../../lib/roles';


interface UserAccountsTableProps {
  users: ExtendedUser[];
  filteredUsers: ExtendedUser[];
  search: string;
  roleFilter: 'ALL' | 'HocVien' | 'GiangVien' | 'Admin';
  statusFilter: 'ALL' | 'Active' | 'Graduated' | 'Locked';
  loading: boolean;
  onSearchChange: (v: string) => void;
  onRoleFilterChange: (r: 'ALL' | 'HocVien' | 'GiangVien' | 'Admin') => void;
  onStatusFilterChange: (s: 'ALL' | 'Active' | 'Graduated' | 'Locked') => void;
  onOpenBroadcast: () => void;
  onOpenImport: () => void;
  onExportCSV: () => void;
  onOpenAddModal: () => void;
  onSelectDetail: (u: ExtendedUser) => void;
  onSelectEdit: (u: ExtendedUser) => void;
  onSelectResetPass: (u: ExtendedUser) => void;
  currentId: string;
  onToggleStatus: (user: ExtendedUser) => void;
}

export function UserAccountsTable({
  filteredUsers,
  search,
  roleFilter,
  statusFilter,
  loading,
  onSearchChange,
  onRoleFilterChange,
  onStatusFilterChange,
  onOpenBroadcast,
  onOpenImport,
  onExportCSV,
  onOpenAddModal,
  onSelectDetail,
  onSelectEdit,
  onSelectResetPass,
  currentId,
  onToggleStatus,
}: UserAccountsTableProps) {
  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap gap-2">
          <input type="search" value={search} onChange={e=>onSearchChange(e.target.value)} placeholder="Họ tên, email, mã số…"
            className="input-field min-w-0 basis-full sm:min-w-52 sm:flex-1" aria-label="Tìm kiếm người dùng"/>
          <select aria-label="Vai trò" className="input-field min-w-0 flex-1 px-2 sm:max-w-44"
            value={roleFilter} onChange={e=>onRoleFilterChange(e.target.value as typeof roleFilter)}>
            <option value="ALL">Tất cả vai trò</option><option value="HocVien">Học viên</option>
            <option value="GiangVien">Giảng viên</option><option value="Admin">Quản trị</option>
          </select>
          <select aria-label="Trạng thái tài khoản" className="input-field min-w-0 flex-1 px-2 sm:max-w-44"
            value={statusFilter} onChange={e=>onStatusFilterChange(e.target.value as typeof statusFilter)}>
            <option value="ALL">Mọi trạng thái</option><option value="Active">Đang hoạt động</option>
            <option value="Graduated">Đã tốt nghiệp</option><option value="Locked">Đang khóa</option>
          </select>
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
          <button className="btn-secondary px-3 text-[13px]" onClick={onOpenBroadcast}><Send aria-hidden="true" size={15}/>Thông báo</button>
          <button className="btn-secondary px-3 text-[13px]" onClick={onOpenImport}><Upload aria-hidden="true" size={15}/>Nhập tệp</button>
          <button className="btn-secondary px-3 text-[13px]" onClick={onExportCSV} disabled={loading || !filteredUsers.length}><Download aria-hidden="true" size={15}/>Xuất CSV</button>
          <button className="btn-primary px-3 text-[13px]" onClick={onOpenAddModal}><Plus aria-hidden="true" size={16}/>Tạo người dùng</button>
        </div>
      </div>
      {(search || roleFilter!=='ALL' || statusFilter!=='ALL') && <div className="mb-3 flex items-center gap-4 text-sm">
        <p role="status">{filteredUsers.length} kết quả</p>
        <button className="min-h-11 font-medium text-brand-700 underline" type="button" onClick={()=>{onSearchChange('');onRoleFilterChange('ALL');onStatusFilterChange('ALL');}}>Xóa bộ lọc</button>
      </div>}
      {loading ? (
        <div className="card text-center py-10">
          <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <p className="mt-2 text-xs font-semibold text-slate-500">Đang tải danh sách người dùng...</p>
        </div>
      ) : (
        <div className="sheet">
          <div className="overflow-x-auto" role="region" aria-label="Danh sách tài khoản" tabIndex={0}>
            <table className="account-list w-full text-left text-[13px]">
              <thead className="border-b border-slate-200 bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3.5">Tài khoản</th>
                  <th className="px-4 py-3.5">Liên hệ</th>
                  <th className="px-4 py-3.5">Vai trò</th>
                  <th className="px-4 py-3.5">Chuyên ngành, đơn vị</th>
                  <th className="px-4 py-3.5">Trạng thái</th>
                  <th className="px-4 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => (
                  <tr key={u.maNd} className="transition-colors hover:bg-slate-50/80">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="relative h-9 w-9 shrink-0 rounded-full overflow-hidden bg-blue-100 flex items-center justify-center font-semibold text-blue-700 text-xs border border-blue-200">
                          {u.hoTen.trim().split(/\s+/).slice(-2).map(w=>w[0]).join('')}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900 text-sm flex items-center gap-1.5">
                            {u.hoTen}

                          </p>
                          <p className="text-xs text-slate-400 font-mono">
                            {u.mshv ? `MSHV: ${u.mshv}` : `Mã ND: ${u.maNd}`}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <p className="font-mono text-slate-800">{u.email}</p>
                      <p className="text-xs text-slate-400">{u.soDienThoai || 'Chưa cập nhật SĐT'}</p>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="space-y-1">
                        <span
                          className="font-medium text-slate-800"
                        >
                          {u.vaiTro === 'HocVien'
                            ? u.trinhDo === 'TienSi'
                              ? 'Nghiên cứu sinh'
                              : u.trinhDo==='ThacSi'?'Học viên thạc sĩ':'Học viên'
                            : ROLE_LABEL[u.vaiTro]}
                        </span>
                        {u.vaiTro === 'GiangVien' && (
                          <p className="text-xs font-semibold text-slate-500">
                            {u.hocHam ? `${u.hocHam} · ` : ''}{u.hocVi}
                          </p>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      {u.vaiTro === 'HocVien' ? (
                        <div>
                          <p className="font-semibold text-slate-800">{u.chuyenNganh || 'Chưa cập nhật'}</p>
                          <p className="text-xs text-slate-400">{u.khoaHoc} · GVHD: {u.gvhd || 'Đang phân công'}</p>
                        </div>
                      ) : u.vaiTro === 'GiangVien' ? (
                        <div>
                          <p className="font-semibold text-slate-800">{u.khoa || 'Chưa cập nhật'}</p>
                          <p className="text-xs text-indigo-600 font-semibold">
                            Hướng dẫn: {u.ncsDangHuongDan ?? '—'} / {u.hanMucToiDa ?? '—'} NCS
                          </p>
                        </div>
                      ) : (
                        <p className="font-semibold text-slate-700">{u.khoa || 'Chưa cập nhật'}</p>
                      )}
                    </td>

                    <td className="px-4 py-3.5">
                      <span className={'inline-block whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium ' +
                        (u.trangThai === 'Active' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800')}>
                        {u.trangThai === 'Active' ? 'Đang hoạt động' : 'Đã khóa'}
                      </span>
                      {u.daTotNghiep && <span className="mt-1 block text-xs text-slate-700">Đã tốt nghiệp</span>}
                    </td>

                    <td className="px-4 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectDetail(u)}
                          title="Xem chi tiết hồ sơ"
                          className="rounded-md p-2.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 cursor-pointer text-xs font-semibold"
                        >
                          <Eye size={17} aria-hidden="true"/>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectEdit(u)}
                          title="Chỉnh sửa thông tin hành chính"
                          className="rounded-md p-2.5 text-slate-500 hover:bg-slate-100 hover:text-amber-600 cursor-pointer text-xs font-semibold"
                        >
                          <PencilLine size={17} aria-hidden="true"/>
                        </button>
                        <button
                          type="button"
                          disabled={currentId===u.maNd}
                          onClick={() => onSelectResetPass(u)}
                          title={currentId===u.maNd?'Tài khoản đang dùng':'Đặt lại mật khẩu'}
                          className="rounded-md p-2.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer text-xs font-semibold"
                        >
                          <KeyRound size={17} aria-hidden="true"/>
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleStatus(u)}
                          disabled={currentId===u.maNd}
                          aria-label={currentId===u.maNd?'Tài khoản đang dùng':(u.trangThai==='Active'?'Khóa tài khoản ':'Mở khóa tài khoản ')+u.hoTen}
                          title={currentId===u.maNd?'Tài khoản đang dùng':u.trangThai === 'Active' ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
                          className={`rounded-md p-2.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold ${
                            u.trangThai === 'Active'
                              ? 'text-rose-700 hover:bg-rose-100 hover:text-rose-900'
                              : 'text-emerald-700 hover:bg-emerald-100'
                          }`}
                        >
                          {u.trangThai === 'Active' ? <LockKeyhole size={17} aria-hidden="true"/> : <LockOpen size={17} aria-hidden="true"/>}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredUsers.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-xs text-slate-500">
                      Không tìm thấy tài khoản người dùng nào phù hợp với bộ lọc.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
