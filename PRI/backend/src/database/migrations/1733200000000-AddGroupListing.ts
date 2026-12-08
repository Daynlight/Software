import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddGroupListing1733200000000 implements MigrationInterface {
  name = 'AddGroupListing1733200000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "groups"
      ADD COLUMN "is_listed" boolean NOT NULL DEFAULT true
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "groups"
      DROP COLUMN "is_listed"
    `);
  }
}
