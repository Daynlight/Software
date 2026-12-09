import { Client } from 'pg';
import { AppDataSource } from '../src/database/data-source';

export default async function globalSetup(): Promise<void> {
  const database = process.env.DB_DATABASE ?? 'pri_test';

  if (!/(^|_)test$/.test(database)) {
    throw new Error(
      `Refusing to reset non-test database "${database}". Set DB_DATABASE to a database whose name ends with _test.`,
    );
  }

  const admin = new Client({
    host: process.env.DB_HOST ?? '127.0.0.1',
    port: Number(process.env.DB_PORT ?? 7432),
    user: process.env.DB_USER ?? process.env.USER,
    password: process.env.DB_PASSWORD ?? '',
    database: 'postgres',
  });

  await admin.connect();
  const existing = await admin.query(
    'SELECT 1 FROM pg_database WHERE datname = $1',
    [database],
  );
  if (existing.rowCount === 0) {
    await admin.query(`CREATE DATABASE "${database}"`);
  }
  await admin.end();

  await AppDataSource.initialize();
  await AppDataSource.query('DROP SCHEMA public CASCADE');
  await AppDataSource.query('CREATE SCHEMA public');
  await AppDataSource.runMigrations({ transaction: 'each' });
  await AppDataSource.query(`
    INSERT INTO academic_years (
      year, min_users_in_group, max_users_in_group,
      group_creation_starts_at, project_starts_at,
      defense_registration_starts_at, defense_starts_at, ends_at, is_active
    ) VALUES (
      '2026/27', 1, 6,
      now() - interval '10 days', now() + interval '20 days',
      now() + interval '30 days', now() + interval '40 days', NULL, true
    )
    ON CONFLICT (year) DO UPDATE SET is_active = true,
      min_users_in_group = 1,
      max_users_in_group = 6,
      group_creation_starts_at = now() - interval '10 days',
      project_starts_at = now() + interval '20 days',
      defense_registration_starts_at = now() + interval '30 days',
      defense_starts_at = now() + interval '40 days',
      ends_at = NULL
  `);
  await AppDataSource.destroy();
}
