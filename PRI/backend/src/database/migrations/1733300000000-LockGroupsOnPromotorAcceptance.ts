import { MigrationInterface, QueryRunner } from 'typeorm';

export class LockGroupsOnPromotorAcceptance1733300000000
  implements MigrationInterface
{
  name = 'LockGroupsOnPromotorAcceptance1733300000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      WITH accepted_requests AS (
        SELECT DISTINCT ON (request.group_id)
          request.group_id,
          request.promotor_id
        FROM "promotor_requests" request
        INNER JOIN "groups" group_record
          ON group_record.id = request.group_id
        WHERE request.status = 'ACCEPTED_BY_PROMOTOR'
          AND group_record.promotor_id IS NULL
        ORDER BY
          request.group_id,
          request.promotor_responded_at ASC NULLS LAST,
          request.created_at ASC,
          request.id ASC
      )
      UPDATE "groups" group_record
      SET promotor_id = accepted_requests.promotor_id
      FROM accepted_requests
      WHERE group_record.id = accepted_requests.group_id
    `);

    await queryRunner.query(`
      UPDATE "promotor_requests" request
      SET status = 'ACCEPTED', updated_at = now()
      FROM "groups" group_record
      WHERE request.group_id = group_record.id
        AND request.promotor_id = group_record.promotor_id
        AND request.status = 'ACCEPTED_BY_PROMOTOR'
    `);

    await queryRunner.query(`
      DELETE FROM "promotor_requests" request
      USING "groups" group_record
      WHERE request.group_id = group_record.id
        AND group_record.promotor_id IS NOT NULL
        AND request.status IN ('PENDING', 'ACCEPTED_BY_PROMOTOR')
    `);

    await queryRunner.query(`
      UPDATE "join_requests" join_request
      SET
        status = 'CANCELLED',
        decided_by = group_record.promotor_id,
        decided_at = now(),
        updated_at = now()
      FROM "groups" group_record
      WHERE join_request.group_id = group_record.id
        AND group_record.promotor_id IS NOT NULL
        AND join_request.status = 'PENDING'
    `);
  }

  async down(): Promise<void> {
    // A confirmed promotor assignment is a persistent business decision.
  }
}
