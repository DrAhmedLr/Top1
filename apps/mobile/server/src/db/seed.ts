import { eq, sql } from 'drizzle-orm';
import {
  addDays,
  buildProgram,
  dayInZone,
  evaluate,
  overallPerformance,
  type AdaptiveConfig,
  type PersonalWorkspace,
} from '@top1/engine';
import {
  buildTop1WorkoutEventFromPost,
  calculateExerciseRank,
  CANONICAL_EXERCISES,
  ratingToRank,
  topPercentToBadge,
  topPercentToRating,
} from '@top1/shared';
import { createDatabase, type AppDatabase } from './index.js';
import {
  bodyMeasurements,
  exerciseRanks,
  exercises,
  goals,
  metricObservations,
  personalWorkspaces,
  presetExercises,
  presets,
  rankHistory,
  trainingLedgerEvents,
  users,
  workoutExerciseLogs,
  workoutFolders,
  workoutPlans,
  workoutPosts,
  workoutSets,
} from './schema.js';
import { hashPassword } from '../lib/auth.js';

export async function seedDatabase(db: AppDatabase): Promise<void> {
  const now = new Date().toISOString();
  const allowDemoSeed =
    process.env.TOP1_SEED_DEMO_USERS === 'true' ||
    (process.env.NODE_ENV !== 'production' && process.env.VERCEL !== '1');

  const [exCountRow] = await db.select({ count: sql<number>`count(*)` }).from(exercises);
  if (Number(exCountRow?.count ?? 0) < CANONICAL_EXERCISES.length) {
    const coreRows = CANONICAL_EXERCISES.map((ex) => ({
      id: ex.id,
      name: ex.name,
      equipment: ex.equipment,
      inputType: ex.inputType,
      primaryMusclesJson: JSON.stringify(ex.primaryMuscles),
      secondaryMusclesJson: JSON.stringify(ex.secondaryMuscles),
      instructions: ex.instructions,
      maleBaseFactor: ex.maleBaseFactor,
      femaleBaseFactor: ex.femaleBaseFactor,
      includesBodyweight: ex.includesBodyweight,
      isRankable: ex.isRankable,
      createdAt: now,
    }));
    await db.insert(exercises).values(coreRows).onConflictDoNothing();
  }

  // Never seed demo accounts with hardcoded credentials in production/Vercel unless explicitly opted in
  if (!allowDemoSeed) {
    return;
  }

  const [existingDemo] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, 'usr_demo'))
    .limit(1);

  if (existingDemo) {
    await seedTop1DemoData(db, now);
    return;
  }

  const demoPass = hashPassword('demo1234');
  const seedUsers = [
    {
      id: 'usr_demo',
      email: 'demo@top1.fit',
      username: 'alexlifts',
      displayName: 'Alex Mercer',
      bio: 'Chasing Diamond Bench & 5x/week consistency.',
      sex: 'Male' as const,
      bw: 82,
      xp: 4820,
      streaks: 14,
      longestStreak: 28,
      totalWorkouts: 64,
      totalVolumeKg: 412500,
      peakRating: 565,
      referralCode: 'ALEX901',
      avatar: { skinTone: '#E0AC69', hairStyle: 'fade', hairColor: '#1F1A17', outfitColor: '#59B9F9', accessory: 'headphones', backgroundColor: '#1A1524' },
    },
    {
      id: 'usr_maya',
      email: 'maya@top1.fit',
      username: 'maya_strong',
      displayName: 'Maya Chen',
      bio: 'Powerbuilding & strength progression.',
      sex: 'Female' as const,
      bw: 62,
      xp: 7350,
      streaks: 23,
      longestStreak: 41,
      totalWorkouts: 112,
      totalVolumeKg: 540200,
      peakRating: 675,
      referralCode: 'MAYA204',
      avatar: { skinTone: '#F1C27D', hairStyle: 'long', hairColor: '#111111', outfitColor: '#B465D0', accessory: 'none', backgroundColor: '#252031' },
    },
    {
      id: 'usr_marcus',
      email: 'marcus@top1.fit',
      username: 'marcus_pr',
      displayName: 'Marcus Vance',
      bio: 'Heavy compounds only.',
      sex: 'Male' as const,
      bw: 91,
      xp: 9400,
      streaks: 9,
      longestStreak: 19,
      totalWorkouts: 148,
      totalVolumeKg: 980400,
      peakRating: 745,
      referralCode: 'MARC330',
      avatar: { skinTone: '#8D5524', hairStyle: 'buzz', hairColor: '#0F0F0F', outfitColor: '#D3A313', accessory: 'headband', backgroundColor: '#1A1524' },
    },
    {
      id: 'usr_elena',
      email: 'elena@top1.fit',
      username: 'elena_fit',
      displayName: 'Elena Brooks',
      bio: 'Hypertrophy & lower-body strength.',
      sex: 'Female' as const,
      bw: 59,
      xp: 3100,
      streaks: 6,
      longestStreak: 15,
      totalWorkouts: 45,
      totalVolumeKg: 215000,
      peakRating: 485,
      referralCode: 'ELEN412',
      avatar: { skinTone: '#FFDBAC', hairStyle: 'wavy', hairColor: '#6B3E26', outfitColor: '#5EDED6', accessory: 'glasses', backgroundColor: '#1A1524' },
    },
  ];

  for (const u of seedUsers) {
    const rankLabel = ratingToRank(u.peakRating).label;
    await db
      .insert(users)
      .values({
        id: u.id,
        email: u.email,
        passwordHash: demoPass,
        username: u.username,
        displayName: u.displayName,
        bio: u.bio,
        avatarConfigJson: JSON.stringify(u.avatar),
        rankingSex: u.sex,
        bodyweightKg: u.bw,
        experiencePoints: u.xp,
        credits: 650,
        streaks: u.streaks,
        longestStreak: u.longestStreak,
        lastWorkoutAt: now,
        peakAverageRank: rankLabel,
        peakAverageRating: u.peakRating,
        totalWorkouts: u.totalWorkouts,
        totalVolumeKg: u.totalVolumeKg,
        referralCode: u.referralCode,
        isPublicLeaderboard: true,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing();
  }

  await db
    .insert(workoutFolders)
    .values({ id: 'fld_ppl', userId: 'usr_demo', name: 'Push / Pull / Legs', sortOrder: 0, createdAt: now })
    .onConflictDoNothing();

  await db
    .insert(presets)
    .values([
      { id: 'prs_push', userId: 'usr_demo', folderId: 'fld_ppl', name: 'Heavy Push Day', description: 'Chest, shoulders & triceps strength focus', sortOrder: 0, createdAt: now, updatedAt: now },
      { id: 'prs_pull', userId: 'usr_demo', folderId: 'fld_ppl', name: 'Back & Biceps Pull', description: 'Lats, upper back, rear delts & arms', sortOrder: 1, createdAt: now, updatedAt: now },
      { id: 'prs_legs', userId: 'usr_demo', folderId: 'fld_ppl', name: 'Lower Strength & Hypertrophy', description: 'Quads, hamstrings, glutes & calves', sortOrder: 2, createdAt: now, updatedAt: now },
    ])
    .onConflictDoNothing();

  await db
    .insert(presetExercises)
    .values([
      { id: 'pe_1', presetId: 'prs_push', exerciseId: 'ex_bench_press', sortOrder: 0, restSeconds: 150, targetSetsJson: JSON.stringify([{ weightKg: 95, reps: 5 }, { weightKg: 95, reps: 5 }, { weightKg: 95, reps: 5 }]) },
      { id: 'pe_2', presetId: 'prs_push', exerciseId: 'ex_incline_db_press', sortOrder: 1, restSeconds: 120, targetSetsJson: JSON.stringify([{ weightKg: 34, reps: 8 }, { weightKg: 34, reps: 8 }, { weightKg: 34, reps: 8 }]) },
      { id: 'pe_3', presetId: 'prs_push', exerciseId: 'ex_lateral_raise', sortOrder: 2, restSeconds: 60, targetSetsJson: JSON.stringify([{ weightKg: 14, reps: 12 }, { weightKg: 14, reps: 12 }, { weightKg: 14, reps: 12 }]) },
      { id: 'pe_4', presetId: 'prs_push', exerciseId: 'ex_tricep_pushdown', sortOrder: 3, restSeconds: 75, targetSetsJson: JSON.stringify([{ weightKg: 32, reps: 12 }, { weightKg: 32, reps: 12 }, { weightKg: 32, reps: 10 }]) },
      { id: 'pe_5', presetId: 'prs_pull', exerciseId: 'ex_pull_ups', sortOrder: 0, restSeconds: 120, targetSetsJson: JSON.stringify([{ weightKg: 10, reps: 8 }, { weightKg: 10, reps: 8 }, { weightKg: 10, reps: 7 }]) },
      { id: 'pe_6', presetId: 'prs_pull', exerciseId: 'ex_barbell_row', sortOrder: 1, restSeconds: 120, targetSetsJson: JSON.stringify([{ weightKg: 85, reps: 8 }, { weightKg: 85, reps: 8 }, { weightKg: 85, reps: 8 }]) },
      { id: 'pe_7', presetId: 'prs_pull', exerciseId: 'ex_barbell_curl', sortOrder: 2, restSeconds: 75, targetSetsJson: JSON.stringify([{ weightKg: 40, reps: 10 }, { weightKg: 40, reps: 10 }]) },
      { id: 'pe_8', presetId: 'prs_legs', exerciseId: 'ex_squat', sortOrder: 0, restSeconds: 180, targetSetsJson: JSON.stringify([{ weightKg: 130, reps: 5 }, { weightKg: 130, reps: 5 }, { weightKg: 130, reps: 5 }]) },
      { id: 'pe_9', presetId: 'prs_legs', exerciseId: 'ex_rdl', sortOrder: 1, restSeconds: 120, targetSetsJson: JSON.stringify([{ weightKg: 110, reps: 8 }, { weightKg: 110, reps: 8 }, { weightKg: 110, reps: 8 }]) },
    ])
    .onConflictDoNothing();

  const demoLifts = [
    { exId: 'ex_bench_press', weightKg: 105, reps: 5 },
    { exId: 'ex_squat', weightKg: 142.5, reps: 5 },
    { exId: 'ex_deadlift', weightKg: 175, reps: 3 },
    { exId: 'ex_overhead_press', weightKg: 65, reps: 5 },
    { exId: 'ex_pull_ups', weightKg: 15, reps: 8 },
    { exId: 'ex_barbell_row', weightKg: 95, reps: 6 },
    { exId: 'ex_barbell_curl', weightKg: 45, reps: 8 },
    { exId: 'ex_tricep_pushdown', weightKg: 40, reps: 10 },
    { exId: 'ex_lateral_raise', weightKg: 16, reps: 12 },
    { exId: 'ex_calf_raise', weightKg: 100, reps: 12 },
    { exId: 'ex_cable_crunch', weightKg: 55, reps: 15 },
  ];

  for (const lift of demoLifts) {
    const ex = CANONICAL_EXERCISES.find((e) => e.id === lift.exId)!;
    const r = calculateExerciseRank({
      weightKg: lift.weightKg,
      reps: lift.reps,
      bodyweightKg: 82,
      sex: 'Male',
      standard: {
        maleBaseFactor: ex.maleBaseFactor,
        femaleBaseFactor: ex.femaleBaseFactor,
        includesBodyweight: ex.includesBodyweight,
      },
    });
    await db
      .insert(exerciseRanks)
      .values({
        id: `rnk_demo_${lift.exId}`,
        userId: 'usr_demo',
        exerciseId: lift.exId,
        peakE1rmKg: r.estimatedOneRmKg,
        peakRating: r.rating,
        rankTier: r.tier,
        rankDivision: r.division,
        achievedAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing();
  }

  for (let i = 5; i >= 0; i--) {
    const dt = new Date(Date.now() - i * 7 * 24 * 3600 * 1000).toISOString();
    const rating = 490 + (5 - i) * 15;
    const rank = ratingToRank(rating);
    await db
      .insert(rankHistory)
      .values({
        id: `rh_demo_${i}`,
        userId: 'usr_demo',
        exerciseId: null,
        rating,
        rankTier: rank.tier,
        rankDivision: rank.division,
        recordedAt: dt,
      })
      .onConflictDoNothing();
  }

  const postTime = new Date(Date.now() - 4 * 3600 * 1000).toISOString();
  await db
    .insert(workoutPosts)
    .values({
      id: 'pst_demo_1',
      userId: 'usr_demo',
      presetId: 'prs_push',
      title: 'Heavy Push Day — New Bench PR',
      caption: 'Locked in 105 kg x 5 clean reps.',
      durationSeconds: 3420,
      totalVolumeKg: 8420,
      totalSets: 14,
      visibility: 'public',
      muscleHeatmapJson: JSON.stringify({ 'Upper Chest': 580, 'Lower Chest': 580, 'Front Delt': 520, Triceps: 540 }),
      xpEarned: 240,
      startedAt: postTime,
      completedAt: postTime,
      createdAt: postTime,
    })
    .onConflictDoNothing();

  await db
    .insert(workoutExerciseLogs)
    .values({
      id: 'wel_demo_1',
      postId: 'pst_demo_1',
      exerciseId: 'ex_bench_press',
      sortOrder: 0,
      bestE1rmKg: 121.5,
      bestRating: 580,
      bestRankTier: 'Veteran',
      bestRankDivision: 3,
    })
    .onConflictDoNothing();

  await db
    .insert(workoutSets)
    .values([
      { id: 'ws_demo_1', exerciseLogId: 'wel_demo_1', setIndex: 0, setType: 'warmup', weightKg: 60, reps: 10, rpe: 6, isCompleted: true, isPr: false },
      { id: 'ws_demo_2', exerciseLogId: 'wel_demo_1', setIndex: 1, setType: 'normal', weightKg: 100, reps: 5, rpe: 8, isCompleted: true, isPr: false },
      { id: 'ws_demo_3', exerciseLogId: 'wel_demo_1', setIndex: 2, setType: 'normal', weightKg: 105, reps: 5, rpe: 9, isCompleted: true, isPr: true },
    ])
    .onConflictDoNothing();

  await db
    .insert(goals)
    .values([
      { id: 'gol_demo_1', userId: 'usr_demo', goalType: 'strength', title: '130 kg Bench Press 1RM', exerciseId: 'ex_bench_press', startingValue: 105, currentValue: 121.5, targetValue: 130, unit: 'kg', createdAt: now },
      { id: 'gol_demo_2', userId: 'usr_demo', goalType: 'consistency', title: 'Log 20 Workouts This Month', exerciseId: null, startingValue: 0, currentValue: 14, targetValue: 20, unit: 'workouts', createdAt: now },
    ])
    .onConflictDoNothing();

  await db
    .insert(bodyMeasurements)
    .values([
      { id: 'msr_demo_1', userId: 'usr_demo', metricType: 'Bodyweight', value: 83.2, unit: 'kg', recordedAt: new Date(Date.now() - 21 * 86400000).toISOString() },
      { id: 'msr_demo_2', userId: 'usr_demo', metricType: 'Bodyweight', value: 82.6, unit: 'kg', recordedAt: new Date(Date.now() - 10 * 86400000).toISOString() },
      { id: 'msr_demo_3', userId: 'usr_demo', metricType: 'Bodyweight', value: 82.0, unit: 'kg', recordedAt: now },
      { id: 'msr_demo_4', userId: 'usr_demo', metricType: 'Body Fat', value: 14.2, unit: '%', recordedAt: now },
      { id: 'msr_demo_5', userId: 'usr_demo', metricType: 'Waist', value: 81.5, unit: 'cm', recordedAt: now },
    ])
    .onConflictDoNothing();

  await db
    .insert(workoutPlans)
    .values({
      id: 'pln_demo_1',
      userId: 'usr_demo',
      name: 'Push / Pull / Legs Powerbuilding',
      goal: 'build_muscle',
      daysPerWeek: 4,
      durationWeeks: 8,
      currentWeek: 3,
      isActive: true,
      splitJson: JSON.stringify([
        { day: 'Mon', focus: 'Heavy Push Day' },
        { day: 'Tue', focus: 'Back & Biceps Pull' },
        { day: 'Thu', focus: 'Lower Strength & Hypertrophy' },
        { day: 'Fri', focus: 'Upper Power Mix' },
      ]),
      createdAt: now,
    })
    .onConflictDoNothing();

  await seedTop1DemoData(db, now);
}

async function seedTop1DemoData(db: AppDatabase, now: string): Promise<void> {
  const [existingObs] = await db
    .select({ id: metricObservations.id })
    .from(metricObservations)
    .where(eq(metricObservations.userId, 'usr_demo'))
    .limit(1);

  if (existingObs) return;

  const daysAgoIso = (days: number) => new Date(Date.now() - days * 86400000).toISOString();
  const demoObsSeed: Array<{
    id: string;
    metricId: string;
    value: number;
    unit: string;
    daysAgo: number;
    seq: number;
    method: string;
    exerciseMode?: string;
    bodyWeightKg?: number;
    protocol?: { id: string; peakRer?: number; referencePopulation?: string };
  }> = [
    { id: 'obs_demo_push_1', metricId: 'pushups', value: 30, unit: 'reps', daysAgo: 28, seq: 1, method: 'manual', bodyWeightKg: 82 },
    { id: 'obs_demo_push_2', metricId: 'pushups', value: 36, unit: 'reps', daysAgo: 14, seq: 2, method: 'manual', bodyWeightKg: 82 },
    { id: 'obs_demo_push_3', metricId: 'pushups', value: 42, unit: 'reps', daysAgo: 3, seq: 3, method: 'manual', bodyWeightKg: 82 },
    { id: 'obs_demo_bench_1', metricId: 'bench_1rm', value: 1.32, unit: '× BW', daysAgo: 30, seq: 4, method: 'direct_1rm', bodyWeightKg: 82 },
    { id: 'obs_demo_bench_2', metricId: 'bench_1rm', value: 1.44, unit: '× BW', daysAgo: 2, seq: 5, method: 'direct_1rm', bodyWeightKg: 82 },
    { id: 'obs_demo_dips_1', metricId: 'dips', value: 22, unit: 'reps', daysAgo: 5, seq: 6, method: 'manual', bodyWeightKg: 82 },
    { id: 'obs_demo_pullups_1', metricId: 'pullups', value: 18, unit: 'reps', daysAgo: 4, seq: 7, method: 'manual', bodyWeightKg: 82 },
    { id: 'obs_demo_hang_1', metricId: 'dead_hang', value: 105, unit: 's', daysAgo: 6, seq: 8, method: 'manual', bodyWeightKg: 82 },
    { id: 'obs_demo_grip_1', metricId: 'grip_strength', value: 57, unit: 'kg', daysAgo: 9, seq: 9, method: 'dynamometer_single_hand', bodyWeightKg: 82 },
    { id: 'obs_demo_squat_1', metricId: 'squat_1rm', value: 1.78, unit: '× BW', daysAgo: 5, seq: 10, method: 'direct_1rm', bodyWeightKg: 82 },
    { id: 'obs_demo_dead_1', metricId: 'deadlift_1rm', value: 2.12, unit: '× BW', daysAgo: 7, seq: 11, method: 'direct_1rm', bodyWeightKg: 82 },
    { id: 'obs_demo_cmj_1', metricId: 'cmj', value: 49, unit: 'cm', daysAgo: 10, seq: 12, method: 'manual', bodyWeightKg: 82 },
    { id: 'obs_demo_run5k_1', metricId: 'run_5k', value: 23.4, unit: 'min', daysAgo: 6, seq: 13, method: 'device', bodyWeightKg: 82 },
    { id: 'obs_demo_400m_1', metricId: 'sprint_400m', value: 64.5, unit: 's', daysAgo: 12, seq: 14, method: 'manual', bodyWeightKg: 82 },
    { id: 'obs_demo_sleep_1', metricId: 'total_sleep', value: 455, unit: 'min', daysAgo: 1, seq: 15, method: 'device' },
    { id: 'obs_demo_rhr_1', metricId: 'rhr', value: 53, unit: 'bpm', daysAgo: 1, seq: 16, method: 'device' },
    { id: 'obs_demo_hrv_1', metricId: 'hrv', value: 74, unit: 'ms', daysAgo: 1, seq: 17, method: 'device' },
    { id: 'obs_demo_bf_1', metricId: 'body_fat', value: 14.2, unit: '%', daysAgo: 4, seq: 18, method: 'dexa' },
    { id: 'obs_demo_whr_1', metricId: 'waist_height_ratio', value: 0.45, unit: 'ratio', daysAgo: 4, seq: 19, method: 'manual' },
    { id: 'obs_demo_apob_1', metricId: 'apob', value: 68, unit: 'mg/dL', daysAgo: 18, seq: 20, method: 'lab' },
    { id: 'obs_demo_hba1c_1', metricId: 'hba1c', value: 5.0, unit: '%', daysAgo: 18, seq: 21, method: 'lab' },
    { id: 'obs_demo_glucose_1', metricId: 'fasting_glucose', value: 84, unit: 'mg/dL', daysAgo: 18, seq: 22, method: 'lab' },
    { id: 'obs_demo_insulin_1', metricId: 'fasting_insulin', value: 4.1, unit: 'µIU/mL', daysAgo: 18, seq: 23, method: 'lab' },
    { id: 'obs_demo_hscrp_1', metricId: 'hscrp', value: 0.45, unit: 'mg/L', daysAgo: 18, seq: 24, method: 'lab' },
    { id: 'obs_demo_lpa_1', metricId: 'lpa', value: 38, unit: 'nmol/L', daysAgo: 18, seq: 25, method: 'lab' },
    { id: 'obs_demo_homo_1', metricId: 'homocysteine', value: 7.8, unit: 'µmol/L', daysAgo: 18, seq: 26, method: 'lab' },
    { id: 'obs_demo_cysc_1', metricId: 'cystatin_c', value: 0.74, unit: 'mg/L', daysAgo: 18, seq: 27, method: 'lab' },
    { id: 'obs_demo_ggt_1', metricId: 'ggt', value: 17, unit: 'U/L', daysAgo: 18, seq: 28, method: 'lab' },
    { id: 'obs_demo_bp_1', metricId: 'bp_systolic', value: 114, unit: 'mmHg', daysAgo: 5, seq: 29, method: 'device' },
    { id: 'obs_demo_vo2_1', metricId: 'vo2_max', value: 54.6, unit: 'mL/kg/min', daysAgo: 12, seq: 30, method: 'direct_cpet', exerciseMode: 'treadmill', protocol: { id: 'cpet_treadmill_v1', peakRer: 1.12, referencePopulation: 'matches' } },
  ];

  for (const o of demoObsSeed) {
    const ts = daysAgoIso(o.daysAgo);
    await db
      .insert(metricObservations)
      .values({
        id: o.id,
        userId: 'usr_demo',
        metricId: o.metricId,
        value: o.value,
        unit: o.unit,
        measuredAt: ts,
        recordedAt: ts,
        sequence: o.seq,
        method: o.method,
        exerciseMode: o.exerciseMode ?? null,
        protocolJson: o.protocol ? JSON.stringify(o.protocol) : null,
        localDate: ts.slice(0, 10),
        bodyWeightKg: o.bodyWeightKg ?? null,
        cleared: false,
        source: 'seed',
      })
      .onConflictDoNothing();
  }

  const demoProfile = { age: 27, sex: 'male' as const, weight: 82, height: 181 };
  const demoValuesMap: Record<string, number> = {};
  const demoDetailsMap: Record<string, { method: 'manual' | 'direct_1rm' | 'device' | 'dexa' | 'lab' | 'dynamometer_single_hand'; measuredAt: string }> = {};
  for (const o of demoObsSeed) {
    demoValuesMap[o.metricId] = o.value;
    demoDetailsMap[o.metricId] = {
      method: o.method as 'manual',
      measuredAt: daysAgoIso(o.daysAgo),
    };
  }
  const demoOverall = overallPerformance(demoValuesMap, demoDetailsMap, demoProfile);
  const demoSci = evaluate(demoValuesMap, demoProfile, demoDetailsMap);
  const demoBadge = topPercentToBadge(demoOverall.overall?.percent ?? null);
  await db
    .update(users)
    .set({
      overallTopPercent: demoOverall.overall?.percent ?? null,
      overallTierLabel: demoBadge.topLabel,
      scientificModelScore: Number(demoSci.modelScore.toFixed(1)),
      peakAverageRating: Math.max(640, topPercentToRating(demoOverall.overall?.percent ?? null)),
      peakAverageRank: demoBadge.topLabel,
    })
    .where(eq(users.id, 'usr_demo'));

  const demoToday = dayInZone(new Date(), 'UTC');
  const demoWorkspace: PersonalWorkspace = {
    version: 1,
    goal: {
      version: 1,
      metric: 'pushups',
      baseline: 30,
      target: 60,
      date: addDays(demoToday, 42),
      createdAt: daysAgoIso(28),
    },
    context: {
      experience: 'one_to_three',
      days: 4,
      minutes: 45,
      equipment: ['barbell', 'dumbbells', 'pullup_bar', 'machines', 'outdoor'],
      timezone: 'UTC',
      pinnedMetrics: ['pushups', 'bench_1rm'],
      preferences: { style: 'direct' },
      delegation: {
        exercises: true,
        schedule: true,
        target: false,
        deadline: false,
        priority: false,
        commitment: false,
        maxSessionShiftDays: 3,
      },
      dayOverrides: [],
      coachDecisions: [],
    },
  };

  await db
    .insert(personalWorkspaces)
    .values({
      userId: 'usr_demo',
      workspaceJson: JSON.stringify(demoWorkspace),
      updatedAt: now,
    })
    .onConflictDoNothing();

  const demoGroupId = '11111111-1111-4111-8111-111111111111';
  const pushupConfig: AdaptiveConfig = {
    metric: 'pushups',
    goalUnit: 'metric',
    baseline: 30,
    target: 60,
    deadline: addDays(demoToday, 42),
    createdAt: daysAgoIso(28),
    days: 3,
    minutes: 35,
    exercise: 'Strict push-ups',
    dose: { sets: 4, amount: 22, mode: 'reps', loadKg: 0 },
    routineId: 'rtn_demo_pushups',
    guidedVersion: 1,
    scheduleStart: addDays(demoToday, -28),
    exerciseLabels: ['Strict push-ups', 'Pompes strictes', 'تمارين ضغط كاملة'],
    groupId: demoGroupId,
  };
  const benchConfig: AdaptiveConfig = {
    metric: 'bench_1rm',
    goalUnit: 'kg',
    baseline: 108,
    target: 130,
    deadline: addDays(demoToday, 56),
    createdAt: daysAgoIso(28),
    days: 2,
    minutes: 45,
    exercise: 'Barbell Bench Press',
    dose: { sets: 4, amount: 5, mode: 'reps', loadKg: 95 },
    routineId: 'rtn_demo_bench',
    bodyWeightKg: 82,
    guidedVersion: 1,
    scheduleStart: addDays(demoToday, -28),
    exerciseLabels: ['Barbell Bench Press', 'Développé couché barre', 'ضغط الصدر بالبار'],
    groupId: demoGroupId,
  };

  const pushupProgram = buildProgram(pushupConfig, 'UTC');
  const benchProgram = buildProgram(benchConfig, 'UTC');

  const recentPush = buildTop1WorkoutEventFromPost({
    postId: 'wrk_demo_push_recent',
    sequence: 3,
    title: 'Heavy Push & Upper Power',
    startedAt: new Date(Date.now() - 19 * 3600 * 1000).toISOString(),
    completedAt: new Date(Date.now() - 18 * 3600 * 1000).toISOString(),
    exercises: [
      {
        exerciseId: 'ex_bench_press',
        exerciseName: 'Barbell Bench Press',
        equipment: 'Barbell',
        sets: [
          { weightKg: 97.5, reps: 5, rpe: 8, isCompleted: true },
          { weightKg: 100, reps: 5, rpe: 8.5, isCompleted: true },
          { weightKg: 102.5, reps: 5, rpe: 9, isCompleted: true },
        ],
      },
      {
        exerciseId: 'ex_overhead_press',
        exerciseName: 'Barbell Overhead Press',
        equipment: 'Barbell',
        sets: [
          { weightKg: 60, reps: 6, rpe: 8, isCompleted: true },
          { weightKg: 62.5, reps: 6, rpe: 8.5, isCompleted: true },
        ],
      },
    ],
  });

  await db
    .insert(trainingLedgerEvents)
    .values([
      {
        id: 'tle_demo_prog_pushups',
        userId: 'usr_demo',
        entityId: '22222222-2222-4222-8222-222222222221',
        sequence: 1,
        revision: 1,
        kind: 'program',
        source: 'personal',
        deleted: false,
        dataJson: JSON.stringify(pushupProgram),
        recordedAt: daysAgoIso(28),
      },
      {
        id: 'tle_demo_prog_bench',
        userId: 'usr_demo',
        entityId: '22222222-2222-4222-8222-222222222222',
        sequence: 2,
        revision: 1,
        kind: 'program',
        source: 'personal',
        deleted: false,
        dataJson: JSON.stringify(benchProgram),
        recordedAt: daysAgoIso(28),
      },
      {
        id: 'tle_demo_wrk_push',
        userId: 'usr_demo',
        entityId: recentPush.id,
        sequence: 3,
        revision: 1,
        kind: 'workout',
        source: 'personal',
        deleted: false,
        dataJson: JSON.stringify(recentPush.data),
        recordedAt: recentPush.recordedAt,
      },
    ])
    .onConflictDoNothing();
}

const isDirect = process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');
if (isDirect) {
  createDatabase()
    .then(async ({ db, client }) => {
      await seedDatabase(db);
      process.stdout.write('[TOP1 Seed] Database seeded successfully.\n');
      client.close();
    })
    .catch((err) => {
      console.error('[TOP1 Seed] Error:', err);
      process.exit(1);
    });
}
