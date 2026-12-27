import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import {
  TOP1_RECOVERY_COLORS,
  type RankedMuscleGroup,
  type RankTier,
  type UnifiedSvgMuscleState,
} from '@top1/shared/client';
import { trpc } from '../../api/trpc';
import { MuscleBodygraphSvg, type BodygraphMode } from '../../components/rank/MuscleBodygraphSvg';
import { MuscleLegendBar } from '../../components/rank/MuscleLegendBar';
import {
  AppCard,
  AppText,
  PercentageBadge,
  ScreenContainer,
  SegmentedControl,
  StackHeader,
} from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import type { MainStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../stores/authStore';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { selectionHaptic } from '../../utils/haptics';
import { recoveryBandLabel } from '../../utils/tierPresentation';

export function BodygraphScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const { l } = useLocale();
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();
  const user = useAuthStore((s) => s.user);
  const isFemale = user?.rankingSex === 'Female';

  const [side, setSide] = useState<'front' | 'back'>('front');
  const [mode, setMode] = useState<BodygraphMode>('capability');
  const [selectedMuscle, setSelectedMuscle] = useState<string | null>('Lower Chest');

  const physQuery = trpc.physiology.getBodyReport.useQuery();
  const report = physQuery.data;
  const muscles: Partial<Record<RankedMuscleGroup, UnifiedSvgMuscleState>> =
    report?.svgMuscles ?? {};
  const activeEntry = selectedMuscle
    ? muscles[selectedMuscle as RankedMuscleGroup] ?? null
    : null;
  const activeTier = (activeEntry?.tier ?? 'Unranked') as RankTier;
  const activeAccent =
    mode === 'recovery' && activeEntry?.recoveryBand
      ? TOP1_RECOVERY_COLORS[activeEntry.recoveryBand][1]
      : c.constant;

  return (
    <ScreenContainer scroll>
      <StackHeader title={l('Muscles', 'Muscles', 'العضلات')} />

      <SegmentedControl
        value={mode}
        onChange={(v) => setMode(v === 'recovery' ? 'recovery' : 'capability')}
        options={[
          { label: l('Level', 'Niveau', 'المستوى'), value: 'capability' },
          { label: l('Recovery', 'Récup.', 'التعافي'), value: 'recovery' },
        ]}
      />

      <AppCard style={{ alignItems: 'center', paddingVertical: 18, gap: 12, position: 'relative' }}>
        {/* Floating Front / Back Flip Pill */}
        <Pressable
          onPress={() => {
            selectionHaptic();
            setSide((s) => (s === 'front' ? 'back' : 'front'));
          }}
          style={{
            position: 'absolute',
            top: 14,
            right: 14,
            zIndex: 4,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 5,
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: RADII.pill,
            backgroundColor: c.thirdBg,
          }}
        >
          <Ionicons name="sync-outline" size={14} color={c.constant} />
          <AppText size="xxsm" weight="bold" tone="constant">
            {side === 'front' ? l('Front', 'Avant', 'أمام') : l('Back', 'Arrière', 'خلف')}
          </AppText>
        </Pressable>

        <MuscleBodygraphSvg
          muscles={muscles}
          side={side}
          mode={mode}
          isFemale={isFemale}
          selectedMuscle={selectedMuscle}
          onSelectMuscle={(m) => {
            selectionHaptic();
            setSelectedMuscle((prev) => (prev === m ? null : m));
          }}
          height={330}
        />

        {mode === 'capability' ? (
          <MuscleLegendBar compact />
        ) : mode === 'recovery' ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
            {(['fresh', 'ready', 'recovering', 'fatigued'] as const).map((band) => (
              <View key={band} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <View
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: TOP1_RECOVERY_COLORS[band][1],
                  }}
                />
                <AppText size="xxsm" tone="sub">
                  {recoveryBandLabel(band, l)}
                </AppText>
              </View>
            ))}
          </View>
        ) : null}
      </AppCard>

      {activeEntry ? (
        <AppCard glowColor={activeAccent} style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ gap: 2, flex: 1 }}>
              <AppText size="lg" weight="black">
                {activeEntry.muscle}
              </AppText>
              <AppText size="sm" weight="bold" style={{ color: activeAccent }} tabular>
                {mode === 'recovery'
                  ? `${recoveryBandLabel(activeEntry.recoveryBand, l)} · ${Math.round(activeEntry.recoveryPercent ?? 100)}%`
                  : activeEntry.label}
              </AppText>
            </View>
            <PercentageBadge tier={activeTier} size={46} compact />
          </View>

          {activeEntry.topExerciseName ? (
            <Pressable
              onPress={() => navigation.navigate('ExerciseLibrary', { mode: 'browse' })}
              style={{
                padding: 12,
                borderRadius: RADII.input,
                backgroundColor: hexToRgba(c.thirdBg, 0.8),
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <AppText size="sm" weight="bold">
                {activeEntry.topExerciseName}
              </AppText>
              <Ionicons name="chevron-forward" size={16} color={c.subText} />
            </Pressable>
          ) : null}
        </AppCard>
      ) : null}
    </ScreenContainer>
  );
}
