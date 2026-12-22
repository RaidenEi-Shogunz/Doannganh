import { MigrationInterface, QueryRunner } from 'typeorm';

export class CohortCurriculum1790000000000 implements MigrationInterface {
  async up(runner: QueryRunner) {
    await runner.query(`
      CREATE TABLE chuong_trinh_khoa (
        ma_cn integer NOT NULL REFERENCES chuyen_nganh(ma_cn),
        khoa text NOT NULL,
        tin_chi integer CHECK (tin_chi >= 0),
        mon_bat_buoc jsonb NOT NULL,
        PRIMARY KEY (ma_cn, khoa)
      );

      CREATE FUNCTION capture_cohort_curriculum(major_id integer, cohort_name text)
      RETURNS void LANGUAGE plpgsql AS $$
      DECLARE target integer;
      BEGIN
        IF major_id IS NULL THEN RETURN; END IF;
        SELECT so_tin_chi_hoc_phan INTO STRICT target FROM chuyen_nganh
          WHERE ma_cn = major_id FOR SHARE;
        INSERT INTO chuong_trinh_khoa (ma_cn, khoa, tin_chi, mon_bat_buoc)
        SELECT major_id, lower(btrim(coalesce(cohort_name, ''))), target,
          COALESCE(jsonb_agg(jsonb_build_object('maMh', ma_mh, 'tenMh', ten_mh) ORDER BY ma_mh), '[]'::jsonb)
        FROM mon_hoc WHERE loai_hp = 'BatBuoc' AND (ma_cn = major_id OR ma_cn IS NULL)
        ON CONFLICT (ma_cn, khoa) DO NOTHING;
      END $$;

      CREATE FUNCTION capture_learner_curriculum() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        PERFORM capture_cohort_curriculum(NEW.ma_chuyen_nganh, NEW.khoa_hoc);
        RETURN NEW;
      END $$;
      CREATE TRIGGER capture_learner_curriculum BEFORE INSERT OR UPDATE OF ma_chuyen_nganh, khoa_hoc
        ON hoc_vien FOR EACH ROW EXECUTE FUNCTION capture_learner_curriculum();

      SELECT capture_cohort_curriculum(ma_chuyen_nganh, khoa_hoc)
        FROM (SELECT DISTINCT ma_chuyen_nganh, khoa_hoc FROM hoc_vien) existing;

      CREATE FUNCTION fill_pending_cohort_credits() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        UPDATE chuong_trinh_khoa SET tin_chi = NEW.so_tin_chi_hoc_phan
          WHERE ma_cn = NEW.ma_cn AND tin_chi IS NULL;
        RETURN NEW;
      END $$;
      CREATE TRIGGER fill_pending_cohort_credits AFTER UPDATE OF so_tin_chi_hoc_phan
        ON chuyen_nganh FOR EACH ROW WHEN (NEW.so_tin_chi_hoc_phan IS NOT NULL)
        EXECUTE FUNCTION fill_pending_cohort_credits();
    `);
  }

  async down(runner: QueryRunner) {
    await runner.query(`
      DROP TRIGGER fill_pending_cohort_credits ON chuyen_nganh;
      DROP FUNCTION fill_pending_cohort_credits();
      DROP TRIGGER capture_learner_curriculum ON hoc_vien;
      DROP FUNCTION capture_learner_curriculum();
      DROP FUNCTION capture_cohort_curriculum(integer, text);
      DROP TABLE chuong_trinh_khoa;
    `);
  }
}
