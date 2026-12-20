import { beforeEach, describe, expect, it, vi } from 'vitest';

const storageMap = new Map<string, string>();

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
import { useWorkoutStore } from './stores/workoutStore';
import { APP_THEMES } from './theme/themes';
import {
  formatCalendarDateLabel,
  formatHumanBenchmarkValue,
  formatHumanNextDelta,
  formatNextMilestoneDelta,
  formatStandingHeadline,
  inferSilentMethod,
  isPublishedCohortMetric,
  percentToVisualSpec,
} from './utils/tierPresentation';
import {
  buildFunnelPayloadIfConsented,
  getFunnelConsent,
  setFunnelConsent,
} from './utils/funnelTelemetry';

describe('@apexlift/app core logic', () => {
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

    // Percentage ring spec
    expect(percentToVisualSpec(null).compactLabel).toBe('—');
    expect(percentToVisualSpec(12.4).fullLabel).toBe('Top 12%');
    expect(percentToVisualSpec(4.5).fullLabel).toBe('Top 4.5%');
    expect(percentToVisualSpec(0.1).progress).toBe(1);
    expect(percentToVisualSpec(1).progress).toBeGreaterThan(percentToVisualSpec(10).progress);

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
          exerciseId: 'apk_dead_hang',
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
});
