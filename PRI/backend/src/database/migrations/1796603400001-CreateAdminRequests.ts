import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAdminRequests1796603400001 implements MigrationInterface {
  name = 'CreateAdminRequests1796603400001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "admin_requests_status_enum" AS ENUM ('pending', 'approved', 'rejected');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "admin_requests" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "text" text NOT NULL,
        "status" "admin_requests_status_enum" NOT NULL DEFAULT 'pending',
        "admin_note" text,
        "reviewed_by_id" uuid,
        "reviewed_at" TIMESTAMPTZ,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_admin_requests_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_admin_requests_user" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_admin_requests_reviewed_by" FOREIGN KEY ("reviewed_by_id")
          REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_admin_requests_user_id_status"
      ON "admin_requests" ("user_id", "status")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_admin_requests_user_id_status"`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS "admin_requests"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "admin_requests_status_enum"`);
  }
}
