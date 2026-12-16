import { MigrationInterface, QueryRunner } from 'typeorm';

export class StudentAds1796603400003 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
    CREATE TABLE student_ads (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      about varchar(1000) NOT NULL,
      skills varchar(300) NOT NULL,
      interests varchar(300) NOT NULL,
      published_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE student_ad_invitations (
      ad_id uuid REFERENCES student_ads(id) ON DELETE CASCADE,
      group_id uuid REFERENCES groups(id) ON DELETE CASCADE,
      PRIMARY KEY (ad_id, group_id)
    );
    CREATE FUNCTION withdraw_ad_on_join() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      PERFORM 1 FROM users WHERE id = NEW.user_id FOR UPDATE;
      DELETE FROM student_ads WHERE user_id = NEW.user_id;
      RETURN NEW;
    END;
    $$;
    CREATE TRIGGER withdraw_ad_on_join AFTER INSERT OR UPDATE OF user_id ON group_members
      FOR EACH ROW EXECUTE FUNCTION withdraw_ad_on_join();
  `);
  }
  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`
    DROP TRIGGER withdraw_ad_on_join ON group_members;
    DROP FUNCTION withdraw_ad_on_join();
    DROP TABLE student_ad_invitations, student_ads;
  `);
  }
}
