import { MigrationInterface, QueryRunner } from 'typeorm';

export class Refactor1733268600000 implements MigrationInterface {
  name = 'Refactor1733268600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "academic_years" (
        "year" character varying(20) NOT NULL,
        "min_users_in_group" integer NOT NULL,
        "max_users_in_group" integer NOT NULL,
        "group_creation_starts_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "project_starts_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "defense_registration_starts_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "defense_starts_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "ends_at" TIMESTAMP WITH TIME ZONE,
        "is_active" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "CHK_academic_years_min_users" CHECK ("min_users_in_group" >= 1),
        CONSTRAINT "CHK_academic_years_max_users" CHECK ("max_users_in_group" >= "min_users_in_group"),
        CONSTRAINT "PK_academic_years" PRIMARY KEY ("year")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "academic_years"`);
  }
}
