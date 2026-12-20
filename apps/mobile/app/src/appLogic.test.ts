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
  formatNextMilestoneDelta,
  formatStandingHeadline,
  isPublishedCohortMetric,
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
