import { MigrationInterface, QueryRunner } from 'typeorm';

export class RequestDecisions1880000000000 implements MigrationInterface {
  async up(runner: QueryRunner) {
    // Earlier refusals reused y_kien_gvhd. Retain that column verbatim for old records.
    await runner.query(`ALTER TABLE don_hoc_vu
      ADD COLUMN ly_do_tu_choi text,
      ADD COLUMN ghi_chu_duyet text`);
  }

  async down(runner: QueryRunner) {
    // Never discard a decision when returning to a schema with only one comment field.
    await runner.query(`DO $$ BEGIN
      IF EXISTS (SELECT 1 FROM don_hoc_vu WHERE ly_do_tu_choi IS NOT NULL OR ghi_chu_duyet IS NOT NULL)
      THEN RAISE EXCEPTION 'Hãy lưu trữ quyết định học vụ trước khi hạ phiên bản'; END IF;
    END $$;
    ALTER TABLE don_hoc_vu DROP COLUMN ghi_chu_duyet, DROP COLUMN ly_do_tu_choi`);
  }
}
