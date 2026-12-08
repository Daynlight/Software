import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateGroupsMemberCountCheckConstraint1765209600000
  implements MigrationInterface
{
  name = 'UpdateGroupsMemberCountCheckConstraint1765209600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "groups" DROP CONSTRAINT IF EXISTS "CHK_groups_member_count"`,
    );
    await queryRunner.query(
      `ALTER TABLE "groups" ADD CONSTRAINT "CHK_groups_member_count" CHECK ("member_count" >= 1)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "groups" DROP CONSTRAINT IF EXISTS "CHK_groups_member_count"`,
    );
    await queryRunner.query(
      `ALTER TABLE "groups" ADD CONSTRAINT "CHK_groups_member_count" CHECK ((("member_count" >= 1) AND ("member_count" <= 6)))`,
    );
  }
}
