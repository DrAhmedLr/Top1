import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { RankingSex, WeightUnit } from '@top1/shared/client';
import type { CumulativeMuscleMapResult } from '../../utils/muscleMap';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { impactLight, selectionHaptic } from '../../utils/haptics';
import { playSound } from '../../utils/soundscape';
import {
  formatTopPercent,
  percentToVisualSpec,
  shortMetricName,
  type LocalePick,
} from '../../utils/tierPresentation';
import {
  LiveRankPreviewHeader,
  RepsCounterInput,
  TimedPerformanceInput,
  WeightRepsInput,
} from '../inputs';
import { MuscleBodygraphSvg } from '../rank/MuscleBodygraphSvg';
import { MuscleLegendBar } from '../rank/MuscleLegendBar';
import { AppButton, AppCard, AppText, PercentageBadge } from '../ui';

export interface OnboardingChallengeOption {
  id: string;
  exerciseId: string;
  mode: 'reps' | 'seconds' | 'weight_reps' | 'minutes';
  unit: string;
  cue: [string, string, string];
  defaultValue: number;
  defaultLoadKg?: number;
  defaultReps?: number;
  side: 'front' | 'back';
}

export function MuscleMapResultBeat({
  challenges,
  challenge,
  savedChecks,
  savedChecksCount,
  isCurrentSaved,
  top1Percent,
  engineValue,
  engineProfile,
  unitWeight,
  bwKg,
  rankingSex,
  loadKg,
  repsInt,
  numericVal,
  showCue,
  mapSide,
  selectedMuscle,
  highlightedMuscles,
  cumulativeMap,
  onSelectChallenge,
  onToggleCue,
  onChangeLift,
  onChangeNumeric,
  onQuickEditBodyweight,
  onSaveCurrent,
  onToggleMapSide,
  onSelectMuscle,
  onBuildProtocol,
  l,
}: {
  challenges: readonly OnboardingChallengeOption[];
  challenge: OnboardingChallengeOption;
  savedChecks: Record<string, { topPercent: number }>;
  savedChecksCount: number;
  isCurrentSaved: boolean;
  top1Percent: number | null;
  engineValue: number | undefined;
  engineProfile: { age: number; sex: 'male' | 'female'; weight: number };
  unitWeight: WeightUnit;
  bwKg: number;
  rankingSex: RankingSex;
  loadKg: number;
  repsInt: number;
  numericVal: number;
  showCue: boolean;
  mapSide: 'front' | 'back';
  selectedMuscle: string | null;
  highlightedMuscles: string[];
  cumulativeMap: CumulativeMuscleMapResult;
  onSelectChallenge: (item: OnboardingChallengeOption) => void;
  onToggleCue: () => void;
  onChangeLift: (nextKg: number, nextReps: number) => void;
  onChangeNumeric: (nextVal: number) => void;
  onQuickEditBodyweight: (nextBwKg: number) => void;
  onSaveCurrent: () => void;
  onToggleMapSide: () => void;
  onSelectMuscle: (muscle: string) => void;
  onBuildProtocol: () => void;
  l: LocalePick;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const activeMuscleEntry = selectedMuscle ? cumulativeMap.muscles[selectedMuscle] : null;

  return (
    <>
      {/* Live Overall % + Auto-Save Indicator */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 14,
          paddingVertical: 10,
          borderRadius: 16,
          backgroundColor: c.secondBg,
          borderWidth: 1,
          borderColor: theme.dark ? hexToRgba('#FFFFFF', 0.08) : hexToRgba('#000000', 0.06),
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <PercentageBadge
            topPercent={cumulativeMap.overallTopPercent ?? top1Percent ?? null}
            size={40}
            compact
          />
          <View>
            <AppText size="sm" weight="black" tabular>
              {cumulativeMap.overallTopPercent !== null
                ? formatTopPercent(cumulativeMap.overallTopPercent)
                : top1Percent !== null
                  ? formatTopPercent(top1Percent)
                  : '—'}
            </AppText>
            <AppText size="xxsm" tone="sub" tabular>
              {savedChecksCount > 0
                ? l(
                    `${savedChecksCount} saved`,
                    `${savedChecksCount} enregistrés`,
                    `${savedChecksCount} محفوظة`
                  )
                : l('Adjust any check to save', 'Ajuste pour enregistrer', 'عدّل أي رقم للحفظ')}
            </AppText>
          </View>
        </View>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            paddingHorizontal: 9,
            paddingVertical: 4,
            borderRadius: RADII.pill,
            backgroundColor: hexToRgba(c.check, 0.14),
          }}
        >
          <Ionicons name="checkmark-circle" size={13} color={c.check} />
          <AppText size="xxsm" weight="bold" style={{ color: c.check }}>
            {l('Auto-saved', 'Auto-sauvé', 'حفظ تلقائي')}
          </AppText>
        </View>
      </View>

      {/* Challenge Selector Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={{ gap: 8 }}
      >
        {challenges.map((item) => {
          const active = item.id === challenge.id;
          const saved = savedChecks[item.id];
          const savedSpec = saved ? percentToVisualSpec(saved.topPercent) : null;
          return (
            <Pressable
              key={item.id}
              onPress={() => onSelectChallenge(item)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                paddingHorizontal: 13,
                paddingVertical: 8,
                borderRadius: RADII.pill,
                backgroundColor: active ? c.constant : c.secondBg,
                borderWidth: 1,
                borderColor: active
                  ? c.constant
                  : savedSpec
                    ? hexToRgba(savedSpec.color, 0.5)
                    : theme.dark
                      ? hexToRgba('#FFFFFF', 0.08)
                      : hexToRgba('#000000', 0.06),
              }}
            >
              {saved ? (
                <Ionicons
                  name="checkmark-circle"
                  size={13}
                  color={active ? '#FFFFFF' : savedSpec!.color}
                />
              ) : null}
              <AppText size="xsm" weight="bold" tone={active ? 'constantT' : 'sub'}>
                {shortMetricName(item.id, item.id, l)}
              </AppText>
              {saved && savedSpec ? (
                <AppText
                  size="xxsm"
                  weight="black"
                  tabular
                  style={{ color: active ? 'rgba(255,255,255,0.9)' : savedSpec.color }}
                >
                  {savedSpec.compactLabel}
                </AppText>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Benchmark Check Card */}
      <AppCard style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <AppText size="lg" weight="black">
              {shortMetricName(challenge.id, challenge.id, l)}
            </AppText>
            {isCurrentSaved ? (
              <View
                style={{
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  borderRadius: RADII.pill,
                  backgroundColor: hexToRgba(c.check, 0.16),
                }}
              >
                <AppText size="xxsm" weight="bold" style={{ color: c.check }}>
                  ✓ {l('Saved', 'Enregistré', 'محفوظ')}
                </AppText>
              </View>
            ) : null}
          </View>

          <Pressable onPress={onToggleCue} hitSlop={10}>
            <Ionicons
              name={showCue ? 'information-circle' : 'information-circle-outline'}
              size={20}
              color={showCue ? c.constant : c.subText}
            />
          </Pressable>
        </View>

        {showCue ? (
          <AppText size="xsm" tone="sub">
            {l(...challenge.cue)}
          </AppText>
        ) : null}

        <LiveRankPreviewHeader
          metricId={challenge.id}
          value={engineValue}
          profile={engineProfile}
          unit={challenge.unit}
          unitWeight={unitWeight}
          currentLoadKg={challenge.mode === 'weight_reps' ? loadKg : undefined}
          currentReps={challenge.mode === 'weight_reps' ? repsInt : undefined}
        />

        {challenge.mode === 'weight_reps' ? (
          <WeightRepsInput
            loadKg={loadKg}
            reps={repsInt}
            bodyWeightKg={bwKg}
            unitWeight={unitWeight}
            onChange={onChangeLift}
            onQuickEditBodyweight={onQuickEditBodyweight}
          />
        ) : challenge.mode === 'reps' ? (
          <RepsCounterInput
            value={Math.round(numericVal)}
            min={0}
            max={150}
            onChange={onChangeNumeric}
          />
        ) : (
          <TimedPerformanceInput
            metricId={challenge.id as 'dead_hang' | 'run_5k'}
            value={numericVal}
            onChange={onChangeNumeric}
          />
        )}

        {!isCurrentSaved ? (
          <Pressable
            onPress={() => {
              impactLight();
              playSound('set_complete_1', 0.45);
              onSaveCurrent();
            }}
            style={{
              alignSelf: 'center',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              paddingHorizontal: 14,
              paddingVertical: 7,
              borderRadius: RADII.pill,
              backgroundColor: hexToRgba(c.constant, 0.14),
              borderWidth: 1,
              borderColor: hexToRgba(c.constant, 0.35),
            }}
          >
            <Ionicons name="checkmark" size={14} color={c.constant} />
            <AppText size="xsm" weight="bold" tone="constant">
              {challenge.mode === 'weight_reps'
                ? l(`Save ${loadKg} kg × ${repsInt}`, `Sauver ${loadKg} kg × ${repsInt}`, `حفظ ${loadKg} كجم × ${repsInt}`)
                : l(
                    `Save ${Math.round(numericVal)} ${challenge.unit}`,
                    `Sauver ${Math.round(numericVal)} ${challenge.unit}`,
                    `حفظ ${Math.round(numericVal)}`
                  )}
            </AppText>
          </Pressable>
        ) : null}
      </AppCard>

      {/* Cumulative Muscle Map */}
      <AppCard style={{ alignItems: 'center', gap: 12, position: 'relative' }}>
        <View style={{ width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <AppText size="sm" weight="black">
            {l('Muscle Map', 'Carte musculaire', 'خريطة العضلات')}
          </AppText>
          <Pressable
            onPress={() => {
              selectionHaptic();
              onToggleMapSide();
            }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: RADII.pill,
              backgroundColor: c.thirdBg,
            }}
          >
            <Ionicons name="sync-outline" size={13} color={c.constant} />
            <AppText size="xxsm" weight="bold" tone="constant">
              {mapSide === 'front' ? l('Front', 'Avant', 'أمام') : l('Back', 'Arrière', 'خلف')}
            </AppText>
          </Pressable>
        </View>

        <MuscleBodygraphSvg
          muscles={cumulativeMap.muscles}
          side={mapSide}
          isFemale={rankingSex === 'Female'}
          selectedMuscle={selectedMuscle}
          highlightedMuscles={highlightedMuscles}
          onSelectMuscle={(m) => {
            selectionHaptic();
            onSelectMuscle(m);
          }}
          height={186}
        />

        {activeMuscleEntry ? (
          <View
            style={{
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: RADII.pill,
              backgroundColor: c.thirdBg,
            }}
          >
            <AppText size="xsm" weight="bold" tabular>
              {activeMuscleEntry.muscle} ·{' '}
              {activeMuscleEntry.topPercent != null
                ? `${formatTopPercent(activeMuscleEntry.topPercent)} (${activeMuscleEntry.topExerciseName})`
                : l('Not tested yet', 'Pas encore testé', 'غير مختبر بعد')}
            </AppText>
          </View>
        ) : null}

        <MuscleLegendBar
          bestMuscle={cumulativeMap.bestMuscle}
          weakestMuscle={cumulativeMap.weakestMuscle}
          compact
        />
      </AppCard>

      <AppButton
        title={l('Build My % Upgrade Protocol', 'Créer mon plan %', 'إنشاء خطة تطوير %')}
        size="lg"
        fullWidth
        pill
        onPress={onBuildProtocol}
      />
    </>
  );
}
