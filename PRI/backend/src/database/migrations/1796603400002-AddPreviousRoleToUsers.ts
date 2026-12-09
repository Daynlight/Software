import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPreviousRoleToUsers1796603400002 implements MigrationInterface {
  name = 'AddPreviousRoleToUsers1796603400002';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ADD "previous_role" "users_role_enum"`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "previous_role"`);
  }
}
