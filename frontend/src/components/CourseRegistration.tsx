import {useDeferredValue,useEffect,useMemo,useRef,useState} from 'react';
import {Search, RefreshCw} from 'lucide-react';
import {api, CourseSummary, DangKyMonHoc, MonHoc} from '../lib/api';
import {displayAcademicDate} from '../lib/dates';
import {searchKey} from '../lib/search';

type Section={maMh:number;hocKyNamHoc:string;tuNgay:string;denNgay:string;siSo:number;daDangKy:number};
type Props={
  courses:MonHoc[]; rows:DangKyMonHoc[]; summary:CourseSummary; term:string;
  enabled:boolean; loading:boolean; onTerm:(term:string)=>void; terms:string[];
  onRegister:(id:number)=>Promise<void>;
};
const canonical=(term:string)=>term.replace(' (','_').replace(')','');
const title=(term:string)=>term.replace('_',' · ');

export function CourseRegistration({courses,rows,summary,term,enabled,loading,onTerm,terms,onRegister}:Props) {
  const [status,setStatus]=useState<'loading'|'failed'|'ready'>('loading');
  const [version,refresh]=useState(0);
  const [sections,setSections]=useState<Section[]>([]);
  const [text,setText]=useState('');
  const query=useDeferredValue(searchKey(text));
  const [onlyAvailable,filter]=useState(false);
  const [limit,setLimit]=useState(15);
  const [selected,select]=useState<MonHoc|null>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const [saving,setSaving]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    setStatus('loading');
    api.get<Section[]>('/mon-hoc/lop-hoc-phan',{signal:controller.signal}).then(({data})=>{
      if (controller.signal.aborted) return;
      setSections(data);
      setStatus('ready');
    }).catch(()=>{if(!controller.signal.aborted)setStatus('failed');});
    return ()=>controller.abort();
  },[version]);
  useEffect(()=>{if(selected)dialog.current?.showModal();},[selected]);

  const calendar=useMemo(()=>{
    const valid=new Set(courses.map(course=>course.maMh));
    return sections.filter(row=>valid.has(row.maMh));
  },[courses,sections]);
  const semesters=[...new Set([...terms,term,...calendar.map(s=>s.hocKyNamHoc)])];
  const used=summary.hocKy.find(item=>item.hocKy===term)?.tinChi ?? 0;
  const remaining=Math.max(0,summary.gioiHanTinChi-used);
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const available=useMemo(()=>{
    const byTerm=new Map(calendar.filter(s=>s.hocKyNamHoc===term).map(s=>[s.maMh,s]));
    const scheduled=new Set(calendar.map(s=>s.maMh));
    const enrolled=new Set<number>();
    const pending=new Set<number>();
    const passed=new Set<number>();
    rows.forEach(row=>{
      if(row.trangThai==='Huy')return;
      if(canonical(row.hocKyNamHoc)===term)enrolled.add(row.maMh);
      if(row.diem==null)pending.add(row.maMh);
      if(row.ketQua?.dat)passed.add(row.maMh);
    });
    return courses.map(course=>{
      const id=course.maMh;
      const section=byTerm.get(id);
      const seats=section ? Math.max(0,section.siSo-section.daDangKy) : null;
      const reason=!enabled ? 'Chưa đủ điều kiện đăng ký'
        : enrolled.has(id) ? 'Đã đăng ký kỳ này'
        : pending.has(id) ? 'Chờ điểm kỳ khác'
        : !section && (scheduled.has(id) || summary.canLopMo) ? 'Chưa mở lớp kỳ này'
        : section && today<section.tuNgay ? 'Mở ngày '+displayAcademicDate(section.tuNgay)
        : section && today>section.denNgay ? 'Đã đóng đăng ký'
        : seats===0 ? 'Đã đủ sĩ số'
        : course.soTinChi>remaining ? 'Vượt giới hạn tín chỉ' : '';
      return {course,section,reason,seats,passed:passed.has(id),
        rank:(reason?4:0)+(course.batBuocTheoKhoa?0:1)+(passed.has(id)?2:0),
        key:searchKey('MH-'+id+' '+course.tenMh+' '+(course.chuyenNganh?.tenCn || 'Dùng chung'))};
    }).sort((a,b)=>a.rank-b.rank || a.course.tenMh.localeCompare(b.course.tenMh,'vi'));
  },[courses,calendar,enabled,remaining,rows,summary.canLopMo,term,today]);
  const matches=available.filter(item=>(!onlyAvailable || !item.reason)&&item.key.includes(query));
  const ready=status==='ready' && !loading && !saving;
  const selectedRow=available.find(item=>item.course.maMh===selected?.maMh);
  function reset(){setText('');filter(false);setLimit(15);}
  async function confirm(){
    if(!selected || !ready || !selectedRow || selectedRow.reason)return;
    dialog.current?.close();
    setSaving(true);
    try {await onRegister(selected.maMh);}
    finally {setSaving(false);refresh(v=>v+1);}
  }
  return <section aria-label="Đăng ký học phần mới" className="sheet [overflow-wrap:anywhere]">
    <header className="sheet-heading flex-wrap gap-3">
      <h2>Đăng ký học phần</h2>
      <button className="btn-secondary gap-2" disabled={status==='loading'||saving} onClick={()=>refresh(v=>v+1)}>
        <RefreshCw aria-hidden="true" size={15}/> Cập nhật sĩ số
      </button>
    </header>
    <div className="space-y-4 p-4 sm:p-5">
      <div className="grid items-end gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium">Học kỳ đăng ký
          <select className="input-field mt-1" value={term} disabled={saving} onChange={e=>{onTerm(e.target.value);reset();}}>
            {semesters.map(id=><option key={id} value={id}>{title(id)}</option>)}
          </select>
        </label>
        <div className="pb-1 text-sm">
          <div className="mb-2 flex flex-wrap justify-between gap-2"><strong>Đã chọn {used}/{summary.gioiHanTinChi} tín chỉ</strong>
            <span>Còn {remaining} tín chỉ</span></div>
          <div className="h-2 overflow-hidden rounded-sm bg-slate-200" aria-hidden="true"><div className="h-full bg-[#295441]" style={{width:Math.min(100,100*used/summary.gioiHanTinChi)+'%'}}/></div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <label className="relative min-w-0 flex-[1_1_16rem]">
          <Search size={16} aria-hidden="true" className="absolute left-3 top-3.5 text-slate-500"/>
          <input type="search" aria-label="Tìm học phần đăng ký" className="input-field !pl-9" value={text}
            onChange={e=>{setText(e.target.value);setLimit(15);}} placeholder="Mã hoặc tên học phần"/>
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-[#295441]" checked={onlyAvailable}
            onChange={e=>{filter(e.target.checked);setLimit(15);}}/> Chỉ hiện môn có thể đăng ký
        </label>
      </div>
      {status==='failed' ? <p role="alert" className="text-sm text-rose-800">Chưa tải được lịch lớp. Hãy chọn “Cập nhật sĩ số” để thử lại.</p>
        : !ready ? <p role="status">{saving?'Đang ghi nhận đăng ký…':'Đang đối chiếu lịch lớp và bảng điểm…'}</p>
        : <>
          <p role="status" className="text-xs leading-5 text-slate-700">{matches.length} học phần · Sĩ số được kiểm tra lại khi xác nhận.</p>
          {matches.length===0 && <div className="py-3 text-sm">
            <p>{courses.length?'Không có môn phù hợp. Thử đổi học kỳ hoặc điều kiện lọc.':'Chưa có học phần thuộc chương trình của bạn.'}</p>
            {(text || onlyAvailable) && <button onClick={reset} className="btn-secondary mt-3">Xóa bộ lọc</button>}
          </div>}
          <ul className="divide-y divide-slate-200 border-t border-slate-200">
            {matches.slice(0,limit).map(({course,section,seats,reason,passed})=>
              <li key={course.maMh} className="grid items-center gap-3 py-4 text-sm md:grid-cols-[minmax(0,1fr)_13rem_12rem]">
                <div><h3 className="font-semibold text-slate-900">{course.tenMh}</h3>
                  <p className="mt-1 text-xs leading-5 text-slate-700">MH-{course.maMh} · {course.soTinChi} tín chỉ · {course.batBuocTheoKhoa==null?'Chưa phân loại':course.batBuocTheoKhoa?'Bắt buộc':'Tự chọn'}{passed?' · Đã đạt':''}</p>
                </div>
                {section ? <p className="text-xs leading-5 text-slate-700"><strong>Còn {seats}/{section.siSo} chỗ</strong><br/>{displayAcademicDate(section.tuNgay)} – {displayAcademicDate(section.denNgay)}</p>
                  : <p className="text-xs text-slate-600">Chưa có lịch riêng cho kỳ này</p>}
                {reason ? <p className="text-sm font-medium text-slate-700 md:text-right">{reason}</p> :
                  <button className="btn-primary" onClick={()=>select(course)} aria-label={'Đăng ký '+course.tenMh}>Đăng ký</button>}
              </li>)}
          </ul>
          {matches.length>limit && <button className="btn-secondary" onClick={()=>setLimit(n=>n+15)}>Xem thêm {Math.min(15,matches.length-limit)} môn</button>}
        </>}
    </div>
    <dialog ref={dialog} onClose={()=>select(null)} aria-labelledby="registration-title"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-slate-200 bg-white p-5 text-slate-900 backdrop:bg-slate-950/50">
      <h3 id="registration-title" className="font-display text-xl">Xác nhận đăng ký</h3>
      {selected && <div className="my-4 space-y-2 text-sm leading-6">
        <p className="font-semibold">{selected.tenMh}</p>
        <p>{title(term)} · {selected.soTinChi} tín chỉ</p>
        <p>Sau khi đăng ký, bạn sẽ có {used+selected.soTinChi}/{summary.gioiHanTinChi} tín chỉ trong kỳ.</p>
        {selectedRow?.passed && <p className="text-amber-900">Bạn đã đạt môn này. Lần học mới không cộng thêm tín chỉ tích lũy.</p>}
      </div>}
      <footer className="flex flex-wrap justify-end gap-3">
        <button className="btn-secondary" onClick={()=>dialog.current?.close()}>Quay lại</button>
        <button className="btn-primary" disabled={!ready || !selectedRow || !!selectedRow.reason} onClick={confirm}>Xác nhận đăng ký</button>
      </footer>
    </dialog>
  </section>;
}
