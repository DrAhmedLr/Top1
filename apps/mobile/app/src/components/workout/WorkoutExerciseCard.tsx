import React from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { kgToLbs, SUPERSET_COLORS, type WeightUnit } from '@top1/shared/client';
import type { LocalePick } from '../../utils/tierPresentation';
import type { ActiveWorkoutExercise, ActiveWorkoutSet } from '../../stores/workoutStore';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba } from '../../theme/tokens';
import { impactLight } from '../../utils/haptics';
import { AppButton, AppCard, AppText } from '../ui';
import { WorkoutSetRow } from './WorkoutSetRow';

export const SUPERSET_GROUPS = ['A', 'B', 'C', 'D'];

export interface PreviousSetSummary {
  weightKg: number;
  reps: number;
  durationSeconds?: number | null;
}

interface WorkoutExerciseCardProps {
  exercise: ActiveWorkoutExercise;
  prevSets: PreviousSetSummary[];
  unit: WeightUnit;
  showNotes: boolean;
  l: LocalePick;
  weightDrafts: Record<string, string>;
  repDrafts: Record<string, string>;
  secDrafts: Record<string, string>;
  onOpenMenu: (exerciseId: string) => void;
  onChangeWeightDraft: (setId: string, value: string | undefined) => void;
  onChangeRepDraft: (setId: string, value: string | undefined) => void;
  onChangeSecDraft: (setId: string, value: string | undefined) => void;
  onUpdateSet: (exerciseId: string, setId: string, patch: Partial<ActiveWorkoutSet>) => void;
  onToggleComplete: (exerciseId: string, setId: string) => void;
  onDeleteSet: (exerciseId: string, setId: string) => void;
  onChangeNotes: (exerciseId: string, notes: string) => void;
  onAddSet: (exerciseId: string) => void;
}

export function WorkoutExerciseCard({
  exercise: ex,
  prevSets,
  unit,
  showNotes,
  l,
  weightDrafts,
  repDrafts,
  secDrafts,
  onOpenMenu,
  onChangeWeightDraft,
  onChangeRepDraft,
  onChangeSecDraft,
  onUpdateSet,
  onToggleComplete,
  onDeleteSet,
  onChangeNotes,
  onAddSet,
}: WorkoutExerciseCardProps) {
  const { theme } = useTheme();
  const c = theme.colors;

  const supIdx = ex.supersetGroup ? SUPERSET_GROUPS.indexOf(ex.supersetGroup) : -1;
  const supColor = supIdx >= 0 ? SUPERSET_COLORS[supIdx % SUPERSET_COLORS.length] : null;

  return (
    <AppCard glowColor={supColor ?? undefined} style={{ gap: 10 }}>
      {/* Clean Minimal Exercise Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <AppText size="md" weight="bold" numberOfLines={1}>
              {ex.exerciseName}
            </AppText>
            {ex.supersetGroup ? (
              <View
                style={{
                  paddingHorizontal: 6,
                  paddingVertical: 2,
                  borderRadius: 6,
                  backgroundColor: hexToRgba(supColor ?? c.constant, 0.22),
                }}
              >
                <AppText size="xxsm" weight="bold" style={{ color: supColor ?? c.constant }}>
                  {ex.supersetGroup}
                </AppText>
              </View>
            ) : null}
          </View>
          {prevSets.length > 0 ? (
            <AppText size="xxsm" tone="sub" tabular>
              {l('Last', 'Dern.', 'السابق')}:{' '}
              {prevSets[0].weightKg <= 0
                ? 'BW'
                : unit === 'lbs'
                  ? `${Math.round(kgToLbs(prevSets[0].weightKg))} lbs`
                  : `${Number(prevSets[0].weightKg.toFixed(1))} kg`}{' '}
              × {prevSets[0].durationSeconds ? `${prevSets[0].durationSeconds}s` : prevSets[0].reps}
            </AppText>
          ) : null}
        </View>

        <Pressable
          onPress={() => {
            impactLight();
            onOpenMenu(ex.id);
          }}
          hitSlop={8}
          style={{
            width: 34,
            height: 34,
            borderRadius: 17,
            backgroundColor: c.thirdBg,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="ellipsis-horizontal" size={18} color={c.subText} />
        </Pressable>
      </View>

      {/* Clean Set Column Headers */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 }}>
        <AppText size="xxsm" weight="bold" tone="sub" style={{ width: 34, textAlign: 'center' }}>
          {l('Set', 'Sér.', 'مج')}
        </AppText>
        <AppText size="xxsm" weight="bold" tone="sub" style={{ flex: 1, textAlign: 'center' }}>
          {unit.toUpperCase()}
        </AppText>
        <AppText size="xxsm" weight="bold" tone="sub" style={{ flex: 1, textAlign: 'center' }}>
          {ex.trackingMode === 'seconds' ? l('Sec', 'Sec', 'ث') : l('Reps', 'Rép.', 'تكرار')}
        </AppText>
        <View style={{ width: 40, alignItems: 'center' }}>
          <Ionicons name="checkmark" size={14} color={c.subText} />
        </View>
      </View>

      {/* Spacious Tactile Set Rows */}
      {ex.sets.map((s, sIdx) => (
        <WorkoutSetRow
          key={s.id}
          exerciseId={ex.id}
          trackingMode={ex.trackingMode}
          set={s}
          setIndex={sIdx}
          unit={unit}
          weightDraft={weightDrafts[s.id]}
          repDraft={repDrafts[s.id]}
          secDraft={secDrafts[s.id]}
          onChangeWeightDraft={onChangeWeightDraft}
          onChangeRepDraft={onChangeRepDraft}
          onChangeSecDraft={onChangeSecDraft}
          onUpdateSet={onUpdateSet}
          onToggleComplete={onToggleComplete}
          onDeleteSet={onDeleteSet}
        />
      ))}

      {showNotes ? (
        <TextInput
          value={ex.notes}
          onChangeText={(txt) => onChangeNotes(ex.id, txt)}
          placeholder={l('Notes...', 'Notes...', 'ملاحظات...')}
          placeholderTextColor={c.subText}
          style={{
            height: 36,
            borderRadius: 10,
            paddingHorizontal: 10,
            backgroundColor: hexToRgba(c.thirdBg, 0.6),
            color: c.text,
            fontSize: 13,
          }}
        />
      ) : null}

      <AppButton
        label={l('+ Add Set', '+ Série', '+ مجموعة')}
        variant="secondary"
        size="sm"
        pill
        onPress={() => onAddSet(ex.id)}
        fullWidth
      />
    </AppCard>
  );
}
