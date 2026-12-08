import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUserProfile1733500000000 implements MigrationInterface {
  name = 'AddUserProfile1733500000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" ADD COLUMN "about" text`);
    await queryRunner.query(
      `ALTER TABLE "users" ADD COLUMN "skills" varchar(300)`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "skills"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "about"`);
  }
}
