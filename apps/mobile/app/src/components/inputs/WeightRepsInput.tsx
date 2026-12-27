import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { kgToLbs, lbsToKg } from '@top1/shared/client';
import { useLocale } from '../../i18n/LocaleProvider';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { impactLight, selectionHaptic } from '../../utils/haptics';
import { playSound } from '../../utils/soundscape';
import { AppButton } from '../ui/AppButton';
import { AppModal } from '../ui/AppModal';
import { AppText } from '../ui/AppText';
import { HapticRulerInput } from './HapticRulerInput';

export interface WeightRepsInputProps {
  loadKg: number;
  reps: number;
  bodyWeightKg: number;
  unitWeight: 'kg' | 'lbs';
  isAddedWeight?: boolean;
  onChange: (loadKg: number, reps: number) => void;
  onQuickEditBodyweight?: (newBwKg: number) => void;
  accentColor?: string;
}

const REP_CHOICES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/**
 * Human-first Weight × Reps input for strength benchmarks.
 * Automatically converts via profile bodyweight — NEVER asks for × BW.
 */
export function WeightRepsInput({
  loadKg,
  reps,
  bodyWeightKg,
  unitWeight,
  isAddedWeight = false,
  onChange,
  onQuickEditBodyweight,
  accentColor,
}: WeightRepsInputProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const { l } = useLocale();
  const accent = accentColor ?? c.constant;

  const [bwOpen, setBwOpen] = useState(false);
  const [tempBwDisplay, setTempBwDisplay] = useState(
    unitWeight === 'lbs' ? Math.round(kgToLbs(bodyWeightKg)) : Math.round(bodyWeightKg)
  );

  const isLbs = unitWeight === 'lbs';
  const step = isLbs ? 5 : 2.5;
  const minDisplay = isAddedWeight ? 0 : isLbs ? 20 : 10;
  const maxDisplay = isAddedWeight ? (isLbs ? 220 : 100) : isLbs ? 660 : 300;
  const displayWeight = isLbs
    ? Math.round(kgToLbs(loadKg) / 5) * 5
    : Math.round(loadKg / 2.5) * 2.5;

  const plateSteps = isLbs ? [-25, -5, 5, 25] : [-10, -2.5, 2.5, 10];

  const handleWeightDisplayChange = (nextDisplay: number) => {
    const clamped = Math.max(minDisplay, Math.min(maxDisplay, nextDisplay));
    const nextKg = isLbs ? lbsToKg(clamped) : clamped;
    onChange(Number(nextKg.toFixed(2)), reps);
  };

  const bwDisplay = isLbs
    ? `${Math.round(kgToLbs(bodyWeightKg))} lbs`
    : `${Number(bodyWeightKg.toFixed(1))} kg`;

  const est1RmKg =
    loadKg <= 0
      ? 0
      : isAddedWeight
        ? Math.max(0, (bodyWeightKg + loadKg) * (reps === 1 ? 1 : 1 + reps / 30) - bodyWeightKg)
        : loadKg * (reps === 1 ? 1 : 1 + reps / 30);
  const est1RmDisplay = isLbs
    ? `${Math.round(kgToLbs(est1RmKg))} lbs`
    : `${Math.round(est1RmKg)} kg`;

  return (
    <View style={{ gap: 14 }}>
      <HapticRulerInput
        value={displayWeight}
        min={minDisplay}
        max={maxDisplay}
        step={step}
        unit={unitWeight}
        prefix={isAddedWeight ? '+' : ''}
        accentColor={accent}
        decimals={isLbs ? 0 : 1}
        onChange={handleWeightDisplayChange}
      />

      {/* Quick Plate Chips */}
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
        {plateSteps.map((d) => (
          <Pressable
            key={d}
            onPress={() => {
              impactLight();
              playSound('ruler_tick', 0.35);
              handleWeightDisplayChange(displayWeight + d);
            }}
            style={({ pressed }) => ({
              paddingHorizontal: 13,
              paddingVertical: 7,
              borderRadius: RADII.pill,
              backgroundColor: pressed ? hexToRgba(accent, 0.22) : c.thirdBg,
              borderWidth: 1,
              borderColor: theme.dark ? hexToRgba('#FFFFFF', 0.06) : hexToRgba('#000000', 0.05),
            })}
          >
            <AppText size="xsm" weight="bold" tabular>
              {d > 0 ? `+${d}` : String(d)}
            </AppText>
          </Pressable>
        ))}
      </View>

      {/* 1-Tap Rep Strip (1..10) */}
      <View style={{ gap: 6 }}>
        <AppText size="xsm" weight="semibold" tone="sub" align="center">
          {l('Reps', 'Répétitions', 'التكرارات')}
        </AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
          {REP_CHOICES.map((r) => {
            const active = reps === r;
            return (
              <Pressable
                key={r}
                onPress={() => {
                  selectionHaptic();
                  playSound('tick', 0.28);
                  onChange(loadKg, r);
                }}
                style={{
                  width: 34,
                  height: 36,
                  borderRadius: 10,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: active ? accent : c.thirdBg,
                  borderWidth: 1,
                  borderColor: active ? accent : 'transparent',
                }}
              >
                <AppText
                  size="sm"
                  weight={active ? 'black' : 'bold'}
                  style={{ color: active ? '#FFFFFF' : c.text }}
                  tabular
                >
                  {r}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Quiet Est. 1RM + Quick BW Chip */}
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10 }}>
        <View
          style={{
            paddingHorizontal: 10,
            paddingVertical: 4,
            borderRadius: RADII.pill,
            backgroundColor: theme.dark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)',
          }}
        >
          <AppText size="xxsm" weight="semibold" tone="sub" tabular>
            1RM ≈ {isAddedWeight ? '+' : ''}{est1RmDisplay}
          </AppText>
        </View>

        <Pressable
          disabled={!onQuickEditBodyweight}
          onPress={() => {
            setTempBwDisplay(isLbs ? Math.round(kgToLbs(bodyWeightKg)) : Math.round(bodyWeightKg));
            setBwOpen(true);
          }}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            paddingHorizontal: 10,
            paddingVertical: 4,
            borderRadius: RADII.pill,
            backgroundColor: theme.dark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)',
          }}
        >
          <AppText size="xxsm" weight="semibold" tone="sub" tabular>
            BW {bwDisplay}
          </AppText>
          {onQuickEditBodyweight ? <Ionicons name="pencil" size={10} color={c.subText} /> : null}
        </Pressable>
      </View>

      {onQuickEditBodyweight ? (
        <AppModal visible={bwOpen} onClose={() => setBwOpen(false)} title={l('Bodyweight', 'Poids', 'الوزن')}>
          <HapticRulerInput
            value={tempBwDisplay}
            min={isLbs ? 80 : 35}
            max={isLbs ? 440 : 200}
            step={1}
            unit={unitWeight}
            onChange={setTempBwDisplay}
          />
          <AppButton
            title={l('Save', 'Enregistrer', 'حفظ')}
            fullWidth
            onPress={() => {
              const kg = isLbs ? lbsToKg(tempBwDisplay) : tempBwDisplay;
              onQuickEditBodyweight(Math.max(35, Math.min(250, Number(kg.toFixed(1)))));
              setBwOpen(false);
            }}
          />
        </AppModal>
      ) : null}
    </View>
  );
}
