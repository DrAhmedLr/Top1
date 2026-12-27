import React from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { kgToLbs, lbsToKg, parseLocaleNumber, type WeightUnit } from '@top1/shared/client';
import type { ActiveWorkoutSet, WorkoutSetType } from '../../stores/workoutStore';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba } from '../../theme/tokens';
import { impactLight } from '../../utils/haptics';
import { playSound } from '../../utils/soundscape';
import { AppText } from '../ui';
import { AnimatedCheckFillBackground } from './AnimatedCheckFillBackground';
import { CheckmarkButton, InlineSetStopwatch } from './InlineSetStopwatch';

const SET_TYPE_CYCLE: WorkoutSetType[] = ['normal', 'warmup', 'drop', 'failure'];

interface WorkoutSetRowProps {
  exerciseId: string;
  trackingMode?: 'weight_reps' | 'reps_only' | 'seconds';
  set: ActiveWorkoutSet;
  setIndex: number;
  unit: WeightUnit;
  weightDraft?: string;
  repDraft?: string;
  secDraft?: string;
  onChangeWeightDraft: (setId: string, value: string | undefined) => void;
  onChangeRepDraft: (setId: string, value: string | undefined) => void;
  onChangeSecDraft: (setId: string, value: string | undefined) => void;
  onUpdateSet: (exerciseId: string, setId: string, patch: Partial<ActiveWorkoutSet>) => void;
  onToggleComplete: (exerciseId: string, setId: string) => void;
  onDeleteSet: (exerciseId: string, setId: string) => void;
}

export function WorkoutSetRow({
  exerciseId,
  trackingMode,
  set: s,
  setIndex: sIdx,
  unit,
  weightDraft,
  repDraft,
  secDraft,
  onChangeWeightDraft,
  onChangeRepDraft,
  onChangeSecDraft,
  onUpdateSet,
  onToggleComplete,
  onDeleteSet,
}: WorkoutSetRowProps) {
  const { theme } = useTheme();
  const c = theme.colors;

  const displayWeight =
    unit === 'lbs'
      ? String(Math.round(kgToLbs(s.weightKg) * 2) / 2)
      : String(Number(s.weightKg.toFixed(1)));
  const typeBadge =
    s.setType === 'warmup'
      ? 'W'
      : s.setType === 'drop'
        ? 'D'
        : s.setType === 'failure'
          ? 'F'
          : String(sIdx + 1);
  const typeColor =
    s.setType === 'warmup'
      ? c.warning
      : s.setType === 'drop'
        ? c.constant
        : s.setType === 'failure'
          ? c.danger
          : c.text;

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 5,
        paddingHorizontal: 4,
        borderRadius: 12,
        overflow: 'hidden',
        backgroundColor: hexToRgba(c.thirdBg, 0.36),
      }}
    >
      <AnimatedCheckFillBackground
        checked={s.isCompleted}
        backgroundColor={hexToRgba(c.check, 0.2)}
      />

      <Pressable
        onPress={() => {
          const next =
            SET_TYPE_CYCLE[(SET_TYPE_CYCLE.indexOf(s.setType) + 1) % SET_TYPE_CYCLE.length];
          onUpdateSet(exerciseId, s.id, { setType: next });
        }}
        style={{
          width: 34,
          height: 40,
          borderRadius: 10,
          backgroundColor: c.thirdBg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <AppText size="xsm" weight="black" style={{ color: typeColor }}>
          {typeBadge}
        </AppText>
      </Pressable>

      <TextInput
        keyboardType="decimal-pad"
        value={weightDraft !== undefined ? weightDraft : displayWeight}
        onChangeText={(txt) => {
          const cleaned = txt.replace(/[^0-9.,]/g, '');
          onChangeWeightDraft(s.id, cleaned);
          if (cleaned === '') {
            onUpdateSet(exerciseId, s.id, { weightKg: 0 });
            return;
          }
          const parsed = parseLocaleNumber(cleaned);
          if (parsed !== null && parsed >= 0) {
            onUpdateSet(exerciseId, s.id, {
              weightKg: unit === 'lbs' ? lbsToKg(parsed) : parsed,
            });
          }
        }}
        onBlur={() => onChangeWeightDraft(s.id, undefined)}
        style={{
          flex: 1,
          minWidth: 0,
          width: '100%',
          height: 40,
          borderRadius: 10,
          backgroundColor: c.thirdBg,
          color: c.text,
          textAlign: 'center',
          fontWeight: '700',
          fontSize: 15,
        }}
      />

      {trackingMode === 'seconds' ? (
        <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <TextInput
            keyboardType="number-pad"
            value={secDraft !== undefined ? secDraft : String(s.durationSeconds ?? 0)}
            onChangeText={(txt) => {
              const cleaned = txt.replace(/[^0-9]/g, '');
              onChangeSecDraft(s.id, cleaned);
              if (cleaned === '') {
                onUpdateSet(exerciseId, s.id, { durationSeconds: 0, reps: 0 });
                return;
              }
              const parsed = parseInt(cleaned, 10);
              if (Number.isFinite(parsed) && parsed >= 0) {
                onUpdateSet(exerciseId, s.id, { durationSeconds: parsed, reps: 0 });
              }
            }}
            onBlur={() => onChangeSecDraft(s.id, undefined)}
            style={{
              flex: 1,
              minWidth: 0,
              width: '100%',
              height: 40,
              borderRadius: 10,
              backgroundColor: c.thirdBg,
              color: c.text,
              textAlign: 'center',
              fontWeight: '700',
              fontSize: 15,
            }}
          />
          <InlineSetStopwatch
            seconds={s.durationSeconds ?? 0}
            onUpdateSeconds={(sec) =>
              onUpdateSet(exerciseId, s.id, { durationSeconds: sec, reps: 0 })
            }
          />
        </View>
      ) : (
        <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <TextInput
            keyboardType="number-pad"
            value={repDraft !== undefined ? repDraft : String(s.reps)}
            onChangeText={(txt) => {
              const cleaned = txt.replace(/[^0-9]/g, '');
              onChangeRepDraft(s.id, cleaned);
              if (cleaned === '') {
                onUpdateSet(exerciseId, s.id, { reps: 0 });
                return;
              }
              const parsed = parseInt(cleaned, 10);
              if (Number.isFinite(parsed) && parsed >= 0) {
                onUpdateSet(exerciseId, s.id, { reps: parsed });
              }
            }}
            onBlur={() => onChangeRepDraft(s.id, undefined)}
            style={{
              flex: 1,
              minWidth: 0,
              width: '100%',
              height: 40,
              borderRadius: 10,
              backgroundColor: c.thirdBg,
              color: c.text,
              textAlign: 'center',
              fontWeight: '700',
              fontSize: 15,
            }}
          />
          <Pressable
            onPress={() => {
              impactLight();
              playSound('ruler_tick', 0.3);
              onUpdateSet(exerciseId, s.id, { reps: Math.min(200, s.reps + 1) });
            }}
            style={{
              width: 30,
              height: 40,
              borderRadius: 10,
              backgroundColor: c.thirdBg,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <AppText size="xxsm" weight="black" tone="constant">+1</AppText>
          </Pressable>
        </View>
      )}

      <CheckmarkButton
        checked={s.isCompleted}
        setIndex={sIdx}
        onPress={() => onToggleComplete(exerciseId, s.id)}
        onLongPress={() => onDeleteSet(exerciseId, s.id)}
      />
    </View>
  );
}
