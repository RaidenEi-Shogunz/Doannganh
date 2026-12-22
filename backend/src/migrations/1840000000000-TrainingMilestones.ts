import { MigrationInterface, QueryRunner } from 'typeorm';

export class TrainingMilestones1840000000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    // Do not infer a transitional policy or a submission date from a past council.
    await q.query(`
      ALTER TABLE hoc_vien ADD thang_chuan_thac_si smallint CHECK (thang_chuan_thac_si BETWEEN 1 AND 120);
      ALTER TABLE de_tai
        ADD quy_che_dao_tao varchar(15) CHECK (quy_che_dao_tao IN ('ChuyenTiep2021','ThongTu53')),
        ADD ngay_trinh_luan_an date,
        ADD tin_chi_de_an smallint CHECK (tin_chi_de_an BETWEEN 6 AND 9),
        ADD CONSTRAINT ck_de_an_2021 CHECK (quy_che_dao_tao <> 'ChuyenTiep2021' OR dinh_huong <> 'UngDung'
          OR (thang_luan_van >= 3 AND tin_chi_de_an IS NOT NULL));
    `);
  }
  async down(q: QueryRunner) {
    await q.query(`
      ALTER TABLE de_tai DROP CONSTRAINT ck_de_an_2021, DROP quy_che_dao_tao, DROP ngay_trinh_luan_an, DROP tin_chi_de_an;
      ALTER TABLE hoc_vien DROP thang_chuan_thac_si;
    `);
  }
}
