import { MigrationInterface, QueryRunner } from 'typeorm';

export class LearnerSupport1810000000000 implements MigrationInterface {
  async up(runner: QueryRunner) {
    await runner.query(`
      ALTER TABLE de_tai ADD dinh_huong varchar(16) CHECK(dinh_huong IN ('NghienCuu','UngDung')),
        ADD ngay_giao_de_tai date, ADD can_cu_giao varchar(300),
        ADD thang_luan_van smallint CHECK(thang_luan_van BETWEEN 1 AND 36),
        ADD CONSTRAINT ck_giao_de_tai CHECK (
          num_nonnulls(dinh_huong,ngay_giao_de_tai,can_cu_giao,thang_luan_van) IN (0,4)
          AND (dinh_huong <> 'NghienCuu' OR thang_luan_van >= 6));
      ALTER TABLE dangky_monhoc ADD tin_chi_dang_ky int;
      UPDATE dangky_monhoc dk SET tin_chi_dang_ky=mh.so_tin_chi FROM mon_hoc mh WHERE mh.ma_mh=dk.ma_mh;
      ALTER TABLE dangky_monhoc ALTER COLUMN tin_chi_dang_ky SET NOT NULL;
      CREATE FUNCTION snapshot_course_credits() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        SELECT so_tin_chi INTO STRICT NEW.tin_chi_dang_ky FROM mon_hoc WHERE ma_mh=NEW.ma_mh;
        RETURN NEW;
      END $$;
      CREATE TRIGGER snapshot_course_credits BEFORE INSERT ON dangky_monhoc
        FOR EACH ROW EXECUTE FUNCTION snapshot_course_credits();

      CREATE TABLE ho_tro_hoc_vu (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        ma_dt uuid NOT NULL REFERENCES de_tai(ma_dt),
        ma_gv uuid NOT NULL REFERENCES giang_vien(ma_gv),
        nguoi_giao uuid NOT NULL REFERENCES nguoi_dung(ma_nd),
        ke_hoach text NOT NULL CHECK(btrim(ke_hoach)<>''),
        han date NOT NULL, tao_luc timestamptz NOT NULL DEFAULT now(),
        trang_thai varchar(16) NOT NULL DEFAULT 'DangThucHien'
          CHECK(trang_thai IN ('DangThucHien','ChoDuyet','CanBoSung','HoanTat')),
        phien_ban int NOT NULL DEFAULT 1,
        truoc jsonb NOT NULL, sau jsonb, hoan_tat_luc timestamptz,
        CHECK((trang_thai='HoanTat') = (hoan_tat_luc IS NOT NULL))
      );
      CREATE UNIQUE INDEX uq_ho_tro_mo ON ho_tro_hoc_vu(ma_dt) WHERE trang_thai<>'HoanTat';
      CREATE INDEX idx_ho_tro_gv ON ho_tro_hoc_vu(ma_gv,han);
      CREATE TABLE su_kien_ho_tro (
        ma_ho_tro uuid NOT NULL REFERENCES ho_tro_hoc_vu(id),
        phien_ban int NOT NULL, ma_nd uuid NOT NULL REFERENCES nguoi_dung(ma_nd),
        thao_tac varchar(16) NOT NULL, ma_td uuid REFERENCES tien_do(ma_td), noi_dung text NOT NULL CHECK(btrim(noi_dung)<>''),
        tao_luc timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(ma_ho_tro,phien_ban)
      );
    `);
  }
  async down(runner: QueryRunner) {
    await runner.query(`
      DROP TABLE su_kien_ho_tro, ho_tro_hoc_vu;
      DROP TRIGGER snapshot_course_credits ON dangky_monhoc;
      DROP FUNCTION snapshot_course_credits();
      ALTER TABLE dangky_monhoc DROP COLUMN tin_chi_dang_ky;
      ALTER TABLE de_tai DROP COLUMN dinh_huong, DROP COLUMN ngay_giao_de_tai,
        DROP COLUMN can_cu_giao, DROP COLUMN thang_luan_van;
    `);
  }
}
