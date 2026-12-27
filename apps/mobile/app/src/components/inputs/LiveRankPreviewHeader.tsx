import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, View } from 'react-native';
import { challengeProgress } from '@top1/engine/client';
import { useLocale } from '../../i18n/LocaleProvider';
import { useBumpSpring } from '../../theme/animations';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { impactMedium } from '../../utils/haptics';
import { playSound } from '../../utils/soundscape';
import {
  formatHumanNextDelta,
  percentToVisualSpec,
} from '../../utils/tierPresentation';
import { AppText } from '../ui/AppText';
import { PercentageBadge } from '../ui/RankBadge';

export interface LiveRankPreviewHeaderProps {
  metricId: string;
  value: number | undefined;
  profile: { age: number; sex: 'male' | 'female'; weight: number };
  unit: string;
  unitWeight: 'kg' | 'lbs';
  currentLoadKg?: number;
  currentReps?: number;
  badgeSize?: number;
}

/**
 * Live 60fps rank feedback strip sitting above every benchmark input.
 * Fires a crisp harmonic chime + spring pop every time the user crosses a better Top % tier!
 */
export function LiveRankPreviewHeader({
  metricId,
  value,
  profile,
  unit,
  unitWeight,
  currentLoadKg,
  currentReps,
  badgeSize = 68,
}: LiveRankPreviewHeaderProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const { l } = useLocale();
  const { scale, bump } = useBumpSpring();

  const prog = useMemo(() => {
    if (value === undefined || !Number.isFinite(value)) return null;
    return challengeProgress(metricId, value, profile);
  }, [metricId, value, profile]);

  const topPercent = prog?.modelTopPercent ?? null;
  const spec = percentToVisualSpec(topPercent);
  const lastBandRef = useRef<{ metricId: string; band: string; percent: number | null }>({
    metricId,
    band: spec.tierBand,
    percent: topPercent,
  });

  useEffect(() => {
    const prev = lastBandRef.current;
    if (prev.metricId === metricId) {
      if (
        prev.band !== spec.tierBand &&
        typeof topPercent === 'number' &&
        (prev.percent === null || topPercent < prev.percent)
      ) {
        bump(1.16);
        impactMedium();
        playSound('tier_cross', 0.65);
      }
    }
    lastBandRef.current = { metricId, band: spec.tierBand, percent: topPercent };
  }, [metricId, spec.tierBand, topPercent, bump]);

  const deltaLabel = useMemo(
    () =>
      formatHumanNextDelta({
        metricId,
        progress: prog,
        unit,
        unitWeight,
        bodyWeightKg: profile.weight,
        currentLoadKg,
        currentReps,
        l,
      }),
    [metricId, prog, unit, unitWeight, profile.weight, currentLoadKg, currentReps, l]
  );

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        padding: 12,
        borderRadius: 16,
        backgroundColor: theme.dark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
        borderWidth: 1,
        borderColor:
          topPercent !== null
            ? hexToRgba(spec.color, theme.dark ? 0.28 : 0.22)
            : theme.dark
              ? hexToRgba('#FFFFFF', 0.06)
              : hexToRgba('#000000', 0.05),
      }}
    >
      <Animated.View style={{ transform: [{ scale }] }}>
        <PercentageBadge topPercent={topPercent} size={badgeSize} showShine />
      </Animated.View>

      <View style={{ flex: 1, gap: 6 }}>
        <AppText size="xl" weight="black" tabular style={{ letterSpacing: -0.5 }}>
          {topPercent !== null ? spec.fullLabel : '—'}
        </AppText>

        {/* Progress Bar */}
        <View
          style={{
            height: 6,
            borderRadius: RADII.pill,
            backgroundColor: theme.dark ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.08)',
            overflow: 'hidden',
          }}
        >
          <View
            style={{
              height: '100%',
              width: `${Math.round(spec.progress * 100)}%`,
              borderRadius: RADII.pill,
              backgroundColor: spec.color,
            }}
          />
        </View>

        {deltaLabel ? (
          <AppText size="xsm" weight="bold" style={{ color: c.check }} tabular>
            {deltaLabel}
          </AppText>
        ) : topPercent !== null ? (
          <AppText size="xsm" weight="bold" style={{ color: spec.color }}>
            Apex
          </AppText>
        ) : null}
      </View>
    </View>
  );
}
