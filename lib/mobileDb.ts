import { createDatabase, type AppDatabase } from '@/apps/mobile/server/src/db/index';
import { seedDatabase } from '@/apps/mobile/server/src/db/seed';

let dbReadyPromise: Promise<AppDatabase> | null = null;

export class DatabaseUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseUnavailableError';
  }
}

export function getMobileDb(): Promise<AppDatabase> {
  if (!dbReadyPromise) {
    dbReadyPromise = (async () => {
      const configuredUrl =
        process.env.TOP1_MOBILE_DATABASE_URL ||
        process.env.TURSO_DATABASE_URL ||
        process.env.DATABASE_URL;
      const authToken =
        process.env.TOP1_MOBILE_DATABASE_AUTH_TOKEN ||
        process.env.TURSO_AUTH_TOKEN ||
        undefined;
      if (
        !configuredUrl &&
        process.env.VERCEL === '1' &&
        process.env.TOP1_ALLOW_EPHEMERAL_SQLITE !== 'true'
      ) {
        throw new DatabaseUnavailableError(
          'Persistent TOP1_MOBILE_DATABASE_URL (or TURSO_DATABASE_URL) must be configured in production.'
        );
      }
      const dbUrl =
        configuredUrl ||
        (process.env.VERCEL === '1' ? 'file:/tmp/top1-mobile.db' : 'file:./.next/top1-mobile.db');
      const { db } = await createDatabase(dbUrl, authToken);
      // Skip catalog seeding on remote Turso/Vercel cold starts (run `npm run db:seed` at deploy time).
      if (process.env.VERCEL !== '1' || dbUrl.startsWith('file:')) {
        await seedDatabase(db);
      }
      return db;
    })().catch((err) => {
      dbReadyPromise = null;
      throw err;
    });
  }
  return dbReadyPromise;
}
