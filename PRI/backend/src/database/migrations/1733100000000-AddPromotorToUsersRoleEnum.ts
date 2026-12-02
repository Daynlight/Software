import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPromotorToUsersRoleEnum1733100000000
  implements MigrationInterface
{
  name = 'AddPromotorToUsersRoleEnum1733100000000';
  transaction = false;

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "users_role_enum" ADD VALUE IF NOT EXISTS 'PROMOTOR'`,
    );

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TYPE "group_members_role_enum" ADD VALUE IF NOT EXISTS 'PROMOTOR';
      EXCEPTION
        WHEN undefined_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      ALTER TABLE "groups"
      ADD COLUMN IF NOT EXISTS "promotor_id" uuid NULL
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "groups"
        ADD CONSTRAINT "FK_groups_promotor" FOREIGN KEY ("promotor_id")
          REFERENCES "users"("id") ON DELETE SET NULL;
      EXCEPTION
        WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_groups_promotor_id"
      ON "groups" ("promotor_id")
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "promotor_requests_status_enum" AS ENUM (
          'PENDING',
          'ACCEPTED_BY_PROMOTOR',
          'ACCEPTED',
          'REJECTED'
        );
      EXCEPTION
        WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      ALTER TYPE "promotor_requests_status_enum"
      ADD VALUE IF NOT EXISTS 'ACCEPTED_BY_PROMOTOR'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "promotor_requests" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "group_id" uuid NOT NULL,
        "promotor_id" uuid NOT NULL,
        "created_by_id" uuid,
        "status" "promotor_requests_status_enum" NOT NULL DEFAULT 'PENDING',
        "message" text,
        "promotor_responded_at" TIMESTAMPTZ,
        "group_responded_at" TIMESTAMPTZ,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_promotor_requests_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_promotor_requests_group" FOREIGN KEY ("group_id")
          REFERENCES "groups"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_promotor_requests_promotor" FOREIGN KEY ("promotor_id")
          REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_promotor_requests_created_by" FOREIGN KEY ("created_by_id")
          REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      ALTER TABLE "promotor_requests"
      ADD COLUMN IF NOT EXISTS "promotor_responded_at" TIMESTAMPTZ
    `);

    await queryRunner.query(`
      ALTER TABLE "promotor_requests"
      ADD COLUMN IF NOT EXISTS "group_responded_at" TIMESTAMPTZ
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_promotor_requests_group_id"
      ON "promotor_requests" ("group_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_promotor_requests_promotor_id"
      ON "promotor_requests" ("promotor_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_promotor_requests_status"
      ON "promotor_requests" ("status")
    `);

    await queryRunner.query(`
      DROP INDEX IF EXISTS "UQ_promotor_requests_group_pending"
    `);

    await queryRunner.query(`
      DROP INDEX IF EXISTS "UQ_promotor_requests_group_promotor_pending"
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_promotor_requests_group_promotor_active"
      ON "promotor_requests" ("group_id", "promotor_id")
      WHERE "status" IN ('PENDING', 'ACCEPTED_BY_PROMOTOR')
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "UQ_promotor_requests_group_promotor_active"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "UQ_promotor_requests_group_promotor_pending"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "UQ_promotor_requests_group_pending"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_promotor_requests_status"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_promotor_requests_promotor_id"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_promotor_requests_group_id"`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS "promotor_requests"`);
    await queryRunner.query(
      `DROP TYPE IF EXISTS "promotor_requests_status_enum"`,
    );

    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_groups_promotor_id"`,
    );
    await queryRunner.query(`
      ALTER TABLE "groups"
      DROP CONSTRAINT IF EXISTS "FK_groups_promotor"
    `);
    await queryRunner.query(`
      ALTER TABLE "groups"
      DROP COLUMN IF EXISTS "promotor_id"
    `);

    await queryRunner.query(`
      CREATE TYPE "users_role_enum_old" AS ENUM ('STUDENT', 'OTHER')
    `);
    await queryRunner.query(`
      ALTER TABLE "users"
      ALTER COLUMN "role" DROP DEFAULT,
      ALTER COLUMN "role" TYPE "users_role_enum_old"
        USING (
          CASE
            WHEN "role"::text = 'PROMOTOR' THEN 'OTHER'
            ELSE "role"::text
          END
        )::"users_role_enum_old",
      ALTER COLUMN "role" SET DEFAULT 'OTHER'
    `);
    await queryRunner.query(`DROP TYPE "users_role_enum"`);
    await queryRunner.query(
      `ALTER TYPE "users_role_enum_old" RENAME TO "users_role_enum"`,
    );
  }
}
