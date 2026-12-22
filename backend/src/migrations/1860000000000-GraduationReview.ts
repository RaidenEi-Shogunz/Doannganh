import { MigrationInterface, QueryRunner } from 'typeorm';

export class GraduationReview1860000000000 implements MigrationInterface {
  async up(runner: QueryRunner) {
    await runner.query(`
      CREATE TABLE doi_chieu_tot_nghiep (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        ma_dt uuid NOT NULL REFERENCES de_tai(ma_dt),
        ma_hv uuid NOT NULL REFERENCES hoc_vien(ma_hv),
        nguoi_lap uuid NOT NULL REFERENCES nguoi_dung(ma_nd),
        ngay_lap timestamptz NOT NULL DEFAULT now(),
        so_quyet_dinh varchar(100) NOT NULL,
        ngay_quyet_dinh date NOT NULL,
        file_url varchar(255) NOT NULL,
        hash_quyet_dinh char(64) NOT NULL,
        hash_ban_cuoi char(64) NOT NULL,
        nguoi_duyet uuid REFERENCES nguoi_dung(ma_nd),
        ngay_duyet timestamptz,
        nhan_xet varchar(500),
        trang_thai varchar(15) NOT NULL DEFAULT 'ChoDuyet',
        CHECK (nguoi_duyet IS NULL OR nguoi_duyet <> nguoi_lap),
        CHECK ((trang_thai = 'ChoDuyet' AND nguoi_duyet IS NULL AND ngay_duyet IS NULL AND nhan_xet IS NULL)
          OR (trang_thai IN ('XacNhan','TraLai') AND nguoi_duyet IS NOT NULL AND ngay_duyet IS NOT NULL
          AND nhan_xet IS NOT NULL AND length(trim(nhan_xet)) >= 8))
      );
      CREATE UNIQUE INDEX doi_chieu_tot_nghiep_hieu_luc ON doi_chieu_tot_nghiep(ma_hv)
        WHERE trang_thai IN ('ChoDuyet','XacNhan');
      CREATE INDEX doi_chieu_tot_nghiep_de_tai ON doi_chieu_tot_nghiep(ma_dt,ngay_lap DESC);
    `);
  }
  async down(runner: QueryRunner) {
    await runner.query('DROP TABLE doi_chieu_tot_nghiep');
  }
}
