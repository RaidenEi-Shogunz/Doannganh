import { MigrationInterface, QueryRunner } from 'typeorm';

export class RiskCohort1870000000000 implements MigrationInterface {
  async up(runner:QueryRunner) {
    // Old observations have no verified cohort as of the observation date.
    await runner.query(`ALTER TABLE doi_chieu_canh_bao ADD khoa_khi_chot text;
      CREATE INDEX ON doi_chieu_canh_bao(quy_tac,khoa_khi_chot,han_bao_cao)`);
  }
  async down(runner:QueryRunner) {
    await runner.query('ALTER TABLE doi_chieu_canh_bao DROP COLUMN khoa_khi_chot');
  }
}
