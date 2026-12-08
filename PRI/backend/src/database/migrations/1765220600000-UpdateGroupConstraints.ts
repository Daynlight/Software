import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateGroupConstraints1765220600000 implements MigrationInterface {
  name = 'UpdateGroupConstraints1765220600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "groups" ADD COLUMN IF NOT EXISTS "max_members" smallint`,
    );
    await queryRunner.query(
      `ALTER TABLE "groups" DROP CONSTRAINT IF EXISTS "CHK_groups_max_members"`,
    );
    await queryRunner.query(
      `ALTER TABLE "groups" DROP CONSTRAINT IF EXISTS "CHK_groups_promotor_not_leader"`,
    );
    await queryRunner.query(
      `ALTER TABLE "groups" DROP CONSTRAINT IF EXISTS "CHK_groups_member_count"`,
    );
    await queryRunner.query(
      `ALTER TABLE "groups" ADD CONSTRAINT "CHK_groups_member_count" CHECK ("member_count" >= 1)`,
    );
    await queryRunner.query(
      `ALTER TABLE "groups" ADD CONSTRAINT "CHK_groups_promotor_not_leader" CHECK ("promotor_id" IS NULL OR "promotor_id" <> "leader_id")`,
    );
    await queryRunner.query(
      `ALTER TABLE "groups" ADD CONSTRAINT "CHK_groups_max_members" CHECK ("max_members" IS NULL OR ("max_members" >= 1 AND "max_members" >= "member_count"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "groups" DROP CONSTRAINT IF EXISTS "CHK_groups_max_members"`,
    );
    await queryRunner.query(
      `ALTER TABLE "groups" DROP CONSTRAINT IF EXISTS "CHK_groups_promotor_not_leader"`,
    );
    await queryRunner.query(
      `ALTER TABLE "groups" DROP CONSTRAINT IF EXISTS "CHK_groups_member_count"`,
    );
    await queryRunner.query(
      `ALTER TABLE "groups" DROP COLUMN IF EXISTS "max_members"`,
    );
    await queryRunner.query(
      `ALTER TABLE "groups" ADD CONSTRAINT "CHK_groups_member_count" CHECK ((("member_count" >= 1) AND ("member_count" <= 6)))`,
    );
  }
}
