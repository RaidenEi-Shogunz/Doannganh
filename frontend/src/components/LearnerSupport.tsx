import { FormEvent, useEffect, useState } from 'react';
import { api, DeTai, PredictiveRiskItem, TienDo } from '../lib/api';
import { useAuth } from '../context/AuthContext';

const states = {
  DangThucHien: 'Đang thực hiện',
  ChoDuyet: 'Chờ giảng viên duyệt',
  CanBoSung: 'Cần bổ sung',
  HoanTat: 'Hoàn tất',
};
const steps = {
  Giao: 'Giao kế hoạch',
  Nop: 'Học viên nộp kết quả',
  BoSung: 'Giảng viên yêu cầu bổ sung',
  XacNhan: 'Giảng viên đã xác nhận',
};
type Score = Pick<PredictiveRiskItem, 'diemRuiRo' | 'soKyDat' | 'soKyDenHan'>;
export interface Plan {
  id: string;
  maDt: string;
  maGv: string;
  keHoach: string;
  han: string;
  mshv: string;
  khoaHoc: string;
  giangVien: string;
  hocVien: string;
  trangThai: keyof typeof states;
  phienBan: number;
  truoc: Score;
  sau?: Score;
  treHan: boolean;
  soNgay: number;
  lichSu: { buoc: keyof typeof steps; luc: string; noiDung: string; ky?: number; ban?: number }[];
}
export const supportUrl = '/analytics/ho-tro';
const shortDate = (s: string) => s.split('-').reverse().join('/');
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
function message(e: any) {
  const text = e?.response?.data?.message;
  return Array.isArray(text) ? text.join(' ') : text || 'Chưa kết nối được máy chủ. Hãy thử lại.';
}

export function MasterPlan({ topic, refresh }: { topic: DeTai; refresh: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [policy, setPolicy] = useState<string>(topic.quyCheDaoTao || '');
  const [research, setResearch] = useState(topic.dinhHuong !== 'UngDung');
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setNotice('');
    setBusy(true);
    try {
      await api.patch('/de-tai/' + topic.maDt + '/giao-de-tai', {
        quyCheDaoTao: policy,
        tinChiDeAn: research ? undefined : Number(data.get('credits')),
        dinhHuong: data.get('orientation'),
        ngayGiaoDeTai: data.get('start'),
        thangLuanVan: Number(data.get('months')),
        canCuGiao: data.get('decision'),
      });
      await refresh();
      setNotice('Đã lưu quyết định và tính lại ngày đủ điều kiện.');
    } catch (e) {
      setNotice(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="border-t border-slate-200 pt-3 text-sm" open={!topic.ngayGiaoDeTai}>
      <summary className="cursor-pointer font-semibold text-emerald-900">Quyết định giao đề tài thạc sĩ</summary>
      <form onSubmit={save} className="mt-3 grid gap-3 sm:grid-cols-2">
        <label>Quy chế theo quyết định của trường
          <select required className="input-field mt-1" value={policy} onChange={e=>setPolicy(e.target.value)}>
            <option value="">Chọn quy chế</option>
            <option disabled={(topic.hocVien?.ngayThongBaoTuyenSinh || '') >= '2027-01-01'} value="ChuyenTiep2021">TT 23/2021 chuyển tiếp</option>
            <option value="ThongTu53">TT 53/2026 đã sửa đổi</option>
          </select>
        </label>
        {!research && <label>Tín chỉ đề án (6–9)
          <input className="input-field mt-1" required name="credits" min={6} max={9} type="number" defaultValue={topic.tinChiDeAn}/>
        </label>}
        <label>
          Định hướng
          <select
            name="orientation"
            className="input-field mt-1"
            value={research ? 'NghienCuu' : 'UngDung'}
            onChange={(e) => setResearch(e.target.value === 'NghienCuu')}
          >
            <option value="NghienCuu">Nghiên cứu</option>
            <option value="UngDung">Ứng dụng</option>
          </select>
        </label>
        <label>
          Ngày hiệu lực
          <input
            required
            name="start"
            type="date"
            max={today()}
            defaultValue={topic.ngayGiaoDeTai}
            className="input-field mt-1"
          />
        </label>
        <label>
          Thời gian tối thiểu (tháng)
          <input
            required
            type="number"
            name="months"
            min={research ? 6 : policy === 'ThongTu53' ? 1 : 3}
            max={36}
            defaultValue={topic.thangLuanVan}
            className="input-field mt-1"
          />
        </label>
        <label>
          Căn cứ của khóa
          <input
            required
            name="decision"
            maxLength={300}
            defaultValue={topic.canCuGiao}
            className="input-field mt-1"
            placeholder="Số quyết định, ngày ban hành"
          />
        </label>
        <p className="text-slate-600 sm:col-span-2">
          {research
            ? 'Nhập ít nhất 6 tháng cho hướng nghiên cứu. '
            : 'Nhập thời gian theo chương trình ứng dụng. '}
          Dùng ngày giao chính thức trên quyết định.
        </p>
        <button className="btn-primary justify-self-start" disabled={busy}>
          Lưu quyết định giao đề tài
        </button>
      </form>
      {notice && (
        <p role="status" className="mt-2">
          {notice}
        </p>
      )}
    </details>
  );
}

export function LearnerSupport({ topic, reports }: { topic: DeTai; reports: TienDo[] }) {
  const { user } = useAuth();
  const admin = user?.vaiTro === 'Admin';
  const [plans, setPlans] = useState<Plan[]>();
  const [risk, setRisk] = useState<PredictiveRiskItem | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, reload] = useState(0);
  useEffect(() => {
    let current = true;
    setError('');
    Promise.all([
      api.get<Plan[]>(supportUrl + '/' + topic.maDt),
      admin ? api.get<{ risk: PredictiveRiskItem | null }>('/analytics/canh-bao-de-tai/' + topic.maDt) : null,
    ])
      .then(([history, warning]) => {
        if (current) {
          setPlans(history.data);
          setRisk(warning?.data.risk ?? null);
        }
      })
      .catch((e) => {
        if (current) setError(message(e));
      });
    return () => {
      current = false;
    };
  }, [topic.maDt, admin, revision, reports]);
  useEffect(() => {
    if (plans && location.hash === '#ho-tro')
      document.getElementById('ho-tro')?.scrollIntoView({ block: 'start' });
  }, [plans]);
  const active = plans?.find((p) => p.trangThai !== 'HoanTat');
  const start = admin && risk && risk.mucDoRuiRo !== 'AnToan' && !active;
  const submit = user?.vaiTro === 'HocVien' && active && ['DangThucHien', 'CanBoSung'].includes(active.trangThai);
  const review = user?.vaiTro === 'GiangVien' && active?.maGv === user.maNd && active.trangThai === 'ChoDuyet';
  const latest = reports.filter(
    (r) => r.kyBaoCao && !reports.some((t) => t.kyBaoCao === r.kyBaoCao && t.phienBan > r.phienBan),
  );
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const text = String(data.get('note')).trim();
    if (!text) {
      setError('Vui lòng nhập nội dung trước khi gửi.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (start)
        await api.post(supportUrl, {
          maDt: topic.maDt,
          maGv: data.get('advisor'),
          keHoach: text,
          han: data.get('due'),
        });
      else if (active)
        await api.patch(supportUrl + '/' + active.id, {
          phienBan: active.phienBan,
          thaoTac: submit ? 'Nop' : data.get('action'),
          noiDung: text,
          maTd: data.get('report') || undefined,
        });
      setPlans(undefined);
      reload((n) => n + 1);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  if (!plans && !error) return <p role="status">Đang tải kế hoạch hỗ trợ…</p>;
  if (!plans?.length && !start && !error) return null;
  return (
    <section
      id="ho-tro"
      aria-labelledby="support-heading"
      className="card min-w-0 scroll-mt-24 space-y-4 break-words text-sm"
    >
      <h2 id="support-heading" tabIndex={-1} className="text-lg font-semibold text-slate-900">
        Kế hoạch hỗ trợ
      </h2>
      {error && (
        <p role="alert" className="text-rose-800">
          {error}{' '}
          <button type="button" className="underline" onClick={() => reload((n) => n + 1)}>
            Tải lại
          </button>
        </p>
      )}
      {active && (
        <div aria-live="polite" className="space-y-2">
          <p className={active.treHan ? 'font-semibold text-rose-800' : 'font-semibold text-emerald-900'}>
            {states[active.trangThai]} · {active.treHan ? 'Đã quá hạn từ' : 'Hạn'} {shortDate(active.han)}
          </p>
          <p>
            Giảng viên phụ trách <strong>{active.giangVien}</strong>
          </p>
          <p className="whitespace-pre-wrap">{active.keHoach}</p>
          <Timeline plan={active} />
        </div>
      )}
      {plans && (start || submit || review) && (
        <form
          key={active?.phienBan || 'new'}
          onSubmit={save}
          className="grid gap-3 border-t border-slate-200 pt-3 sm:grid-cols-2"
        >
          {start && risk && (
            <>
              <p className="sm:col-span-2">
                <strong>{risk.diemRuiRo}/100 điểm cảnh báo</strong> · {risk.lyDoUuTien}. {risk.chiTietTienDo}.
              </p>
              <label>
                Người phụ trách
                <select className="input-field mt-1" name="advisor" required>
                  <option value={topic.maGvhd}>
                    {topic.giangVienHuongDan?.nguoiDung?.hoTen || 'Người hướng dẫn chính'}
                  </option>
                  {topic.maGvhd2 && (
                    <option value={topic.maGvhd2}>
                      {topic.giangVienHuongDan2?.nguoiDung?.hoTen || 'Người đồng hướng dẫn'}
                    </option>
                  )}
                </select>
              </label>
              <label>
                Hạn hỗ trợ
                <input type="date" name="due" className="input-field mt-1" min={today()} required />
              </label>
            </>
          )}
          {submit && latest.length > 0 && (
            <label className="sm:col-span-2">
              Báo cáo minh chứng
              <select name="report" className="input-field mt-1">
                <option value="">Dùng nội dung giải trình bên dưới</option>
                {latest.map((r) => (
                  <option key={r.maTd} value={r.maTd}>
                    Kỳ {r.kyBaoCao} · bản {r.phienBan} · {shortDate(r.ngayBaoCao)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {review && (
            <label className="sm:col-span-2">
              Kết luận hỗ trợ
              <select name="action" required className="input-field mt-1" defaultValue="">
                <option disabled value="">
                  Chọn sau khi đối chiếu minh chứng
                </option>
                <option value="BoSung">Yêu cầu bổ sung</option>
                <option value="XacNhan">Xác nhận hoàn tất</option>
              </select>
            </label>
          )}
          <label className="sm:col-span-2">
            {start ? 'Mục tiêu và việc cần làm' : submit ? 'Kết quả và minh chứng' : 'Nhận xét của giảng viên'}
            <textarea
              className="input-field mt-1"
              name="note"
              required
              rows={3}
              maxLength={1500}
              placeholder={
                start
                  ? 'Nêu công việc, sản phẩm cần nộp và cách đánh giá'
                  : submit
                    ? 'Ghi công việc đã hoàn thành và căn cứ đối chiếu'
                    : 'Ghi kết quả đối chiếu hoặc nội dung cần bổ sung'
              }
            />
          </label>
          <button type="submit" className="btn-primary justify-self-start" disabled={busy}>
            {busy ? 'Đang lưu…' : start ? 'Giao kế hoạch' : submit ? 'Gửi kết quả hỗ trợ' : 'Lưu đánh giá hỗ trợ'}
          </button>
        </form>
      )}
      {plans
        ?.filter((p) => p.trangThai === 'HoanTat')
        .map((p) => (
          <details key={p.id} className="border-t border-slate-200 pt-3">
            <summary className="cursor-pointer font-semibold">
              Hoàn tất sau {p.soNgay} ngày ·{' '}
              {p.sau
                ? 'Điểm cảnh báo từ ' + p.truoc.diemRuiRo + ' đến ' + p.sau.diemRuiRo
                : 'Hồ sơ đã ra khỏi diện theo dõi'}
            </summary>
            <p className="mt-2">
              {p.giangVien} · {p.keHoach}
            </p>
            <Timeline plan={p} />
          </details>
        ))}
    </section>
  );
}
function Timeline({ plan }: { plan: Plan }) {
  return (
    <ol className="divide-y divide-slate-200">
      {plan.lichSu.slice(1).map((entry, i) => (
        <li className="py-2" key={i}>
          <p className="text-slate-600">
            {steps[entry.buoc]} · {new Date(entry.luc).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}
            {entry.ky && ' · Kỳ ' + entry.ky + ' · bản ' + entry.ban}
          </p>
          <p className="mt-1 whitespace-pre-wrap">{entry.noiDung}</p>
        </li>
      ))}
    </ol>
  );
}
