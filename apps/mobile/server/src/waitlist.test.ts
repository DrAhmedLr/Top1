import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Client } from '@libsql/client';
import { eq } from 'drizzle-orm';
import { createDatabase, LATEST_SCHEMA_VERSION, type AppDatabase } from './db/index.js';
import { schemaMigrations, waitlistEntries } from './db/schema.js';
import { generateId, generateOpaqueToken, hashToken } from './lib/auth.js';
import { appRouter } from './routers/index.js';

describe('@top1/server waitlist migration & invite-only auth gate', () => {
  let client: Client;
  let db: AppDatabase;

  beforeAll(async () => {
    const conn = await createDatabase(':memory:');
    client = conn.client;
    db = conn.db;
  });

  afterAll(() => {
    client.close();
  });

  it('applies migration 005_waitlist_and_invites and enforces unique event/email', async () => {
    expect(LATEST_SCHEMA_VERSION).toBe('005_waitlist_and_invites');
    const migrations = await db
      .select()
      .from(schemaMigrations)
      .where(eq(schemaMigrations.version, '005_waitlist_and_invites'));
    expect(migrations.length).toBe(1);

    const now = new Date().toISOString();
    const rawToken = generateOpaqueToken(32);
    await db.insert(waitlistEntries).values({
      id: generateId('wl'),
      eventSlug: 'casablanca-01',
      fullName: 'Youssef Test',
      email: 'youssef@top1.test',
      phone: '0612345678',
      city: 'Casablanca',
      discipline: 'calisthenics',
      experienceLevel: 'advanced',
      sex: 'male',
      age: 24,
      bodyweightKg: 74,
      benchmarksJson: JSON.stringify({ pushups: 50, pullups: 18 }),
      estimatedTopPercent: 6.4,
      estimatedTier: '10%',
      filmingConsent: true,
      canAttendSunday: true,
      status: 'accepted',
      inviteTokenHash: hashToken(rawToken),
      inviteExpiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      db.insert(waitlistEntries).values({
        id: generateId('wl'),
        eventSlug: 'casablanca-01',
        fullName: 'Duplicate User',
        email: 'youssef@top1.test',
        phone: '0612345679',
        createdAt: now,
        updatedAt: now,
      }),
    ).rejects.toThrow();

    const [found] = await db
      .select()
      .from(waitlistEntries)
      .where(eq(waitlistEntries.inviteTokenHash, hashToken(rawToken)));
    expect(found?.email).toBe('youssef@top1.test');
    expect(found?.inviteTokenHash).not.toBe(rawToken);
  });

  it('blocks public auth.signUp in production unless TOP1_OPEN_SIGNUP is true', async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevOpen = process.env.TOP1_OPEN_SIGNUP;
    process.env.NODE_ENV = 'production';
    delete process.env.TOP1_OPEN_SIGNUP;

    try {
      const caller = appRouter.createCaller({ db });
      await expect(
        caller.auth.signUp({
          email: 'blocked@top1.test',
          password: 'password123',
          displayName: 'Blocked User',
          rankingSex: 'Male',
          age: 25,
          heightCm: 178,
          bodyweightKg: 76,
          unitWeight: 'kg',
          unitMeasure: 'cm',
          fitnessGoal: 'build_muscle',
          experienceLevel: 'intermediate',
          weeklyWorkoutGoal: 4,
        }),
      ).rejects.toThrow(/invitation-only/i);
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      if (prevOpen !== undefined) process.env.TOP1_OPEN_SIGNUP = prevOpen;
    }
  });
});
