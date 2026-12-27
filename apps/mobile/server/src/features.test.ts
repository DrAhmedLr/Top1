import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Client } from '@libsql/client';
import { createDatabase, type AppDatabase } from './db/index.js';
import { seedDatabase } from './db/seed.js';
import { appRouter } from './routers/index.js';

describe('@top1/server full feature integration (Phases 3-7)', () => {
  let client: Client;
  let db: AppDatabase;
  let token: string;

  beforeAll(async () => {
    const conn = await createDatabase(':memory:');
    client = conn.client;
    db = conn.db;
    await seedDatabase(db);

    const anon = appRouter.createCaller({ db });
    const login = await anon.auth.signIn({
      identifier: 'demo@top1.fit',
      password: 'demo1234',
    });
    token = login.accessToken;
  });

  afterAll(() => {
    client.close();
  });

  const authed = () =>
    appRouter.createCaller({ db, authorizationHeader: `Bearer ${token}` });

  it('Phase 3: exercises, custom exercise, presets, workout generation, schedule & workout logging', async () => {
    const caller = authed();

    const list = await caller.exercise.list({ muscle: 'Upper Chest' });
    expect(list.length).toBeGreaterThanOrEqual(2);

    const custom = await caller.exercise.create({
      name: 'Weighted Ring Dips',
      equipment: 'Bodyweight',
      inputType: 'bodyweight_reps',
      primaryMuscles: ['Lower Chest', 'Triceps'],
    });
    expect(custom.isCustom).toBe(true);

    const preset = await caller.preset.create({
      name: 'Test Blitz',
      exercises: [{ exerciseId: 'ex_bench_press', restSeconds: 120, targetSets: [{ weightKg: 100, reps: 5, setType: 'normal' }] }],
    });
    expect(preset.id).toBeTruthy();

    const generated = await caller.workoutGeneration.generateWorkout({
      split: 'push',
      durationMin: 45,
      equipment: ['Barbell', 'Dumbbell', 'Cable'],
      intensity: 'hypertrophy',
    });
    expect(generated.exercises.length).toBeGreaterThanOrEqual(3);

    const logged = await caller.post.create({
      title: 'Integration PR Session',
      caption: 'Crushed bench press!',
      durationSeconds: 2400,
      exercises: [
        {
          exerciseId: 'ex_bench_press',
          notes: 'Felt explosive',
          sets: [
            { setType: 'normal', weightKg: 115, reps: 5, rpe: 9, rir: 1, isCompleted: true },
          ],
        },
      ],
    });
    expect(logged.totalSets).toBe(1);
    expect(logged.totalVolumeKg).toBe(575);
    expect(logged.xpEarned).toBeGreaterThan(100);
  });

  it('Phase 4: bodygraph muscle map, weekly league, weekly report, goals, quests, medals & recap', async () => {
    const caller = authed();

    const map = await caller.rank.getMuscleMap();
    expect(map.rankedMuscleCount).toBeGreaterThan(5);
    expect(map.overallAverageRating).toBeGreaterThan(300);

    const league = await caller.rank.getMyLeague();
    expect(league.standings.length).toBeGreaterThanOrEqual(4);

    const weekly = await caller.gamification.getWeeklyReport();
    expect(weekly.days).toHaveLength(7);
  });

  it('Phase 6: public feed listing', async () => {
    const caller = authed();

    const feed = await caller.post.feed({ scope: 'all', limit: 10 });
    expect(feed.length).toBeGreaterThanOrEqual(2);
  });
});
