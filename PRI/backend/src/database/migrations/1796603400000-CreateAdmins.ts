import { MigrationInterface, QueryRunner } from 'typeorm';
import * as bcrypt from 'bcrypt';

export class CreateAdmins1796603400000 implements MigrationInterface {
  name = 'CreateAdmins1796603400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "admins" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "email" character varying NOT NULL,
        "name" character varying,
        "password" character varying NOT NULL,
        "isActive" boolean NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_admins_email" UNIQUE ("email"),
        CONSTRAINT "PK_admins_id" PRIMARY KEY ("id")
      )
    `);

    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;

    if (!email || !password) {
      console.warn(
        '[CreateAdmins] ADMIN_EMAIL / ADMIN_PASSWORD not set - skipping initial admin',
      );
      return;
    }
    if (password.length < 8) {
      throw new Error(
        '[CreateAdmins] ADMIN_PASSWORD must be at least 8 characters',
      );
    }

    const hash = await bcrypt.hash(password, 12);
    await queryRunner.query(
      `INSERT INTO "admins" ("email", "name", "password")
       VALUES ($1, $2, $3)
       ON CONFLICT ("email") DO NOTHING`,
      [email, 'Admin', hash],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "admins"`);
  }
}
