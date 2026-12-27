import React from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { WeightUnit } from '@top1/shared/client';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import {
  formatHumanBenchmarkValue,
  isLiftMetric,
  isRepsMetric,
  isTimedMetric,
  shortMetricName,
  type LocalePick,
} from '../../utils/tierPresentation';
import {
  AppleDatePickerField,
  HapticRulerInput,
  LiveRankPreviewHeader,
  RepsCounterInput,
  TimedPerformanceInput,
  WeightRepsInput,
} from '../inputs';
import { AppButton, AppCard, AppModal, AppText } from '../ui';

export interface RetestPromptSummary {
  metricId: string;
  metricName: string;
  unit: string;
  lastValue: number;
  daysSince: number;
  due: boolean;
  bodyWeightKg?: number;
  derivation?: Parameters<typeof formatHumanBenchmarkValue>[0]['derivation'];
}

export function RetestPromptModal({
  retestPrompt,
  retestOpen,
  onOpenModal,
  onOpenLab,
  onCloseModal,
  retestDate,
  onChangeDate,
  retestEngineValue,
  engineProfile,
  unitWeight,
  bwKg,
  retestLoadKg,
  retestReps,
  retestNumeric,
  onChangeLift,
  onChangeNumeric,
  onQuickEditBodyweight,
  onSave,
  saving,
  l,
}: {
  retestPrompt: RetestPromptSummary | null;
  retestOpen: boolean;
  onOpenModal: () => void;
  onOpenLab: () => void;
  onCloseModal: () => void;
  retestDate: string;
  onChangeDate: (date: string) => void;
  retestEngineValue: number | undefined;
  engineProfile: { age: number; sex: 'male' | 'female'; weight: number };
  unitWeight: WeightUnit;
  bwKg: number;
  retestLoadKg: number;
  retestReps: number;
  retestNumeric: number;
  onChangeLift: (nextKg: number, nextReps: number) => void;
  onChangeNumeric: (nextVal: number) => void;
  onQuickEditBodyweight: (nextBwKg: number) => void;
  onSave: () => void;
  saving: boolean;
  l: LocalePick;
}) {
  const { theme } = useTheme();
  const c = theme.colors;

  return (
    <>
      <AppCard
        onPress={retestPrompt ? onOpenModal : onOpenLab}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          paddingVertical: 14,
          borderColor: retestPrompt?.due ? hexToRgba(c.check, 0.45) : undefined,
        }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <AppText size="md" weight="bold" numberOfLines={1}>
            {retestPrompt
              ? shortMetricName(retestPrompt.metricId, retestPrompt.metricName, l)
              : l('Benchmarks', 'Tests', 'الاختبارات')}
          </AppText>
          {retestPrompt ? (
            <AppText size="xsm" tone="sub" tabular>
              {formatHumanBenchmarkValue({
                metricId: retestPrompt.metricId,
                value: retestPrompt.lastValue,
                unit: retestPrompt.unit,
                unitWeight,
                bodyWeightKg: retestPrompt.bodyWeightKg || bwKg,
                derivation: retestPrompt.derivation,
              })}{' '}
              · {retestPrompt.daysSince}d
            </AppText>
          ) : null}
        </View>

        <View
          style={{
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: RADII.pill,
            backgroundColor: retestPrompt?.due ? hexToRgba(c.check, 0.16) : c.thirdBg,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
          }}
        >
          <AppText
            size="xsm"
            weight="bold"
            style={{ color: retestPrompt?.due ? c.check : c.constant }}
          >
            {retestPrompt ? l('Retest', 'Re-tester', 'إعادة') : l('Test', 'Tester', 'اختبر')}
          </AppText>
          <Ionicons
            name="chevron-forward"
            size={14}
            color={retestPrompt?.due ? c.check : c.constant}
          />
        </View>
      </AppCard>

      <AppModal
        visible={retestOpen}
        onClose={onCloseModal}
        title={
          retestPrompt
            ? shortMetricName(retestPrompt.metricId, retestPrompt.metricName, l)
            : undefined
        }
      >
        {retestPrompt ? (
          <View style={{ gap: 14 }}>
            <LiveRankPreviewHeader
              metricId={retestPrompt.metricId}
              value={retestEngineValue}
              profile={engineProfile}
              unit={retestPrompt.unit}
              unitWeight={unitWeight}
              currentLoadKg={isLiftMetric(retestPrompt.metricId) ? retestLoadKg : undefined}
              currentReps={isLiftMetric(retestPrompt.metricId) ? retestReps : undefined}
            />

            {isLiftMetric(retestPrompt.metricId) ? (
              <WeightRepsInput
                loadKg={retestLoadKg}
                reps={retestReps}
                bodyWeightKg={bwKg}
                unitWeight={unitWeight}
                isAddedWeight={retestPrompt.metricId === 'pullup_1rm'}
                onChange={onChangeLift}
                onQuickEditBodyweight={onQuickEditBodyweight}
              />
            ) : isRepsMetric(retestPrompt.metricId) ? (
              <RepsCounterInput value={Math.round(retestNumeric)} onChange={onChangeNumeric} />
            ) : isTimedMetric(retestPrompt.metricId) ? (
              <TimedPerformanceInput
                metricId={retestPrompt.metricId as 'dead_hang' | 'sprint_400m' | 'run_5k'}
                value={retestNumeric}
                onChange={onChangeNumeric}
              />
            ) : (
              <HapticRulerInput
                value={retestNumeric}
                min={0}
                max={120}
                step={retestPrompt.metricId === 'broad_jump' ? 0.05 : 1}
                unit={retestPrompt.unit}
                onChange={onChangeNumeric}
              />
            )}

            <AppleDatePickerField value={retestDate} onChange={onChangeDate} />

            <AppButton
              title={l('Save', 'Enregistrer', 'حفظ')}
              size="lg"
              loading={saving}
              onPress={onSave}
              fullWidth
              pill
            />
          </View>
        ) : null}
      </AppModal>
    </>
  );
}
