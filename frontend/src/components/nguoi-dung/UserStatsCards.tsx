interface UserStatsCardsProps {
  totalUsers: number;
  totalNCS: number;
  totalLecturers: number;
  totalAdmins: number;
}

export function UserStatsCards({
  totalUsers,
  totalNCS,
  totalLecturers,
  totalAdmins,
}: UserStatsCardsProps) {
  return <dl className="ledger" aria-label="Số lượng tài khoản">
    <div><dt>Tổng tài khoản</dt><dd>{totalUsers}</dd></div>
    <div><dt>Nghiên cứu sinh</dt><dd>{totalNCS}</dd></div>
    <div><dt>Giảng viên</dt><dd>{totalLecturers}</dd></div>
    <div><dt>Quản trị đào tạo</dt><dd>{totalAdmins}</dd></div>
  </dl>;
}
