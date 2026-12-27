import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getMobileDb } from '@/lib/mobileDb';
import {
  insertCronJobRun,
  queryMaturedGoalForecasts,
} from '@/apps/mobile/server/src/lib/webQueries';
import {
  DEFAULT_POPULATION_PARAMS,
  runSelfOptimizationCycle,
  SELF_OPTIMIZATION_VERSION,
  type ProspectiveCohortRecord,
} from '@/lib/selfOptimization';

export const dynamic = 'force-dynamic';
const reply = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });

function secretsMatch(expected: string, provided: string | null): boolean {
  if (!expected || !provided) return false;
  const expectedDigest = crypto.createHash('sha256').update(`Bearer ${expected}`).digest();
  const providedDigest = crypto.createHash('sha256').update(provided).digest();
  return crypto.timingSafeEqual(expectedDigest, providedDigest);
}

async function logCronRun(status: 'succeeded' | 'unconfigured' | 'failed', summary: unknown) {
  try {
    const db = await getMobileDb();
    await insertCronJobRun(db, {
      jobName: 'self-optimize',
      status,
      details: summary,
    });
  } catch (err) {
    console.error('[cron/self-optimize] failed to write cron_job_runs audit row', err);
  }
}

/**
 * Weekly self-optimization evaluation endpoint (triggered by Vercel Cron with CRON_SECRET).
 * Reads matured consenting prospective goal forecasts from libSQL, runs
 * chronological fit/holdout Brier evaluation, and persists the evaluation audit record.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET ?? '';
  const authHeader = request.headers.get('authorization');
  if (!secretsMatch(secret, authHeader)) {
    return reply({ error: 'Unauthorized cron request.' }, 401);
  }

  const checkedAt = new Date().toISOString();
  try {
    const db = await getMobileDb();
    const rows = await queryMaturedGoalForecasts(db, 2000);

    const records: ProspectiveCohortRecord[] = rows.map((row) => ({
      athleteId: row.userId,
      metric: row.metric,
      modelVersion: row.modelVersion || DEFAULT_POPULATION_PARAMS.modelVersion,
      issuedAt: row.issuedAt,
      predictedProbability: row.issuedProbability,
      baselineProbability: row.baselineProbability,
      reachedOnTime: typeof row.reached === 'boolean' ? row.reached : null,
    }));

    const result = runSelfOptimizationCycle({ records });

    await logCronRun('succeeded', {
      version: SELF_OPTIMIZATION_VERSION,
      decision: result.decision,
      sampleSize: records.length,
      checkedAt,
    });

    return reply({ ok: true, configured: true, status: 'succeeded', checkedAt, ...result });
  } catch {
    await logCronRun('failed', {
      version: SELF_OPTIMIZATION_VERSION,
      reason: 'Self-optimization cycle threw an unexpected error.',
      checkedAt,
    });
    return reply({ ok: false, error: 'Self-optimization cycle failed.' }, 500);
  }
}
