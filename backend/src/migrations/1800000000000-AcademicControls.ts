import { MigrationInterface, QueryRunner } from 'typeorm';

export class AcademicControls1800000000000 implements MigrationInterface {
  async up(runner: QueryRunner) {
    await runner.query(`
      ALTER TABLE giang_vien ADD so_thac_si_dang_hd numeric(6,1) NOT NULL DEFAULT 0;
      CREATE INDEX idx_de_tai_gvhd2 ON de_tai(ma_gvhd2) WHERE ma_gvhd2 IS NOT NULL;
      CREATE VIEW tai_thac_si AS
        SELECT supervisors.gv, sum(CASE WHEN dt.ma_gvhd2 IS NULL THEN 1.0 ELSE 0.5 END) AS tai
        FROM de_tai dt JOIN hoc_vien hv ON hv.ma_hv=dt.ma_hv
        CROSS JOIN LATERAL (VALUES (dt.ma_gvhd),(dt.ma_gvhd2)) supervisors(gv)
        WHERE supervisors.gv IS NOT NULL AND hv.trinh_do='ThacSi'
        AND dt.trang_thai IN ('DaDuyet','DangThucHien','DuDKBaoVe','DuDieuKienBaoVe','DangBaoVe','KhongDat')
        GROUP BY supervisors.gv;
      UPDATE giang_vien g SET so_thac_si_dang_hd=v.tai FROM tai_thac_si v WHERE g.ma_gv=v.gv;
      CREATE FUNCTION sync_master_load() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        UPDATE giang_vien g SET so_thac_si_dang_hd=coalesce((SELECT tai FROM tai_thac_si WHERE gv=g.ma_gv),0)
        WHERE g.ma_gv IN (OLD.ma_gvhd, OLD.ma_gvhd2, NEW.ma_gvhd, NEW.ma_gvhd2);
        RETURN NULL;
      END $$;
      CREATE TRIGGER sync_master_load AFTER INSERT OR UPDATE OR DELETE ON de_tai
        FOR EACH ROW EXECUTE FUNCTION sync_master_load();

      ALTER TABLE hoc_vien ADD ngay_cong_nhan date, ADD thang_chuan int CHECK(thang_chuan BETWEEN 36 AND 48),
        ADD thang_toi_da int CHECK(thang_toi_da BETWEEN 36 AND 120),
        ADD can_cu_dao_tao varchar(200);
      ALTER TABLE tien_do ADD ky_bao_cao int CHECK (ky_bao_cao > 0),
        ADD phien_ban int NOT NULL DEFAULT 1 CHECK(phien_ban > 0),
        ADD ly_do_nop_bu varchar(500), ADD nguoi_duyet uuid REFERENCES nguoi_dung(ma_nd) ON DELETE SET NULL,
        ADD ngay_duyet timestamptz;
      -- Do not infer a reporting period from the order of historical submissions.
      CREATE UNIQUE INDEX uq_tien_do_ky ON tien_do(ma_dt,ky_bao_cao,phien_ban) WHERE ky_bao_cao IS NOT NULL;
      ALTER TABLE hoi_dong ADD truc_tuyen boolean NOT NULL DEFAULT false,
        ADD ngay_phan_bien date, ADD ngay_thanh_lap date, ADD ngay_cong_bo date, ADD can_cu_truc_tuyen varchar(300);
      ALTER TABLE dangky_monhoc ADD nguong_dat numeric(3,1) NOT NULL DEFAULT 5.5 CHECK(nguong_dat BETWEEN 0 AND 10);
      ALTER TABLE dangky_monhoc ADD can_cu_diem varchar(200) NOT NULL DEFAULT 'Ngưỡng mẫu 5,5 · cần đối chiếu quy chế trường';
      UPDATE dangky_monhoc SET nguong_dat=5.0, can_cu_diem='Bảo toàn điểm đã ghi nhận trước nâng cấp 03/12' WHERE diem IS NOT NULL;
      CREATE TABLE quy_che_diem_khoa (
        ma_cn integer NOT NULL REFERENCES chuyen_nganh(ma_cn), khoa varchar(50) NOT NULL,
        nguong_dat numeric(3,1) NOT NULL CHECK(nguong_dat IN (5.0,5.5)),
        can_cu varchar(200) NOT NULL CHECK(btrim(can_cu)<>''), PRIMARY KEY(ma_cn,khoa),
        CHECK(khoa=lower(btrim(khoa)) AND khoa<>'')
      );
      CREATE FUNCTION snapshot_grade_rule() RETURNS trigger LANGUAGE plpgsql AS $grade$
      DECLARE policy quy_che_diem_khoa;
      BEGIN
        SELECT q.* INTO policy FROM hoc_vien h JOIN quy_che_diem_khoa q
          ON h.ma_chuyen_nganh=q.ma_cn AND lower(btrim(h.khoa_hoc))=q.khoa WHERE h.ma_hv=NEW.ma_hv;
        IF FOUND THEN
          NEW.nguong_dat=policy.nguong_dat;
          NEW.can_cu_diem=policy.can_cu;
        END IF;
        RETURN NEW;
      END $grade$;
      CREATE TRIGGER snapshot_grade_rule BEFORE INSERT ON dangky_monhoc FOR EACH ROW EXECUTE FUNCTION snapshot_grade_rule();
      ALTER TABLE minh_chung_bao_ve ADD ma_bb uuid REFERENCES bai_bao_khoa_hoc(ma_bb),
        ADD vai_tro_xac_minh varchar(100), ADD can_cu_thay_the varchar(500);
      CREATE TABLE lop_hoc_phan (
        ma_mh int REFERENCES mon_hoc(ma_mh), hoc_ky varchar(20), tu_ngay date NOT NULL, den_ngay date NOT NULL,
        si_so int NOT NULL CHECK(si_so>0), PRIMARY KEY(ma_mh,hoc_ky), CHECK(tu_ngay<=den_ngay)
      );
      CREATE TABLE lich_su_hoc_vu (
        id bigserial PRIMARY KEY, loai varchar(40) NOT NULL, doi_tuong text NOT NULL,
        nguoi_thuc_hien uuid NOT NULL, luc timestamptz NOT NULL DEFAULT clock_timestamp(),
        truoc jsonb, sau jsonb NOT NULL, ly_do text
      );
      CREATE INDEX idx_lich_su_hoc_vu ON lich_su_hoc_vu(doi_tuong,id DESC);
    `);
  }

  async down(runner: QueryRunner) {
    await runner.query(`
      DROP TRIGGER sync_master_load ON de_tai;
      DROP FUNCTION sync_master_load();
      DROP VIEW tai_thac_si;
      DROP INDEX idx_de_tai_gvhd2;
      ALTER TABLE giang_vien DROP so_thac_si_dang_hd;
      ALTER TABLE hoc_vien DROP ngay_cong_nhan, DROP thang_chuan, DROP thang_toi_da, DROP can_cu_dao_tao;
      ALTER TABLE tien_do DROP ky_bao_cao, DROP phien_ban, DROP ly_do_nop_bu, DROP nguoi_duyet, DROP ngay_duyet;
      ALTER TABLE hoi_dong DROP truc_tuyen, DROP ngay_phan_bien, DROP ngay_thanh_lap, DROP ngay_cong_bo, DROP can_cu_truc_tuyen;
      DROP TRIGGER snapshot_grade_rule ON dangky_monhoc;
      DROP FUNCTION snapshot_grade_rule();
      DROP TABLE quy_che_diem_khoa;
      ALTER TABLE dangky_monhoc DROP nguong_dat, DROP can_cu_diem;
      ALTER TABLE minh_chung_bao_ve DROP ma_bb, DROP vai_tro_xac_minh, DROP can_cu_thay_the;
      DROP TABLE lop_hoc_phan;
      DROP TABLE lich_su_hoc_vu;
    `);
  }
}
