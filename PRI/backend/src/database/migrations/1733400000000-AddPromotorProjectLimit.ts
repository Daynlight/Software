import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPromotorProjectLimit1733400000000 implements MigrationInterface {
  name = 'AddPromotorProjectLimit1733400000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
      ADD COLUMN IF NOT EXISTS "max_projects" integer NOT NULL DEFAULT 0
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
      DROP COLUMN IF EXISTS "max_projects"
    `);
  }
}
