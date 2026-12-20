import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import {
  TOP1_RECOVERY_COLORS,
  type RankedMuscleGroup,
  type RankTier,
  type UnifiedSvgMuscleState,
} from '@apexlift/shared';
import { trpc } from '../../api/trpc';
import { MuscleBodygraphSvg, type BodygraphMode } from '../../components/rank/MuscleBodygraphSvg';
import {
  AppCard,
  AppText,
  RankBadge,
  ScreenContainer,
  SegmentedControl,
  StackHeader,
} from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import { useAuthStore } from '../../stores/authStore';
import { RANK_SOLID_ACCENT } from '../../theme/rankGradients';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { recoveryBandLabel } from '../../utils/tierPresentation';

export function BodygraphScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const { l } = useLocale();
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
      : RANK_SOLID_ACCENT[activeTier] ?? c.constant;

  return (
    <ScreenContainer scroll>
      <StackHeader
        title={l('Muscle Map', 'Carte musculaire', 'خريطة العضلات')}
        subtitle={l(
          'Strength tiers and live local recovery',
          'Niveaux de force et récupération locale',
          'مستويات القوة والتعافي العضلي'
        )}
      />

      <SegmentedControl
        value={mode}
        onChange={(v) => setMode(v === 'recovery' ? 'recovery' : 'capability')}
        options={[
          { label: l('Strength Level', 'Niveau', 'المستوى'), value: 'capability' },
          { label: l('Recovery', 'Récupération', 'التعافي'), value: 'recovery' },
        ]}
      />

      <SegmentedControl
        value={side}
        onChange={setSide}
        options={[
          { label: l('Front', 'Face avant', 'الأمام'), value: 'front' },
          { label: l('Back', 'Face arrière', 'الخلف'), value: 'back' },
        ]}
      />

      <AppCard style={{ alignItems: 'center', paddingVertical: 16, gap: 10 }}>
        <MuscleBodygraphSvg
          muscles={muscles}
          side={side}
          mode={mode}
          isFemale={isFemale}
          selectedMuscle={selectedMuscle}
          onSelectMuscle={(m) => setSelectedMuscle((prev) => (prev === m ? null : m))}
          height={320}
        />

        {mode === 'recovery' ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
            {(['fresh', 'ready', 'recovering', 'fatigued'] as const).map((band) => (
              <View key={band} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <View
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: 99,
                    backgroundColor: TOP1_RECOVERY_COLORS[band][1],
                  }}
                />
                <AppText size="xxsm" tone="sub">
                  {recoveryBandLabel(band, l)}
                </AppText>
              </View>
            ))}
          </View>
        ) : (
          <AppText size="xsm" tone="sub">
            {l('Tap any muscle to inspect it', 'Touche un muscle pour le voir', 'اضغط على أي عضلة للتفاصيل')}
          </AppText>
        )}
      </AppCard>

      {activeEntry ? (
        <AppCard glowColor={activeAccent} style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ gap: 2, flex: 1 }}>
              <AppText size="lg" weight="black">
                {activeEntry.muscle}
              </AppText>
              <AppText size="sm" weight="bold" style={{ color: activeAccent }}>
                {mode === 'recovery'
                  ? `${recoveryBandLabel(activeEntry.recoveryBand, l)} · ${Math.round(activeEntry.recoveryPercent ?? 100)}%`
                  : activeEntry.label}
              </AppText>
            </View>
            <RankBadge tier={activeTier} division={activeEntry.division} size={42} />
          </View>

          {activeEntry.topExerciseName ? (
            <Pressable
              onPress={() => {}}
              style={{
                padding: 10,
                borderRadius: RADII.input,
                backgroundColor: hexToRgba(c.thirdBg, 0.7),
              }}
            >
              <AppText size="xsm" tone="sub">
                {l('Top movement', 'Meilleur mouvement', 'أفضل تمرين')}:{' '}
                <AppText size="xsm" weight="bold">
                  {activeEntry.topExerciseName}
                </AppText>
              </AppText>
            </Pressable>
          ) : null}
        </AppCard>
      ) : null}
    </ScreenContainer>
  );
}
