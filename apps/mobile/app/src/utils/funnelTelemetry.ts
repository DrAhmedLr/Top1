import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

export type FunnelStep =
  | 'landing_view'
  | 'first_result_shown'
  | 'signup_completed'
  | 'workout_started'
  | 'workout_completed'
  | 'second_workout_7d'
  | 'comparable_retest_14d';

const ANON_ID_KEY = 'top1_funnel_anon_id_v1';
const WITHDRAW_TOKEN_KEY = 'top1_funnel_withdraw_token_v1';
const CONSENT_KEY = 'top1_funnel_consent_v1';
const SEEN_PREFIX = 'top1_funnel_seen_v1:';

function randomId(prefix: string): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}_${crypto.randomUUID()}`;
    }
  } catch {
    // Fallback below
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function localTodayIso(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value ?? '1970';
    const m = parts.find((p) => p.type === 'month')?.value ?? '01';
    const d = parts.find((p) => p.type === 'day')?.value ?? '01';
    return `${y}-${m}-${d}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function currentClientSurface(): 'expo_web' | 'expo_ios' | 'expo_android' {
  if (Platform.OS === 'ios') return 'expo_ios';
  if (Platform.OS === 'android') return 'expo_android';
  return 'expo_web';
}

export async function getFunnelAnonId(): Promise<string> {
  const existing = await AsyncStorage.getItem(ANON_ID_KEY);
  if (existing && existing.length >= 8) return existing;
  const created = randomId('anon');
  await AsyncStorage.setItem(ANON_ID_KEY, created);
  return created;
}

export async function getFunnelConsent(): Promise<boolean> {
  return (await AsyncStorage.getItem(CONSENT_KEY)) === 'true';
}

export async function setFunnelConsent(granted: boolean): Promise<string> {
  const anonId = await getFunnelAnonId();
  await AsyncStorage.setItem(CONSENT_KEY, granted ? 'true' : 'false');
  return anonId;
}

export async function saveFunnelWithdrawToken(token: string | null | undefined): Promise<void> {
  if (!token) return;
  await AsyncStorage.setItem(WITHDRAW_TOKEN_KEY, token);
}

export async function getFunnelWithdrawToken(): Promise<string | null> {
  return AsyncStorage.getItem(WITHDRAW_TOKEN_KEY);
}

export async function buildFunnelPayloadIfConsented(params: {
  step: FunnelStep;
  variant?: 'challenge_first_v1' | 'classic_flow';
  isReturning?: boolean;
}): Promise<{
  eventId: string;
  anonId: string;
  variant: 'challenge_first_v1' | 'classic_flow';
  step: FunnelStep;
  clientSurface: 'expo_web' | 'expo_ios' | 'expo_android';
  isReturning: boolean;
  localDate: string;
  consentGranted: true;
} | null> {
  const consented = await getFunnelConsent();
  if (!consented) return null;
  const anonId = await getFunnelAnonId();
  const localDate = localTodayIso();
  const dedupKey = `${SEEN_PREFIX}${params.step}:${localDate}`;
  const alreadySent = await AsyncStorage.getItem(dedupKey);
  if (alreadySent === '1') return null;
  await AsyncStorage.setItem(dedupKey, '1');
  return {
    eventId: `${anonId}_${params.step}_${localDate}`,
    anonId,
    variant: params.variant ?? 'challenge_first_v1',
    step: params.step,
    clientSurface: currentClientSurface(),
    isReturning: params.isReturning ?? false,
    localDate,
    consentGranted: true,
  };
}
