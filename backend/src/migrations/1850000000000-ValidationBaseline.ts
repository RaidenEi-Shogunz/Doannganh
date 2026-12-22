import { MigrationInterface, QueryRunner } from 'typeorm';

export class ValidationBaseline1850000000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    // An earlier snapshot cannot be independently reconstructed from today's timetable.
    await q.query('ALTER TABLE doi_chieu_canh_bao ADD canh_bao_thoi_gian boolean');
  }
  async down(q: QueryRunner) {
    await q.query('ALTER TABLE doi_chieu_canh_bao DROP canh_bao_thoi_gian');
  }
}
