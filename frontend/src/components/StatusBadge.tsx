interface Props {
  status: string;
}

export const thesisStatusLabels: Record<string, string> = {
  ChoDuyet: 'Chờ duyệt',
  DaDuyet: 'Đã duyệt',
  TuChoi: 'Từ chối',
  DangThucHien: 'Đang thực hiện',
  DuDKBaoVe: 'Đủ điều kiện bảo vệ',
  DuDieuKienBaoVe: 'Đủ điều kiện bảo vệ',
  DangBaoVe: 'Đã xếp lịch bảo vệ',
  DaBaoVe: 'Đã bảo vệ',
  KhongDat: 'Bảo vệ không đạt',
};

export function StatusBadge({ status }: Props) {
  const state = ['TuChoi','KhongDat'].includes(status) ? 'blocked'
    : status==='ChoDuyet' ? 'review'
    : ['DaDuyet','DuDKBaoVe','DuDieuKienBaoVe','DaBaoVe'].includes(status) ? 'done' : 'active';
  return <span className="record-status" data-state={state}>{thesisStatusLabels[status] || status}</span>;
}
