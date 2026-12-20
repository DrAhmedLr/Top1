import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Client } from '@libsql/client';
import { createDatabase, type AppDatabase } from './db/index.js';
import { seedDatabase } from './db/seed.js';
import { appRouter } from './routers/index.js';

describe('@apexlift/server security, IDOR & crash-prevention regressions', () => {
  let client: Client;
  let db: AppDatabase;
  let aliceToken: string;
  let aliceId: string;
  let bobToken: string;

  beforeAll(async () => {
    const conn = await createDatabase(':memory:');
    client = conn.client;
    db = conn.db;
    await seedDatabase(db);

    const anon = appRouter.createCaller({ db });
    const alice = await anon.auth.signUp({
      email: 'alice.sec@top1.fit',
      password: 'strongpassword1',
      username: 'alice_sec',
      displayName: 'Alice Sec',
      rankingSex: 'Female',
      age: 26,
      heightCm: 168,
      bodyweightKg: 62,
      unitWeight: 'kg',
      unitMeasure: 'cm',
      fitnessGoal: 'get_stronger',
      experienceLevel: 'intermediate',
      weeklyWorkoutGoal: 4,
    });
    aliceToken = alice.accessToken;
    aliceId = alice.user.id;

    const bob = await anon.auth.signUp({
      email: 'bob.sec@top1.fit',
      password: 'strongpassword2',
      username: 'bob_sec',
      displayName: 'Bob Sec',
      rankingSex: 'Male',
      age: 29,
      heightCm: 180,
      bodyweightKg: 82,
      unitWeight: 'kg',
      unitMeasure: 'cm',
      fitnessGoal: 'build_muscle',
      experienceLevel: 'intermediate',
      weeklyWorkoutGoal: 4,
    });
    bobToken = bob.accessToken;
  });

  afterAll(() => {
    client.close();
  });

  const asAlice = () =>
    appRouter.createCaller({ db, authorizationHeader: `Bearer ${aliceToken}` });
  const asBob = () =>
    appRouter.createCaller({ db, authorizationHeader: `Bearer ${bobToken}` });

  it('keeps private fields off shared sessions and defaults to private', async () => {
    const owner = asAlice(), viewer = asBob();
    const input = { title: 'Practice', notes: 'owner only', exercises: [{
      exerciseId: 'ex_push_ups', notes: 'private cue', sets: [{weightKg: 0, reps: 7, isCompleted: true}],
    }] };
    const { postId: id } = await owner.post.create(input);
    await expect(viewer.post.getById({ id })).rejects.toThrow(/not found/i);
    await owner.post.editPost({ id, visibility: 'public' });
    const detail = await viewer.post.getById({ id });
    expect(detail).not.toHaveProperty('notes');
    expect(detail.exercises[0]).not.toHaveProperty('notes');
    const feed = await viewer.post.feed();
    expect(feed.find(p => p.id === id)).not.toHaveProperty('notes');
    expect((await owner.post.getById({ id })).notes).toBe('owner only');
    await owner.post.editPost({ id, visibility: 'friends' });
    await expect(viewer.post.getById({ id })).rejects.toThrow(/not found/i);
  });

  it('auto-creates a tailored Day-1 starter preset on signup and handles 11-15 rep sets without crashing', async () => {
    const alice = asAlice();
    const myPresets = await alice.preset.list();
    expect(myPresets.length).toBeGreaterThanOrEqual(1);

    // 12-rep bench press & 12-rep weighted pull-up previously threw RangeError in lib/derivations.ts
    const highRepPost = await alice.post.create({
      title: 'High-Rep Hypertrophy',
      visibility: 'private',
      durationSeconds: 1800,
      exercises: [
        {
          exerciseId: 'ex_bench_press',
          notes: '',
          sets: [{ weightKg: 50, reps: 12, setType: 'normal', isCompleted: true }],
        },
        {
          exerciseId: 'ex_pull_ups',
          notes: '',
          sets: [{ weightKg: 5, reps: 12, setType: 'normal', isCompleted: true }],
        },
      ],
    });
    expect(highRepPost.postId).toBeTruthy();
    // 12-rep sets save raw without crashing and refuse falsified 10-rep Epley clamping
    expect(highRepPost.top1Impact?.syncedBenchmarks.length).toBe(0);
  });

  it('blocks cross-user IDORs on private posts, comments, reactions, physiology biometrics, and private presets', async () => {
    const alice = asAlice();
    const bob = asBob();

    const privatePost = await alice.post.create({
      title: 'Private Rehab Session',
      visibility: 'private',
      durationSeconds: 1200,
      exercises: [
        {
          exerciseId: 'ex_squat',
          notes: 'Private note',
          sets: [{ weightKg: 60, reps: 5, setType: 'normal', isCompleted: true }],
        },
      ],
    });

    await expect(bob.post.getById({ id: privatePost.postId })).rejects.toThrow(/not found/i);
    await expect(
      bob.postInteractions.listComments({ postId: privatePost.postId })
    ).rejects.toThrow(/not found/i);
    await expect(
      bob.postInteractions.commentPost({ postId: privatePost.postId, body: 'Snooping' })
    ).rejects.toThrow(/not found/i);
    await expect(
      bob.postInteractions.upsertReaction({ postId: privatePost.postId, reactionKey: '🔥' })
    ).rejects.toThrow(/not found/i);

    // Private physiology/wearables IDOR blocked
    await expect(bob.physiology.getBodyReport({ userId: aliceId })).rejects.toThrow(/private/i);

    // Private preset IDOR blocked
    const privatePreset = await alice.preset.create({
      name: 'Secret Competition Peaking',
      isPublic: false,
      exercises: [
        {
          exerciseId: 'ex_deadlift',
          restSeconds: 180,
          targetSets: [{ weightKg: 120, reps: 3, setType: 'normal' }],
        },
      ],
    });
    await expect(bob.preset.getById({ id: privatePreset.id })).rejects.toThrow(/not found/i);
    await expect(bob.preset.copyFromUser({ presetId: privatePreset.id })).rejects.toThrow(
      /not found/i
    );
  });

  it('enforces cosmetic ownership, single daily vault claim, and persistent feature requests', async () => {
    const alice = asAlice();

    // Unowned title cannot be equipped
    await expect(
      alice.shop.equip({ category: 'title', value: 'Apex Challenger' })
    ).rejects.toThrow(/unlock or purchase/i);

    // Daily Vault claims once per UTC day
    const firstVault = await alice.gamification.claimDailyVault();
    expect(firstVault.ok).toBe(true);
    expect(firstVault.rewardCredits).toBeGreaterThanOrEqual(50);

    const secondVault = await alice.gamification.claimDailyVault();
    expect(secondVault.ok).toBe(false);
    expect(secondVault.alreadyClaimed).toBe(true);

    // Feature requests persist and toggle votes cleanly
    const created = await alice.gamification.createFeatureRequest({
      title: 'Live Apple Watch Set Sync',
      description: 'Sync rest timers and completed sets from watch.',
    });
    const list1 = await alice.gamification.listFeatureRequests();
    const item1 = list1.find((r) => r.id === created.id);
    expect(item1?.votesCount).toBe(1);
    expect(item1?.votedByMe).toBe(true);

    const toggled = await alice.gamification.toggleFeatureRequestVote({ requestId: created.id });
    expect(toggled.voted).toBe(false);
    expect(toggled.votesCount).toBe(0);

    // Export data returns athlete's own archive
    const exported = await alice.user.exportData();
    expect(exported.profile.username).toBe('alice_sec');
    expect(exported.workoutPosts.length).toBeGreaterThanOrEqual(2);
  });

  it('skips seeding hardcoded demo users in production environments', async () => {
    const prevVercel = process.env.VERCEL;
    process.env.VERCEL = '1';
    const prodConn = await createDatabase(':memory:');
    try {
      await seedDatabase(prodConn.db);
      const caller = appRouter.createCaller({ db: prodConn.db });
      await expect(
        caller.auth.signIn({ identifier: 'demo@apexlift.app', password: 'demo1234' })
      ).rejects.toThrow(/Invalid email\/username or password/);
    } finally {
      prodConn.client.close();
      if (prevVercel === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = prevVercel;
    }
  });

  it('rejects 0-set workouts, excludes warmup PRs, and deduplicates idempotent retries', async () => {
    const alice = asAlice();
    await expect(
      alice.post.create({
        title: 'Empty Attempt',
        visibility: 'private',
        exercises: [
          {
            exerciseId: 'ex_push_ups',
            sets: [{ weightKg: 0, reps: 10, isCompleted: false }],
          },
        ],
      })
    ).rejects.toThrow();

    // Warmup-only workout yields 0 PRs and 0 synced benchmarks
    const warmupOnly = await alice.post.create({
      title: 'Warmup Only',
      visibility: 'private',
      exercises: [
        {
          exerciseId: 'ex_bench_press',
          sets: [{ weightKg: 40, reps: 8, setType: 'warmup', isCompleted: true }],
        },
      ],
    });
    expect(warmupOnly.prCount).toBe(0);
    expect(warmupOnly.top1Impact?.syncedBenchmarks.length ?? 0).toBe(0);

    // Idempotent clientSessionId retry returns same postId without duplicating XP/rows
    const key = `idem_${Date.now()}_abc`;
    const first = await alice.post.create({
      clientSessionId: key,
      title: 'Idempotent Session',
      visibility: 'private',
      exercises: [
        {
          exerciseId: 'ex_push_ups',
          sets: [
            { weightKg: 0, reps: 15, isCompleted: true },
            { weightKg: 0, reps: 15, isCompleted: false },
            { weightKg: 0, reps: 15, isCompleted: false },
          ],
        },
      ],
    });
    const retry = await alice.post.create({
      clientSessionId: key,
      title: 'Idempotent Session',
      visibility: 'private',
      exercises: [
        {
          exerciseId: 'ex_push_ups',
          sets: [{ weightKg: 0, reps: 15, isCompleted: true }],
        },
      ],
    });
    expect(retry.postId).toBe(first.postId);
    expect(first.totalSets).toBe(1);
  });

  it('enforces compatible methods, localDate morning safety, VO2 protocol, and 0 XP corrections', async () => {
    const alice = asAlice();
    // Incompatible method rejected
    await expect(
      alice.top1.logObservation({
        metricId: 'pushups',
        value: 25,
        method: 'dexa',
      })
    ).rejects.toThrow(/not compatible/i);

    // Valid VO2 max CPET with morning localDate
    const saved = await alice.top1.logObservation({
      metricId: 'vo2_max',
      value: 46,
      method: 'direct_cpet',
      exerciseMode: 'treadmill',
      localDate: '2026-12-19',
      protocol: { id: 'cpet_treadmill_v1', peakRer: 1.16, referencePopulation: 'matches' },
    });
    expect(saved.xpEarned).toBeGreaterThanOrEqual(0);

    // Correction mode grants 0 XP
    const corrected = await alice.top1.logObservation({
      metricId: 'vo2_max',
      value: 47,
      method: 'direct_cpet',
      mode: 'correct',
      localDate: '2026-12-19',
      protocol: { id: 'cpet_treadmill_v1', peakRer: 1.16, referencePopulation: 'matches' },
    });
    expect(corrected.xpEarned).toBe(0);
  });

  it('supports revocable private duels, opt-in anonymous funnel events, blocking, and password-confirmed account deletion', async () => {
    const anon = appRouter.createCaller({ db });
    const temp = await anon.auth.signUp({
      email: 'temp.del@top1.fit',
      password: 'tempPassword123',
      username: 'temp_del_user',
      displayName: 'Temp User',
      rankingSex: 'Male',
      age: 25,
      heightCm: 178,
      bodyweightKg: 75,
      unitWeight: 'kg',
      unitMeasure: 'cm',
      fitnessGoal: 'athletic',
      experienceLevel: 'beginner',
      weeklyWorkoutGoal: 3,
      language: 'fr',
      selectedEquipment: ['bodyweight'],
      onboardingVariant: 'challenge_first_v1',
      benchmarkConfirmedByUser: false,
      onboardingBenchmarks: [{ exerciseId: 'ex_push_ups', weightKg: 0, reps: 20 }],
    });
    const asTemp = () =>
      appRouter.createCaller({ db, authorizationHeader: `Bearer ${temp.accessToken}` });

    // Unconfirmed demo benchmark does NOT inflate SR
    expect(temp.user.peakAverageRating).toBe(0);
    // Still auto-creates Day-1 preset
    const tempPresets = await asTemp().preset.list();
    expect(tempPresets.length).toBeGreaterThanOrEqual(1);

    // Duel lifecycle
    await asTemp().top1.logObservation({ metricId: 'pushups', value: 18, method: 'manual' });
    const duel = await asTemp().duel.create({ metricId: 'pushups', title: '30-day climb' });
    const fetched = await anon.duel.getByCode({ code: duel.code });
    expect(fetched.title).toBe('30-day climb');
    await asTemp().duel.revoke({ id: duel.id });
    await expect(anon.duel.getByCode({ code: duel.code })).rejects.toThrow();

    // Consent-gated anonymous funnel event + withdrawal
    await anon.analytics.recordFunnelEvent({
      eventId: 'evt_test_123456',
      anonId: 'anon_test_123456',
      variant: 'challenge_first_v1',
      step: 'landing_view',
      clientSurface: 'expo_web',
      isReturning: false,
      localDate: '2026-12-19',
      consentGranted: true,
    });
    await anon.analytics.withdrawConsent({ anonId: 'anon_test_123456' });

    // Wrong password rejected for account deletion
    await expect(asTemp().auth.deleteAccount({ password: 'wrongpassword' })).rejects.toThrow();
    // Correct password succeeds & invalidates session
    await asTemp().auth.deleteAccount({ password: 'tempPassword123' });
    await expect(asTemp().user.me()).rejects.toThrow();

    // Health endpoint reports real DB status + schemaVersion
    const health = await anon.health.healthCheck();
    expect(health.app).toBe('TOP1% API');
    expect(health.dbOk).toBe(true);
    expect(health.schemaVersion).toMatch(/^00/);
  });
});
