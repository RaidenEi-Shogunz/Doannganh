import { MigrationInterface, QueryRunner } from 'typeorm';

export class RepairCatalogSequences1760000000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DO $$
BEGIN
  LOCK TABLE chuyen_nganh, mon_hoc IN SHARE ROW EXCLUSIVE MODE;
  IF (SELECT COALESCE(MAX(ma_cn), 0) FROM chuyen_nganh) >=
     (SELECT last_value + is_called::int FROM chuyen_nganh_ma_cn_seq) THEN
    PERFORM setval('chuyen_nganh_ma_cn_seq', MAX(ma_cn)) FROM chuyen_nganh;
  END IF;
  IF (SELECT COALESCE(MAX(ma_mh), 0) FROM mon_hoc) >=
     (SELECT last_value + is_called::int FROM mon_hoc_ma_mh_seq) THEN
    PERFORM setval('mon_hoc_ma_mh_seq', MAX(ma_mh)) FROM mon_hoc;
  END IF;
END $$;`);
  }

  async down(): Promise<void> {
    // Allocated identifiers must remain valid when reverting the migration.
  }
}
