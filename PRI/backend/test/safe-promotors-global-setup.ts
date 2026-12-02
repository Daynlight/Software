import { AppDataSource } from '../src/database/data-source';
import globalSetup from './global-setup';

// Prevent running destructive database setup against the dev database.
export default async function safePromotorsGlobalSetup(): Promise<void> {
  const wanted = process.env.DB_DATABASE;
  const actual = AppDataSource.options.database;
  if (!wanted || !/(^|_)test$/.test(wanted) || actual !== wanted) {
    throw new Error(
      `Unsafe test database configuration: DB_DATABASE=${JSON.stringify(wanted)}, AppDataSource.database=${JSON.stringify(actual)}. Both must match a name ending with _test.`,
    );
  }
  await globalSetup();
}
