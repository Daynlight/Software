import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUserMaxProjectsAndFields1733707626000
  implements MigrationInterface
{
  name = 'AddUserMaxProjectsAndFields1733707626000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add previous_role enum column if not yet created
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_type t
          JOIN pg_namespace n ON n.oid = t.typnamespace
          WHERE t.typname = 'users_previous_role_enum'
        ) THEN
          CREATE TYPE "public"."users_previous_role_enum" AS ENUM ('STUDENT', 'PROMOTOR', 'OTHER');
        END IF;
      END
      $$;
    `);

    await queryRunner.query(`
      ALTER TABLE "users"
      ADD COLUMN IF NOT EXISTS "previous_role" "public"."users_previous_role_enum"
    `);

    // Add max_projects column
    await queryRunner.query(`
      ALTER TABLE "users"
      ADD COLUMN IF NOT EXISTS "max_projects" integer NOT NULL DEFAULT 0
    `);

    // Add student_type enum column
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_type t
          JOIN pg_namespace n ON n.oid = t.typnamespace
          WHERE t.typname = 'users_student_type_enum'
        ) THEN
          CREATE TYPE "public"."users_student_type_enum" AS ENUM ('DZIENNY', 'ZAOCZNY');
        END IF;
      END
      $$;
    `);

    await queryRunner.query(`
      ALTER TABLE "users"
      ADD COLUMN IF NOT EXISTS "student_type" "public"."users_student_type_enum"
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users" DROP COLUMN IF EXISTS "student_type"
    `);
    await queryRunner.query(`
      ALTER TABLE "users" DROP COLUMN IF EXISTS "max_projects"
    `);
    await queryRunner.query(`
      ALTER TABLE "users" DROP COLUMN IF EXISTS "previous_role"
    `);
    await queryRunner.query(`
      DROP TYPE IF EXISTS "public"."users_student_type_enum"
    `);
    await queryRunner.query(`
      DROP TYPE IF EXISTS "public"."users_previous_role_enum"
    `);
  }
}
