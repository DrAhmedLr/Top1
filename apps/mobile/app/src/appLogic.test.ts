import { beforeEach, describe, expect, it, vi } from 'vitest';

const storageMap = vi.hoisted(() => new Map<string, string>());

vi.mock('react-native', () => ({
  Platform: { OS: 'web' },
}));

vi.mock('expo-linking', () => ({
  createURL: (path: string) => `https://top1.fit/${path.replace(/^\/+/, '')}`,
  addEventListener: () => ({ remove: () => {} }),
  getInitialURL: async () => null,
}));

vi.mock('@react-navigation/native', () => ({
  getStateFromPath: (path: string) => ({ path }),
}));

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async (k: string) => storageMap.get(k) ?? null),
    setItem: vi.fn(async (k: string, v: string) => {
      storageMap.set(k, v);
    }),
    removeItem: vi.fn(async (k: string) => {
      storageMap.delete(k);
    }),
  },
}));

vi.mock('./stores/storage', () => ({
  ACCESS_TOKEN_KEY: 'access',
  REFRESH_TOKEN_KEY: 'refresh',
  TOKEN_EXPIRY_KEY: 'expiry',
  getSecureItem: vi.fn(async (k: string) => storageMap.get(k) ?? null),
  setSecureItem: vi.fn(async (k: string, v: string) => {
    storageMap.set(k, v);
  }),
  deleteSecureItem: vi.fn(async (k: string) => {
    storageMap.delete(k);
  }),
}));

import { normalizeAppPath } from './navigation/linking';
import { useAuthStore } from './stores/authStore';
import { createMigratingAsyncStorage } from './stores/migratingStorage';
import { useWorkoutStore } from './stores/workoutStore';
import { APP_THEMES } from './theme/themes';
import { buildCumulativeMuscleMap } from './utils/muscleMap';
import { computePercentUpgradeProtocol } from './utils/percentOptimizer';
import {
  formatCalendarDateLabel,
  formatHumanBenchmarkValue,
  formatHumanNextDelta,
  formatNextMilestoneDelta,
  formatStandingHeadline,
  inferSilentMethod,
  isPublishedCohortMetric,
  percentToBodygraphBand,
  percentToVisualSpec,
} from './utils/tierPresentation';
import {
  buildFunnelPayloadIfConsented,
  getFunnelConsent,
  setFunnelConsent,
} from './utils/funnelTelemetry';

describe('@top1/app core logic', () => {
  beforeEach(() => {
    storageMap.clear();
  });

  it('normalizes canonical and legacy PascalCase paths cleanly', () => {
    expect(normalizeAppPath('/Landing')).toBe('/');
    expect(normalizeAppPath('/OnboardingCredentials')).toBe('/start/account');
    expect(normalizeAppPath('/SignIn')).toBe('/login');
    expect(normalizeAppPath('/start/check')).toBe('/start/check');
    expect(normalizeAppPath('/new-password')).toBe('/new-password');
    expect(normalizeAppPath('/today')).toBe('/home');
    expect(normalizeAppPath('/train')).toBe('/workouts');
    expect(normalizeAppPath('/progress')).toBe('/ranks');
    expect(normalizeAppPath('/settings')).toBe('/profile');
    expect(normalizeAppPath('/OnboardingQuestionnaire')).toBe('/start/check');
  });

  it('uses unified tierPresentation helpers and strictly 2 clean-room themes', () => {
    const pick = (en: string) => en;
    expect(isPublishedCohortMetric('vo2_max', 28)).toBe(true);
    expect(isPublishedCohortMetric('grip_strength', 28)).toBe(true);
    expect(isPublishedCohortMetric('cmj', 28)).toBe(true);
    expect(isPublishedCohortMetric('vo2_max', 16)).toBe(false);
    expect(isPublishedCohortMetric('pushups', 28)).toBe(false);

    expect(formatStandingHeadline(null, 0, pick)).toBe('Not yet ranked');
    expect(formatStandingHeadline(12.4, 2, pick)).toBe('Top 12.4% · 2/4 axes');
    expect(formatStandingHeadline(4.2, 4, pick)).toBe('Top 4.2%');

    expect(
      formatNextMilestoneDelta({ next: { tier: 10, value: 45, delta: 5 } }, 'reps', 'reps', pick)
    ).toBe('+5 reps to reach Top 10%');
    expect(
      formatNextMilestoneDelta({ next: { tier: 20, value: 21, delta: -1.5 } }, 'min', 'minutes', pick)
    ).toBe('-1.5 min faster to reach Top 20%');

    expect(APP_THEMES.map((t) => t.id)).toEqual(['theme_dark', 'theme_light']);
  });

  it('formats human lift values, times, silent methods, calendar labels, and percentage ring specs', () => {
    const pick = (en: string) => en;

    // Percentage ring spec (unified heat-to-apex spectrum)
    expect(percentToVisualSpec(null).compactLabel).toBe('—');
    expect(percentToVisualSpec(12.4).fullLabel).toBe('Top 12%');
    expect(percentToVisualSpec(4.5).fullLabel).toBe('Top 4.5%');
    expect(percentToVisualSpec(0.1).progress).toBe(1);
    expect(percentToVisualSpec(1).progress).toBeGreaterThan(percentToVisualSpec(10).progress);
    expect(percentToBodygraphBand(1)).toBe('1');
    expect(percentToBodygraphBand(3)).toBe('3');
    expect(percentToBodygraphBand(10)).toBe('10');
    expect(percentToBodygraphBand(25)).toBe('25');
    expect(percentToBodygraphBand(50)).toBe('50');
    expect(percentToBodygraphBand(70)).toBe('50plus');

    // Human lift display (NEVER x BW)
    expect(
      formatHumanBenchmarkValue({
        metricId: 'bench_1rm',
        value: 1.32,
        unit: '× BW',
        unitWeight: 'kg',
        bodyWeightKg: 75,
        derivation: { formula: 'epley_ratio_v1', inputs: [85, 5], bodyWeightKg: 75 },
      })
    ).toBe('85 kg × 5');
    expect(
      formatHumanBenchmarkValue({
        metricId: 'pullup_1rm',
        value: 0.4,
        unit: '× BW added',
        unitWeight: 'kg',
        bodyWeightKg: 75,
        derivation: { formula: 'pullup_ratio_v1', inputs: [20, 5], bodyWeightKg: 75 },
      })
    ).toBe('+20 kg × 5');

    // Run 5K formatted as MM:SS
    expect(
      formatHumanBenchmarkValue({
        metricId: 'run_5k',
        value: 24.5,
        unit: 'min',
        unitWeight: 'kg',
        bodyWeightKg: 75,
      })
    ).toBe('24:30');

    // Human next delta
    expect(
      formatHumanNextDelta({
        metricId: 'bench_1rm',
        progress: { next: { tier: 10, value: 1.25, delta: 0.1 } },
        unit: '× BW',
        unitWeight: 'kg',
        bodyWeightKg: 80,
        currentLoadKg: 80,
        currentReps: 5,
        l: pick,
      })
    ).toContain('kg → Top 10%');

    // Silent method inference
    expect(inferSilentMethod('bench_1rm', 1)).toBe('direct_1rm');
    expect(inferSilentMethod('bench_1rm', 5)).toBe('epley_estimate');
    expect(inferSilentMethod('vo2_max')).toBe('direct_cpet');
    expect(inferSilentMethod('grip_strength')).toBe('dynamometer_single_hand');
    expect(inferSilentMethod('pushups')).toBe('manual');

    // Calendar labels
    expect(formatCalendarDateLabel('2026-12-20', '2026-12-20', pick)).toBe('Today');
    expect(formatCalendarDateLabel('2026-12-18', '2026-12-20', pick)).not.toBe('2026-12-18');
  });

  it('keeps onboarding draft unconfirmed/empty and passwordResetMode non-persisted', () => {
    const auth = useAuthStore.getState();
    expect(auth.onboardingDraft.benchmarkConfirmedByUser).toBe(false);
    expect(auth.onboardingDraft.benchmarkIsDemoExample).toBe(false);
    expect(auth.passwordResetMode).toBe(false);
    auth.setPasswordResetMode(true);
    expect(useAuthStore.getState().passwordResetMode).toBe(true);
    auth.setPasswordResetMode(false);
    expect(useAuthStore.getState().passwordResetMode).toBe(false);
  });

  it('creates clientSessionId and preserves seconds trackingMode on timed exercises', () => {
    const ws = useWorkoutStore.getState();
    ws.startFromPreset({
      name: 'Day 1',
      exercises: [
        {
          exerciseId: 'ex_dead_hang',
          exerciseName: 'Dead Hang',
          equipment: 'Bodyweight',
          primaryMuscles: ['Forearms'],
          trackingMode: 'seconds',
          targetSets: [{ weightKg: 0, reps: 0, durationSeconds: 45 }],
        },
      ],
    });
    const session = useWorkoutStore.getState().session;
    expect(session?.clientSessionId).toBeTruthy();
    expect(session?.exercises[0]?.trackingMode).toBe('seconds');
    expect(session?.exercises[0]?.sets[0]?.durationSeconds).toBe(45);
    ws.resetSession();
  });

  it('gates funnel telemetry strictly behind explicit consent and deduplicates per day', async () => {
    expect(await getFunnelConsent()).toBe(false);
    expect(await buildFunnelPayloadIfConsented({ step: 'landing_view' })).toBeNull();

    await setFunnelConsent(true);
    const first = await buildFunnelPayloadIfConsented({ step: 'landing_view' });
    expect(first).not.toBeNull();
    expect(first?.consentGranted).toBe(true);
    expect(first?.step).toBe('landing_view');
    expect(await buildFunnelPayloadIfConsented({ step: 'landing_view' })).toBeNull();
  });

  it('auto-saves multiple onboarding checks independently without overwriting previous metrics', () => {
    const store = useAuthStore.getState();
    store.resetOnboardingDraft();

    store.saveOnboardingCheck({
      metricId: 'pushups',
      exerciseId: 'ex_push_ups',
      mode: 'reps',
      value: 25,
      topPercent: 14,
      updatedAt: '2026-12-22T15:00:00Z',
    });
    store.saveOnboardingCheck({
      metricId: 'pullups',
      exerciseId: 'ex_pull_ups',
      mode: 'reps',
      value: 12,
      topPercent: 28,
      updatedAt: '2026-12-22T15:01:00Z',
    });

    const saved = useAuthStore.getState().onboardingDraft.savedChecks;
    expect(saved.pushups?.value).toBe(25);
    expect(saved.pullups?.value).toBe(12);

    store.patchOptimizerPrefs({ daysPerWeek: 4, includeSupplements: false });
    expect(useAuthStore.getState().optimizerPrefs.daysPerWeek).toBe(4);
    expect(useAuthStore.getState().optimizerPrefs.includeSupplements).toBe(false);

    store.toggleDailyProtocolItem('2026-12-22', 'daily_protein');
    expect(useAuthStore.getState().dailyProtocolChecks.completedIds).toContain('daily_protein');
  });

  it('builds cumulative muscle map preserving earned colors and identifying best/focus muscles', () => {
    const pick = (en: string) => en;
    const map = buildCumulativeMuscleMap(
      [
        { metricId: 'pushups', topPercent: 8 },
        { metricId: 'pullups', topPercent: 34 },
      ],
      null,
      pick
    );
    expect(map.muscles['Upper Chest'].topPercent).toBe(8);
    expect(map.muscles['Lats'].topPercent).toBe(34);
    expect(map.bestMuscle?.topPercent).toBe(8);
    expect(map.weakestMuscle?.topPercent).toBe(34);
    expect(map.overallTopPercent).not.toBeNull();
  });

  it('computes multi-pillar % Upgrade Protocol ranking weakest bottleneck first and gating supplements for <18', () => {
    const pick = (en: string) => en;
    const adult = computePercentUpgradeProtocol({
      bodyweightKg: 80,
      sex: 'Male',
      age: 26,
      unitWeight: 'kg',
      checks: [
        { metricId: 'pushups', value: 30, topPercent: 10 },
        { metricId: 'pullups', value: 7, topPercent: 38 },
      ],
      prefs: {
        equipmentTier: 'gym',
        daysPerWeek: 4,
        includeNutrition: true,
        includeSupplements: true,
        bodyCompGoal: 'auto',
        targetRpe: 8,
        sessionMinutes: 35,
      },
      l: pick,
    });
    expect(adult.bottlenecks[0]?.metricId).toBe('pullups');
    expect(adult.nutritionLevers[0]?.doseOrTarget).toBe('160 g / day');
    expect(adult.supplementLevers.some((s) => s.id === 'supp_creatine')).toBe(true);
    expect(adult.projectedOverallPercent!).toBeLessThan(adult.currentOverallPercent!);

    const teen = computePercentUpgradeProtocol({
      bodyweightKg: 70,
      sex: 'Male',
      age: 16,
      unitWeight: 'kg',
      checks: [{ metricId: 'pushups', value: 20, topPercent: 22 }],
      prefs: {
        equipmentTier: 'bodyweight',
        daysPerWeek: 3,
        includeNutrition: true,
        includeSupplements: true,
        bodyCompGoal: 'auto',
        targetRpe: 8,
        sessionMinutes: 35,
      },
      l: pick,
    });
    expect(teen.supplementsAgeGated).toBe(true);
    expect(teen.supplementLevers).toHaveLength(0);
    expect(adult.successProbability).toBeGreaterThan(teen.successProbability);
  });

  it('migrates legacy AsyncStorage keys silently and deletes the old key', async () => {
    storageMap.set('apexlift-auth-store', '{"user":null}');
    const storage = createMigratingAsyncStorage('apexlift-auth-store');
    const migrated = await storage.getItem('top1-auth-store');
    expect(migrated).toBe('{"user":null}');
    expect(storageMap.get('top1-auth-store')).toBe('{"user":null}');
    expect(storageMap.has('apexlift-auth-store')).toBe(false);
  });
});
