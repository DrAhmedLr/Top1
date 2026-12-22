import React from 'react';
import { View } from 'react-native';
import { useLocale } from '../../i18n/LocaleProvider';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import type { MuscleCallout } from '../../utils/muscleMap';
import { PERCENT_COLOR_LEGEND, percentToVisualSpec } from '../../utils/tierPresentation';
import { AppText } from '../ui/AppText';

export interface MuscleLegendBarProps {
  bestMuscle?: MuscleCallout | null;
  weakestMuscle?: MuscleCallout | null;
  compact?: boolean;
}

/**
 * Shared persistent color legend (50% → 1%) + Best / Focus muscle callouts.
 * Used identically across Onboarding, Progress tab, and Bodygraph detail screen.
 */
export function MuscleLegendBar({ bestMuscle, weakestMuscle, compact }: MuscleLegendBarProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const { l } = useLocale();

  return (
    <View style={{ gap: compact ? 8 : 10, width: '100%' }}>
      {/* Unified % Heat-to-Apex Color Scale */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          flexWrap: 'wrap',
          gap: compact ? 8 : 12,
        }}
      >
        {PERCENT_COLOR_LEGEND.map((stop) => (
          <View key={stop.band} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <View
              style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: stop.color,
              }}
            />
            <AppText size="xxsm" weight="semibold" tone="sub" tabular>
              {stop.label}
            </AppText>
          </View>
        ))}
      </View>

      {/* Best vs Focus Muscle Pills */}
      {bestMuscle ? (
        <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: RADII.pill,
              backgroundColor: hexToRgba(percentToVisualSpec(bestMuscle.topPercent).color, 0.14),
              borderWidth: 1,
              borderColor: hexToRgba(percentToVisualSpec(bestMuscle.topPercent).color, 0.35),
            }}
          >
            <AppText size="xxsm" weight="semibold" tone="sub">
              {l('Best', 'Meilleur', 'الأقوى')}
            </AppText>
            <AppText
              size="xxsm"
              weight="black"
              style={{ color: percentToVisualSpec(bestMuscle.topPercent).color }}
              tabular
            >
              {bestMuscle.muscle} · {percentToVisualSpec(bestMuscle.topPercent).compactLabel}
            </AppText>
          </View>

          {weakestMuscle ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: RADII.pill,
                backgroundColor: hexToRgba(c.warning, 0.12),
                borderWidth: 1,
                borderColor: hexToRgba(c.warning, 0.32),
              }}
            >
              <AppText size="xxsm" weight="semibold" tone="sub">
                {l('Focus', 'Priorité', 'الأولوية')}
              </AppText>
              <AppText size="xxsm" weight="black" style={{ color: c.warning }} tabular>
                {weakestMuscle.muscle} · {percentToVisualSpec(weakestMuscle.topPercent).compactLabel}
              </AppText>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
