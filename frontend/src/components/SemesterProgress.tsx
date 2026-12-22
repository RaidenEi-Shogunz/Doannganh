import {useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowUpRight} from 'lucide-react';
import type {CourseSummary} from '../lib/api';

const name=(term:string)=>term.replace('_',' · ');
const fmt=(grade:number)=>grade.toLocaleString('vi-VN',{minimumFractionDigits:2, maximumFractionDigits:2});

export function SemesterProgress({summary}:{summary:CourseSummary}) {
  const [showAll,expand]=useState(false);
  const {hocKy,soSanh}=summary;
  if (!hocKy?.length) return null;
  const delta=soSanh?.chenhLech ?? 0;
  return <section className="sheet mb-5" aria-label="Kết quả theo học kỳ">
    <header className="sheet-heading flex-wrap gap-2">
      <h2>Kết quả theo học kỳ</h2>
      <Link to="/ai-tutor?goi-y=hoc-ky" className="inline-flex items-center gap-1">Hỏi Tutor về điểm <ArrowUpRight size={16} aria-hidden="true"/></Link>
    </header>
    <div className="px-4 pb-4 sm:px-5">
      <p className="mt-3 text-sm leading-6 text-slate-700">
        {soSanh ? <><strong className="text-brand-900">{delta===0 ? 'GPA không đổi' :
          'GPA '+(delta>0?'tăng ':'giảm ')+fmt(Math.abs(delta))+' điểm'}</strong> · {name(soSanh.kyMoi)} so với {name(soSanh.kyTruoc)}.</>
          : 'Cần hai học kỳ đã chấm đủ để so sánh GPA.'}
      </p>
      <ol className="mt-2 divide-y divide-slate-200" id="semester-results">
        {(showAll ? hocKy : hocKy.slice(0,3)).map(row=>
          <li key={row.hocKy} className="grid items-center gap-x-5 gap-y-2 py-3 text-sm sm:grid-cols-[10rem_minmax(0,1fr)_13rem]">
            <div><h3 className="font-semibold text-slate-900">{name(row.hocKy)}</h3>
              <p className="mt-1 text-xs text-slate-700">{row.tinChi} tín chỉ đăng ký</p>
            </div>
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs text-slate-700">GPA{row.choDiem>0 && row.gpa10!=null?' tạm tính':''}</span>
                <strong className="tabular-nums text-brand-900">{row.gpa10==null?'Chưa có điểm':fmt(row.gpa10)+' / 10'}</strong>
              </div>
              {row.gpa10!=null && <div aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-sm bg-slate-200">
                <div className="h-full bg-[#315949]" style={{width:row.gpa10*10+'%'}} />
              </div>}
            </div>
            <div className="text-xs leading-5 text-slate-700">
              {row.daCham>0 && <p>Đạt {row.dat}/{row.daCham} tín chỉ đã chấm</p>}
              {row.khongDat>0 && <p className="font-medium text-rose-800">{row.khongDat} môn chưa đạt</p>}
              {row.choDiem>0 && <p className="text-amber-900">{row.choDiem} môn chờ điểm</p>}
            </div>
          </li>)}
      </ol>
      {hocKy.length>3 && <button type="button" aria-expanded={showAll} aria-controls="semester-results" className="btn-secondary my-2"
        onClick={()=>expand(!showAll)}>{showAll?'Thu gọn':'Xem cả '+hocKy.length+' học kỳ'}</button>}
      <p className="border-t border-slate-200 pt-3 text-xs leading-5 text-slate-600">GPA học kỳ tính theo tín chỉ đã chấm, bỏ lượt hủy. GPA tích lũy chỉ chọn một kết quả cho mỗi học phần, ưu tiên lần đạt.</p>
    </div>
  </section>;
}
