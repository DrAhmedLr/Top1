import { sql } from 'drizzle-orm';
import { schemaMigrations } from '../db/schema.js';
import { publicProcedure, router } from '../trpc.js';

export const healthRouter = router({
  healthCheck: publicProcedure.query(async ({ ctx }) => {
    let dbOk = false;
    let schemaVersion = 'unknown';
    try {
      await ctx.db.run(sql`SELECT 1`);
      dbOk = true;
      const rows = await ctx.db
        .select({ version: schemaMigrations.version })
        .from(schemaMigrations);
      if (rows.length > 0) {
        schemaVersion = rows.map((r) => r.version).sort().slice(-1)[0] ?? 'unknown';
      }
    } catch {
      dbOk = false;
    }

    return {
      status: dbOk ? ('ok' as const) : ('degraded' as const),
      app: 'TOP1% API',
      version: '1.0.0',
      dbOk,
      schemaVersion,
      emailConfigured: Boolean(process.env.RESEND_API_KEY),
      timestamp: new Date().toISOString(),
    };
  }),
});
