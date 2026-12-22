import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { Plan, supportUrl } from '../LearnerSupport';

type Cohort = { khoa: string; nganh: string; bac: string };
type Group = Cohort & { tong: number; totNghiep: number; dungHan: number; treHan: number; vuotChuan: number };
type Semester = Cohort & { ky: string; gpa: number; mau: number; chuaDat: number };
type Outcomes = { groups: Group[]; terms: Semester[] };

const label = (row: Cohort) => [row.khoa, row.bac === 'TienSi' ? 'Tiến sĩ' : 'Thạc sĩ', row.nganh].join(' · ');
const time = (value: string) => value.split('-').reverse().join('/');
const percent = (n: number, total: number) =>
  total ? ((100 * n) / total).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + '%' : 'Chưa đủ dữ liệu';

export function AcademicOutcomes() {
  const [data, setData] = useState<Outcomes>();
  const [plans, setPlans] = useState<Plan[]>();
  const [filter, setFilter] = useState('');
  const [group, setGroup] = useState('');
  const [retry, repeat] = useState(0);
  const [error, setError] = useState(false);
  useEffect(() => {
    let current = true;
    setError(false);
    Promise.all([api.get<Outcomes>('/analytics/ket-qua-theo-khoa'), api.get<Plan[]>(supportUrl)])
      .then(([result, cases]) => {
        if (!current) return;
        setData(result.data);
        setPlans(cases.data);
        setGroup(result.data.terms.length ? label(result.data.terms[0]) : '');
      })
      .catch(() => {
        if (current) setError(true);
      });
    return () => {
      current = false;
    };
  }, [retry]);
  if (error)
    return (
      <p role="alert">
        Chưa tải được kết quả học vụ.{' '}
        <button className="underline" onClick={() => repeat((n) => n + 1)}>
          Thử lại
        </button>
      </p>
    );
  if (!data || !plans) return <p role="status">Đang tổng hợp kết quả theo khóa…</p>;
  const closed = plans.filter((p) => p.trangThai === 'HoanTat');
  const paired = closed.filter((p) => p.sau != null);
  const improved = paired.filter((p) => p.sau!.diemRuiRo < p.truoc.diemRuiRo);
  const isLate = (p: Plan) => p.treHan && p.trangThai !== 'HoanTat';
  const visible = plans.filter(
    (p) =>
      !filter ||
      (filter === 'late' ? isLate(p) : filter === 'open' ? p.trangThai !== 'HoanTat' : p.trangThai === 'HoanTat'),
  );
  const terms = data.terms.filter((row) => label(row) === group);
  return (
    <div className="min-w-0 space-y-6 pb-8 text-sm text-slate-800">
      <section aria-labelledby="follow-up" className="card min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl" id="follow-up">
            Kết quả hỗ trợ học viên
          </h2>
          <label className="flex flex-wrap items-center gap-2">
            Trạng thái
            <select
              className="rounded-lg border border-slate-300 bg-white p-2"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="">Tất cả kế hoạch</option>
              <option value="open">Chưa hoàn tất</option>
              <option value="late">Đang quá hạn</option>
              <option value="closed">Đã hoàn tất</option>
            </select>
          </label>
        </div>
        <p className="leading-6" aria-live="polite">
          Có <strong>{plans.length - closed.length}</strong> kế hoạch đang mở,{' '}
          <strong>{plans.filter(isLate).length}</strong> quá hạn. Đã hoàn tất <strong>{closed.length}</strong> kế
          hoạch.{' '}
          {paired.length > 0
            ? 'Điểm cảnh báo giảm ở ' +
              improved.length +
              '/' +
              paired.length +
              ' hồ sơ có đủ hai lần đo (' +
              percent(improved.length, paired.length) +
              ').'
            : 'Chưa có đủ cặp điểm để so sánh.'}
        </p>
        {!plans.length ? (
          <p>Chọn một nghiên cứu sinh trong bảng cảnh báo học vụ để giao kế hoạch đầu tiên.</p>
        ) : !visible.length ? (
          <p>Không có kế hoạch thuộc nhóm này.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table text-left">
              <thead>
                <tr>
                  {['Học viên', 'Phụ trách', 'Hạn hỗ trợ', 'Trạng thái', 'Thời gian', 'Điểm trước / sau'].map(
                    (x) => (
                      <th key={x}>{x}</th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {visible.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <Link
                        className="font-semibold text-emerald-900 underline underline-offset-4"
                        to={'/de-tai/' + p.maDt + '#ho-tro'}
                      >
                        {p.hocVien} · {p.mshv}
                      </Link>
                    </td>
                    <td>{p.giangVien}</td>
                    <td className={p.treHan ? 'text-rose-800' : ''}>
                      {time(p.han)}
                      {p.treHan ? ' · Trễ hạn' : ''}
                    </td>
                    <td>
                      {
                        {
                          ChoDuyet: 'Chờ duyệt',
                          CanBoSung: 'Cần bổ sung',
                          HoanTat: 'Hoàn tất',
                          DangThucHien: 'Đang thực hiện',
                        }[p.trangThai]
                      }
                    </td>
                    <td>{p.soNgay} ngày</td>
                    <td className="tabular-nums">
                      {p.truoc.diemRuiRo} / {p.sau?.diemRuiRo ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs leading-5 text-slate-600">
          Điểm sau được tính khi người hướng dẫn xác nhận. Hồ sơ đã ra khỏi diện theo dõi có thể thiếu điểm sau.
          Chênh lệch chỉ phản ánh thay đổi giữa hai lần đo.
        </p>
      </section>
      <RiskValidation />
      <section className="card min-w-0 space-y-4">
        <h2 className="font-display text-2xl">Tốt nghiệp theo khóa và ngành</h2>
        {data.groups.length === 0 ? (
          <p>Chưa có học viên.</p>
        ) : (
          <div className="max-h-96 overflow-auto">
            <table className="data-table text-left tabular-nums">
              <thead>
                <tr>
                  {[
                    'Khóa và chương trình',
                    'Đã tốt nghiệp / tổng',
                    'Tỷ lệ tốt nghiệp',
                    'Đúng hạn',
                    'Trễ hạn',
                    'Thiếu mốc',
                    'Đang học vượt chuẩn',
                  ].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.groups.map((r) => (
                  <tr key={label(r)}>
                    <td>{label(r)}</td>
                    <td>
                      {r.totNghiep} / {r.tong}
                    </td>
                    <td>{percent(r.totNghiep, r.tong)}</td>
                    <td>{r.dungHan}</td>
                    <td>{r.treHan}</td>
                    <td>{r.totNghiep - r.dungHan - r.treHan}</td>
                    <td>{r.vuotChuan}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs leading-5 text-slate-600">
          So sánh ngày quyết định tốt nghiệp với ngày nhập học (thạc sĩ) hoặc ngày công nhận (tiến sĩ) cộng số tháng chuẩn đã ghi nhận. Thiếu một trong
          các mốc này thì chưa phân loại đúng hay trễ hạn. Vượt chuẩn vẫn có thể còn trong hạn tối đa.
        </p>
      </section>
      <section className="card min-w-0 space-y-4">
        <h2 className="font-display text-2xl">GPA theo học kỳ</h2>
        {!data.terms.length ? (
          <p>Chưa có điểm học phần để tính GPA.</p>
        ) : (
          <>
            <label className="block max-w-xl">
              Khóa và chương trình
              <select className="input-field mt-1" value={group} onChange={(e) => setGroup(e.target.value)}>
                {[...new Set(data.terms.map(label))].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <ol className="divide-y divide-slate-200" aria-live="polite">
              {terms.map((r, i) => {
                const change = i ? r.gpa - terms[i - 1].gpa : 0;
                return (
                  <li key={r.ky} className="grid items-center gap-2 py-3 sm:grid-cols-[9rem_1fr_15rem]">
                    <span className="font-semibold">{r.ky.replace('_', ' ')}</span>
                    <div className="flex items-center gap-3">
                      <div className="flex-1 bg-slate-100">
                        <div className="h-3 bg-emerald-800" style={{ width: r.gpa * 10 + '%' }} />
                      </div>
                      <strong className="tabular-nums">
                        {r.gpa.toFixed(2)}
                        {i > 0 && ' (' + (change > 0 ? '+' : '') + change.toFixed(2) + ')'}
                      </strong>
                    </div>
                    <span>
                      {r.chuaDat}/{r.mau} học viên có môn chưa đạt
                    </span>
                  </li>
                );
              })}
            </ol>
            <p className="text-xs leading-5 text-slate-600">
              GPA thang 10 tính theo tín chỉ của từng học viên, kể cả điểm chưa đạt, bỏ lượt hủy và chưa có điểm, sau đó lấy trung bình những người có điểm trong kỳ.
              Số trong ngoặc là chênh lệch với kỳ có dữ liệu liền trước. Thành phần nhóm có thể thay đổi giữa các
              kỳ.
            </p>
          </>
        )}
      </section>
    </div>
  );
}

type ScoreRange = { lower:number; upper:number; total:number } | null;
type Metrics = { precision95?: ScoreRange; recall95?: ScoreRange; alerts:number; hits:number; missed:number; falseAlerts:number; precision:number|null;
  recall:number|null;falsePositiveRate:number|null;f1:number|null };
type Results = { tp: number; tn: number; fp: number; fn: number; waiting: number; excluded: number;
  paired:number; delayed:number; addedHits:number;addedFalse:number;lostHits:number;removedFalse:number;
  cohorts:string[]; comparison:{time:Metrics;rule:Metrics;extraAlerts:number;extraPrecision:number|null} };
function RiskValidation() {
  const url = '/analytics/doi-chieu-canh-bao';
  const [values, setValues] = useState<Results>();
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [window,setWindow] = useState('all');
  const [cohort,setCohort] = useState('');
  const [cohorts,setCohorts] = useState<string[]>([]);
  async function measure(freeze: boolean, period = window, intake = cohort) {
    setBusy(true);
    setFailed(false);
    setNotice('');
    try {
      if (freeze) {
        const { data } = await api.post<{ saved: number; considered: number }>(url);
        setNotice('Đã thêm ' + data.saved + ' mốc theo dõi từ ' + data.considered + ' hồ sơ được xem xét.');
      }
      const {data}=await api.get<Results>(url,{params:{khoang:period,khoa:intake}});
      setCohorts(data.cohorts);
      setValues(data);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void measure(false);
  }, []);
  return (
    <section className="card space-y-4" aria-label="Đối chiếu cảnh báo">
      <h2 className="font-display text-2xl">Cảnh báo và hạn báo cáo kỳ tới</h2>
      <p className="max-w-3xl leading-6">
        Ghi nhận cả nhóm có cảnh báo và nhóm an toàn trước hạn. Mỗi đề tài chỉ lấy kết quả đầu tiên của kỳ chưa
        nộp, có ngày công nhận và lịch học rõ ràng. Chỉ tính trễ khi qua ngày cuối mà chưa nộp đúng hạn.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
      <label className="block">Khóa học tại ngày chốt
        <select className="input-field mt-1" value={cohort} disabled={busy} onChange={e=>{
          setCohort(e.target.value); setValues(undefined); void measure(false,window,e.target.value);
        }}>
          <option value="">Tất cả, gồm các mốc chưa rõ khóa</option>
          {cohorts.map(k=><option value={k} key={k}>{k}</option>)}
        </select>
      </label>
      <label className="block">Số ngày từ lúc chốt đến hạn
        <select value={window} disabled={busy} className="input-field mt-1 max-w-sm" onChange={e=>{
          setWindow(e.target.value); setValues(undefined); void measure(false,e.target.value);
        }}>
          <option value="all">Mọi khoảng thời gian</option>
          <option value="near">1–30 ngày</option><option value="mid">31–90 ngày</option>
          <option value="far">Trên 90 ngày</option>
        </select>
      </label>
      </div>
      <p className="text-sm text-slate-600">Bộ lọc chỉ thay đổi kết quả xem. Lệnh ghi nhận áp dụng cho mọi khóa đủ điều kiện.</p>
      {busy && <p role="status">Đang đối chiếu các kỳ báo cáo…</p>}
      <button type="button" className="btn-secondary" onClick={() => measure(true)} disabled={busy}>
        Ghi nhận mốc đối chiếu hôm nay
      </button>
      {notice && <p role="status">{notice}</p>}
      {failed && (
        <p role="alert">
          Chưa cập nhật được kết quả.{' '}
          <button className="underline" onClick={() => measure(false)}>
            Tải lại
          </button>
        </p>
      )}
      {values && !busy && !failed && (
        <>
          <p>
            {values.waiting} kỳ đang chờ đến hạn · {values.excluded} kỳ bị loại do thay đổi hồ sơ hoặc thời gian
            học.
          </p>
          {values.tp + values.fp + values.fn + values.tn === 0 ? (
            <p className="text-slate-600">Chưa có kỳ đủ thời gian đối chiếu. Chưa thể kết luận độ chính xác.</p>
          ) : (
            <>
              <div className="overflow-auto">
                <table className="data-table text-left tabular-nums">
                  <thead>
                    <tr>
                      <th>Quy tắc HV2</th>
                      <th>Trễ hạn</th>
                      <th>Nộp đúng hạn</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th scope="row">Có cảnh báo</th>
                      <td>{values.tp}</td>
                      <td>{values.fp}</td>
                    </tr>
                    <tr>
                      <th scope="row">Không cảnh báo</th>
                      <td>{values.fn}</td>
                      <td>{values.tn}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p>
                Đã đối chiếu <strong>{values.tp+values.fp+values.fn+values.tn}</strong> kỳ.
                Tỷ lệ kỳ trễ trong số cảnh báo <strong>{percent(values.tp, values.tp + values.fp)}</strong>.
                Tỷ lệ phát hiện trong số kỳ trễ <strong>{percent(values.tp, values.tp + values.fn)}</strong>. Tỷ lệ
                cảnh báo trong số kỳ nộp đúng hạn <strong>{percent(values.fp, values.fp + values.tn)}</strong>.
              </p>
            </>
          )}
          {values.paired > 0 ? <div className="space-y-3 rounded-xl border border-slate-200 p-4">
            <h3 className="font-display text-xl">So sánh trên cùng {values.paired} kỳ</h3>
            <p className="text-sm text-slate-700">Có {values.delayed} kỳ trễ và {values.paired-values.delayed} kỳ đúng hạn. Chỉ tính các kỳ có kết quả của cả hai phương pháp.</p>
            <div className="overflow-x-auto" role="region" aria-label="So sánh HV2 và mốc thời gian" tabIndex={0}>
              <table className="data-table outcome-comparison text-left tabular-nums">
                <thead><tr><th>Chỉ số</th><th>HV2</th><th>Chỉ thời gian</th></tr></thead>
                <tbody>{([
                  ['Tổng cảnh báo','alerts'],['Phát hiện đúng','hits'],['Bỏ sót','missed'],['Cảnh báo sai','falseAlerts'],
                  ['Độ chính xác khi cảnh báo','precision'],['Tỷ lệ phát hiện kỳ trễ','recall'],
                  ['Tỷ lệ cảnh báo sai trên kỳ đúng hạn','falsePositiveRate'],['Điểm F1','f1'],
                ] as const).map(([label,key])=><tr key={key}><th scope="row" className="!whitespace-normal">{label}</th>
                  {(['rule','time'] as const).map(method=>{
                    const n=values.comparison[method][key];
                    const range = key === 'precision' ? values.comparison[method].precision95 :
                      key === 'recall' ? values.comparison[method].recall95 : null;
                    return <td key={method}>{n===null?'—': ['precision','recall','falsePositiveRate','f1'].includes(key)?percent(n,1):n}
                      {range && <span className="block mt-1 text-xs font-normal text-slate-600">
                        <span className="whitespace-nowrap">{percent(range.lower,1)} – {percent(range.upper,1)}</span> <span className="block sm:inline">n={range.total}</span>
                      </span>}
                    </td>;
                  })}</tr>)}</tbody>
              </table>
            </div>
            <p className="text-xs leading-5 text-slate-700">Khoảng Wilson 95% dưới mỗi tỷ lệ cho biết mức bất định theo cỡ mẫu n.
              Độ chính xác dùng số kỳ bị cảnh báo. Tỷ lệ phát hiện dùng số kỳ trễ. Một học viên có thể góp nhiều kỳ,
              nên chỉ dùng khoảng này để tham khảo. Dấu gạch ngang nghĩa là chưa có mẫu số.</p>
            <div className="rounded-lg bg-paper p-4 text-sm leading-6">
              <h4 className="font-semibold">Khối lượng xử lý thêm</h4>
              <p>HV2 cảnh báo riêng {values.comparison.extraAlerts} kỳ, gồm <strong>{values.addedHits} kỳ trễ</strong> và {values.addedFalse} kỳ đúng hạn.
                {values.comparison.extraPrecision!==null && ' Tỷ lệ trễ trong phần tăng thêm là '+percent(values.comparison.extraPrecision,1)+'.'}</p>
              <p>Mốc thời gian cảnh báo riêng {values.lostHits} kỳ trễ và {values.removedFalse} kỳ đúng hạn.</p>
              {values.paired<30 && <p className="mt-2 text-amber-900">Mẫu còn ít. Nên xem từng trường hợp trước khi thay đổi quy tắc hỗ trợ.</p>}
            </div>
            <details className="text-sm text-slate-700"><summary className="cursor-pointer py-2">Cách đọc chỉ số và phần dữ liệu bị loại</summary>
              <p>Mốc thời gian dùng tỷ lệ đã học từ 50% hoặc còn tối đa 180 ngày. Điểm F1 bằng hai lần số phát hiện đúng chia cho tổng số cảnh báo cộng số kỳ trễ. Dấu gạch ngang chỉ mẫu số bằng 0.</p>
              <p>Có {values.tp+values.fp+values.fn+values.tn-values.paired} kỳ đã biết kết quả nhưng thiếu mốc so sánh. Một người có thể đóng góp nhiều kỳ.</p>
            </details>
          </div> : <p className="text-sm text-slate-600">Chưa có kỳ đủ hai kết quả để so sánh.</p>}
          <p className="max-w-3xl text-xs leading-5 text-slate-600">
            Đối chiếu việc nộp báo cáo lần đầu của kỳ kế tiếp. Kết quả có thể chịu ảnh hưởng của hỗ trợ sau cảnh
            báo. Phép đo này chưa đánh giá khả năng dự báo tốt nghiệp trễ.
          </p>
        </>
      )}
    </section>
  );
}
