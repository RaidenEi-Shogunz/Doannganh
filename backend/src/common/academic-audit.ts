import { EntityManager } from 'typeorm';

export async function recordDecision(manager: EntityManager, actor: string, type: string,
  key: string, before: unknown, after: unknown, reason?: string) {
  await manager.query(
    'INSERT INTO lich_su_hoc_vu(nguoi_thuc_hien,loai,doi_tuong,truoc,sau,ly_do) VALUES ($1,$2,$3,$4,$5,$6)',
    [actor,type,key,before == null ? null : JSON.stringify(before),JSON.stringify(after),reason?.trim() || null],
  );
}
