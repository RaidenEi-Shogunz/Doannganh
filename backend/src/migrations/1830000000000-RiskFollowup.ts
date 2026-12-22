import { MigrationInterface, QueryRunner } from 'typeorm';

export class RiskFollowup1830000000000 implements MigrationInterface {
  async up(r: QueryRunner) {
    await r.query(`CREATE TABLE doi_chieu_canh_bao (
      ma_dt uuid REFERENCES de_tai(ma_dt), ky int CHECK (ky>0), quy_tac varchar(16),
      ngay_chot date NOT NULL, han_bao_cao date NOT NULL, ngay_bat_dau date NOT NULL,
      canh_bao boolean NOT NULL, diem smallint NOT NULL CHECK(diem BETWEEN 0 AND 100),
      nguoi_chot uuid NOT NULL REFERENCES nguoi_dung(ma_nd),
      PRIMARY KEY(ma_dt,ky,quy_tac), CHECK(ngay_chot < han_bao_cao))`);
  }
  async down(r: QueryRunner) {
    await r.query('DROP TABLE doi_chieu_canh_bao');
  }
}
