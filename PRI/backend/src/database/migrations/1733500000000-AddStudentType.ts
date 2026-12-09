import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddStudentType1733500000000 implements MigrationInterface {
  name = 'AddStudentType1733500000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "users_student_type_enum" AS ENUM ('DZIENNY', 'ZAOCZNY')
    `);
    await queryRunner.query(`
      ALTER TABLE "users"
      ADD COLUMN "student_type" "users_student_type_enum" NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
      DROP COLUMN "student_type"
    `);
    await queryRunner.query(`
      DROP TYPE "users_student_type_enum"
    `);
  }
}
