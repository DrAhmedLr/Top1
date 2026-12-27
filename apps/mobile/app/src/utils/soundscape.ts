import { Platform } from 'react-native';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { createMigratingAsyncStorage } from '../stores/migratingStorage';

export type SoundId =
  | 'egg_shop'
  | 'tick'
  | 'ruler_tick'
  | 'tier_cross'
  | 'pr_sparkle'
  | 'eggs_burst'
  | 'eggs_gained'
  | 'stat_card_1'
  | 'stat_card_2'
  | 'stat_card_3'
  | 'next_step'
  | 'flow_complete'
  | 'set_complete_1'
  | 'summary_rank_bump'
  | 'rest_timer_cue'
  | 'timed_exercise_complete'
  | 'level_up'
  | 'workout_complete'
  | 'fanfare'
  | 'intro'
  | 'splash'
  | 'splash_short'
  | 'challenge_claim'
  | 'streak_bump_1'
  | 'streak_bump_2'
  | 'streak_bump_3'
  | 'rank_wood'
  | 'rank_bronze'
  | 'rank_silver'
  | 'rank_gold'
  | 'rank_platinum'
  | 'rank_diamond'
  | 'rank_champion'
  | 'rank_titan'
  | 'rank_olympian';

interface SoundscapeStoreState {
  muted: boolean;
  musicMuted: boolean;
  toggleMute: () => void;
  toggleMusicMute: () => void;
  setMuted: (v: boolean) => void;
}

export const useSoundscapeStore = create<SoundscapeStoreState>()(
  persist(
    (set) => ({
      muted: false,
      musicMuted: true,
      toggleMute: () => set((s) => ({ muted: !s.muted })),
      toggleMusicMute: () => set((s) => ({ musicMuted: !s.musicMuted })),
      setMuted: (muted) => set({ muted }),
    }),
    {
      name: 'top1-soundscape-v1',
      storage: createJSONStorage(() => createMigratingAsyncStorage('apexlift-soundscape-v1')),
    }
  )
);

const lastPlayedAt: Partial<Record<SoundId, number>> = {};
let audioCtx: AudioContext | null = null;

function getWebAudioContext(): AudioContext | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  durationSec: number,
  volume: number,
  delaySec = 0,
  type: OscillatorType = 'sine'
) {
  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.001, volume), now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

/**
 * Clean-room Web Audio API UI micro-tones.
 * Zero third-party audio files or background music loops.
 */
export function playSound(id: SoundId, volumeOverride?: number) {
  if (id === 'egg_shop') return;
  const state = useSoundscapeStore.getState();
  if (state.muted) return;

  const now = Date.now();
  if (id === 'tick' && lastPlayedAt.tick && now - lastPlayedAt.tick < 70) {
    return;
  }
  if (id === 'ruler_tick' && lastPlayedAt.ruler_tick && now - lastPlayedAt.ruler_tick < 35) {
    return;
  }
  if (id === 'tier_cross' && lastPlayedAt.tier_cross && now - lastPlayedAt.tier_cross < 180) {
    return;
  }
  lastPlayedAt[id] = now;

  const ctx = getWebAudioContext();
  if (!ctx) return;
  const v = Math.min(0.22, Math.max(0.02, (volumeOverride ?? 0.5) * 0.14));

  try {
    if (id === 'ruler_tick') {
      // Crisp 18ms mechanical detent click
      playTone(ctx, 1180, 0.018, v * 0.38, 0, 'triangle');
    } else if (id === 'tier_cross') {
      // Ascending crystalline fifth when crossing a Top % tier
      playTone(ctx, 587.33, 0.12, v * 0.9, 0, 'sine');
      playTone(ctx, 880, 0.2, v * 1.0, 0.06, 'sine');
    } else if (id === 'pr_sparkle') {
      // Warm shimmering chord for new PR / milestone celebration
      playTone(ctx, 523.25, 0.22, v * 0.9, 0, 'sine');
      playTone(ctx, 659.25, 0.24, v * 0.9, 0.06, 'sine');
      playTone(ctx, 783.99, 0.28, v * 0.95, 0.12, 'sine');
      playTone(ctx, 1046.5, 0.38, v * 0.85, 0.18, 'sine');
    } else if (id === 'tick') {
      playTone(ctx, 620, 0.032, v * 0.45, 0, 'triangle');
    } else if (id === 'set_complete_1') {
      playTone(ctx, 587.33, 0.11, v, 0, 'sine');
      playTone(ctx, 880, 0.14, v * 0.85, 0.055, 'sine');
    } else if (id === 'rest_timer_cue' || id === 'timed_exercise_complete') {
      playTone(ctx, 740, 0.12, v, 0, 'triangle');
      playTone(ctx, 987.77, 0.18, v, 0.11, 'triangle');
    } else if (
      id === 'workout_complete' ||
      id === 'flow_complete' ||
      id === 'challenge_claim' ||
      id === 'fanfare' ||
      id === 'level_up' ||
      id.startsWith('rank_')
    ) {
      playTone(ctx, 523.25, 0.14, v, 0, 'sine');
      playTone(ctx, 659.25, 0.16, v, 0.08, 'sine');
      playTone(ctx, 783.99, 0.24, v * 0.9, 0.16, 'sine');
    } else {
      playTone(ctx, 440, 0.07, v * 0.65, 0, 'sine');
    }
  } catch {
    // Non-fatal in restricted autoplay contexts
  }
}

export function playRankTierSting(_tier: string) {
  playSound('pr_sparkle');
}

/**
 * Escalating musical harmonic cue as the athlete completes sets 1 -> 4+
 * plus an extra sparkle harmonic on PR sets.
 */
const SET_BASE_FREQS = [523.25, 587.33, 659.25, 783.99, 880.0];
export function playSetCompleteTone(setIndex: number, isPr = false) {
  const state = useSoundscapeStore.getState();
  if (state.muted) return;
  const ctx = getWebAudioContext();
  if (!ctx) return;
  const idx = Math.max(0, Math.min(SET_BASE_FREQS.length - 1, setIndex));
  const root = SET_BASE_FREQS[idx];
  const v = 0.085;
  try {
    playTone(ctx, root, 0.12, v, 0, 'sine');
    playTone(ctx, root * 1.498, 0.18, v * 0.85, 0.055, 'sine');
    if (isPr) {
      playTone(ctx, root * 2, 0.28, v * 0.9, 0.11, 'sine');
      playTone(ctx, root * 2.5, 0.34, v * 0.65, 0.16, 'sine');
    }
  } catch {
    // Non-fatal in restricted autoplay contexts
  }
}

export function startMusicLoop(_id: SoundId) {
  // Background shop music removed in clean-room athletic redesign
}

export function stopMusicLoop() {
  // No-op
}

export function useSoundscape() {
  const muted = useSoundscapeStore((s) => s.muted);
  const musicMuted = useSoundscapeStore((s) => s.musicMuted);
  const toggleMute = useSoundscapeStore((s) => s.toggleMute);
  const toggleMusicMute = useSoundscapeStore((s) => s.toggleMusicMute);
  return {
    muted,
    musicMuted,
    toggleMute,
    toggleMusicMute,
    playSound,
    playRankTierSting,
    startMusicLoop,
    stopMusicLoop,
  };
}
