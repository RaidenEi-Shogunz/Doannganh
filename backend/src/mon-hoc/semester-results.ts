import { TrangThaiDangKy } from '../common/enums';
import type { DangKyMonHoc } from './entities/dangky-monhoc.entity';
import { courseGrade } from './course-grade';

export function semesterAliases(term: string) {
  const match = /^(HK[123])(?:_| \()(\d{4}-\d{4})\)?$/.exec(term);
  return match ? [match[1]+'_'+match[2], match[1]+' ('+match[2]+')'] : [term];
}

export function semesterOrder(term: string | undefined) {
  const match = /^HK([123])_(\d{4})-\d{4}$/.exec(semesterAliases(term || '')[0]);
  return match ? Number(match[2])*10+Number(match[1]) : -1;
}

// Grade points are integer hundredths until the final rounding step.
export function weightedGrade(points: number, credits: number) {
  return credits > 0 ? Math.round(points/credits)/100 : null;
}

export function semesterResults(rows: DangKyMonHoc[]) {
  const groups=new Map<string, {
    tinChi:number; daCham:number; dat:number; choDiem:number; khongDat:number; points:number;
  }>();
  for(const row of rows) {
    if (row.trangThai===TrangThaiDangKy.Huy) continue;
    const key=semesterAliases(row.hocKyNamHoc || 'Chưa xác định')[0];
    const item=groups.get(key) || {tinChi:0,daCham:0,dat:0,choDiem:0,khongDat:0,points:0};
    const credits=row.tinChiDangKy ?? row.monHoc?.soTinChi ?? 0;
    item.tinChi+=credits;
    if(row.diem==null) item.choDiem++;
    else {
      const score=Number(row.diem);
      item.daCham+=credits;
      item.points+=Math.round(score*100)*credits;
      if(courseGrade(score,row.nguongDat).dat) item.dat+=credits;
      else item.khongDat++;
    }
    groups.set(key,item);
  }
  const terms=Array.from(groups,([hocKy,{points,...item}])=>({
    hocKy,...item,gpa10:weightedGrade(points,item.daCham),
  })).sort((a,b)=>semesterOrder(b.hocKy)-semesterOrder(a.hocKy));
  const [now,prev]=terms.filter(t=>semesterOrder(t.hocKy)>=0 && t.choDiem===0 && t.gpa10!=null);
  const soSanh=now && prev ? {kyMoi:now.hocKy,kyTruoc:prev.hocKy,
    chenhLech:Math.round((now.gpa10!-prev.gpa10!)*100)/100} : null;
  return {hocKy:terms,soSanh};
}
