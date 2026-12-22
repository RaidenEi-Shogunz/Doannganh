import { addCalendarMonths } from '../common/academic-dates';
import { BadRequestException } from '@nestjs/common';
import type { TienDo } from './entities/tien-do.entity';
export const passingReviews = ['Dat','DatYeuCau','XuatSac'];

export type PeriodEntry = Pick<TienDo,'kyBaoCao'|'phienBan'|'danhGiaKq'>;
export function reportPeriods(rows: PeriodEntry[], months: number) {
  const due = Math.floor(months / 6);
  const current = new Map<number, PeriodEntry>();
  let unassigned = 0;
  for (const entry of rows) {
    const period = entry.kyBaoCao;
    if (!period) { unassigned++; continue; }
    const old = current.get(period);
    if (!old || (entry.phienBan ?? 1) > (old.phienBan ?? 1)) current.set(period, entry);
  }
  const missing: number[] = [], pending: number[] = [], revise: number[] = [], passed: number[] = [];
  for (let i = 1; i <= due; i++) {
    const entry = current.get(i);
    if (!entry) missing.push(i);
    else if (passingReviews.includes(entry.danhGiaKq ?? '')) passed.push(i);
    else if (entry.danhGiaKq === 'CanBoSung') revise.push(i);
    else pending.push(i);
  }
  const early = [...current.keys()].filter(period => period > due).sort((a,b) => a-b);
  const earlyPending = early.filter(i => !current.get(i)?.danhGiaKq);
  const earlyRevise = early.filter(i => current.get(i)?.danhGiaKq === 'CanBoSung');
  const detail = [passed.length + '/' + due + ' kỳ đến hạn đã đạt',
    missing.length && 'Thiếu kỳ ' + missing.join(', '), pending.length && 'Chờ duyệt kỳ ' + pending.join(', '),
    revise.length && 'Cần bổ sung kỳ ' + revise.join(', '),
    unassigned && unassigned + ' báo cáo cũ cần xác nhận kỳ',
    earlyPending.length && 'Nộp sớm, chờ duyệt kỳ ' + earlyPending.join(', '),
    earlyRevise.length && 'Nộp sớm, cần bổ sung kỳ ' + earlyRevise.join(', '),
  ].filter(Boolean).join('. ');
  return { due, current, missing, pending, revise, passed, earlyPending, earlyRevise, unassigned, detail,
    complete: passed.length === due && !unassigned };
}

export function periodDeadline(start:string,period:number,leaveDays:number) {
  const day = addCalendarMonths(start,period*6);
  return new Date(Date.parse(day)+leaveDays*86400000).toISOString().slice(0,10);
}

export function submissionPeriod(rows: PeriodEntry[], months: number, requested?: number, reason?: string,
  schedule?:{start:string;today:string;leaveDays:number}) {
  const { due, current, missing, revise } = reportPeriods(rows, months);
  const open = Math.floor(months / 6) + 1;
  const period = requested ?? Math.min(...missing, ...revise, open);
  if (period > open || period < 1) throw new BadRequestException('Kỳ báo cáo chưa mở.');
  const late = schedule ? schedule.today>periodDeadline(schedule.start,period,schedule.leaveDays) : months>period*6;
  if (late && !reason?.trim()) throw new BadRequestException('Cần ghi lý do nộp bù cho kỳ đã quá hạn.');
  const prior = current.get(period);
  if (prior && prior.danhGiaKq !== 'CanBoSung') {
    throw new BadRequestException('Kỳ đã đạt hoặc đang chờ duyệt. Chỉ nộp lại sau yêu cầu bổ sung.');
  }
  return { kyBaoCao: period, phienBan: (prior?.phienBan ?? 0) + 1, lyDoNopBu: reason?.trim() || null };
}
