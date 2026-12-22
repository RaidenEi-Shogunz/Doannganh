import { MigrationInterface, QueryRunner } from 'typeorm';

export class AdmissionNoticeDate1770000000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE hoc_vien ADD COLUMN ngay_thong_bao_tuyen_sinh date');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE hoc_vien DROP COLUMN ngay_thong_bao_tuyen_sinh');
  }
}
