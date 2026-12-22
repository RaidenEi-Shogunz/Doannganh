import { MigrationInterface, QueryRunner } from 'typeorm';

export class SessionRevision1780000000000 implements MigrationInterface {
  async up(runner: QueryRunner) {
    await runner.query(`
      ALTER TABLE nguoi_dung ADD COLUMN phien_dang_nhap integer NOT NULL DEFAULT 0;
      CREATE FUNCTION revoke_account_sessions() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        NEW.phien_dang_nhap := OLD.phien_dang_nhap + 1;
        RETURN NEW;
      END $$;
      CREATE TRIGGER revoke_account_sessions BEFORE UPDATE ON nguoi_dung
        FOR EACH ROW WHEN (OLD.mat_khau_hash IS DISTINCT FROM NEW.mat_khau_hash
          OR OLD.vai_tro IS DISTINCT FROM NEW.vai_tro
          OR (NEW.trang_thai = 'Locked' AND OLD.trang_thai IS DISTINCT FROM NEW.trang_thai))
        EXECUTE FUNCTION revoke_account_sessions();
    `);
  }

  async down(runner: QueryRunner) {
    await runner.query(`
      DROP TRIGGER revoke_account_sessions ON nguoi_dung;
      DROP FUNCTION revoke_account_sessions();
      ALTER TABLE nguoi_dung DROP COLUMN phien_dang_nhap;
    `);
  }
}
