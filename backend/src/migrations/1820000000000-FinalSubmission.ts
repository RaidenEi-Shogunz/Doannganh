import { MigrationInterface, QueryRunner } from 'typeorm';

export class FinalSubmission1820000000000 implements MigrationInterface {
  async up(runner: QueryRunner) {
    await runner.query(`
      CREATE TABLE ban_sau_bao_ve (
        ma_dt uuid NOT NULL REFERENCES de_tai(ma_dt),
        phien_ban int NOT NULL CHECK(phien_ban>0),
        file_url varchar(255) NOT NULL, sha256 char(64) NOT NULL,
        giai_trinh text NOT NULL CHECK(btrim(giai_trinh)<>''),
        ngay_nop timestamptz NOT NULL DEFAULT now(),
        ket_qua varchar(16) CHECK(ket_qua IN ('DaDuyet','CanBoSung')),
        nguoi_duyet uuid REFERENCES giang_vien(ma_gv), nhan_xet text, ngay_duyet timestamptz,
        PRIMARY KEY(ma_dt,phien_ban),
        CHECK(num_nonnulls(ket_qua,nguoi_duyet,nhan_xet,ngay_duyet) IN (0,4))
      );
      CREATE UNIQUE INDEX uq_ban_sau_bao_ve ON ban_sau_bao_ve(ma_dt)
        WHERE ket_qua IS DISTINCT FROM 'CanBoSung';
    `);
  }
  async down(runner: QueryRunner) {
    await runner.query('DROP TABLE ban_sau_bao_ve');
  }
}
