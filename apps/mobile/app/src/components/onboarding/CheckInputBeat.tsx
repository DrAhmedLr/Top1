import React from 'react';
import { lbsToKg, type RankingSex, type WeightUnit } from '@top1/shared/client';
import { impactLight } from '../../utils/haptics';
import { playSound } from '../../utils/soundscape';
import type { LocalePick } from '../../utils/tierPresentation';
import { HapticRulerInput } from '../inputs';
import { AppButton, AppCard, AppText, SegmentedControl } from '../ui';

export function CheckInputBeat({
  rankingSex,
  unitWeight,
  bwDisplay,
  onChangeSex,
  onChangeUnit,
  onChangeBodyweightKg,
  onNext,
  l,
}: {
  rankingSex: RankingSex;
  unitWeight: WeightUnit;
  bwDisplay: number;
  onChangeSex: (sex: RankingSex) => void;
  onChangeUnit: (unit: WeightUnit) => void;
  onChangeBodyweightKg: (kg: number) => void;
  onNext: () => void;
  l: LocalePick;
}) {
  return (
    <>
      <AppCard style={{ gap: 20, paddingVertical: 22 }}>
        <AppText size="xsm" tone="sub" align="center">
          {l(
            'Bodyweight calibrates every % score automatically.',
            'Ton poids calibre chaque score % automatiquement.',
            'وزنك يعاير كل نسبة مئوية تلقائياً.'
          )}
        </AppText>

        <SegmentedControl
          value={rankingSex}
          onChange={onChangeSex}
          options={[
            { label: l('Male', 'Homme', 'ذكر'), value: 'Male' },
            { label: l('Female', 'Femme', 'أنثى'), value: 'Female' },
          ]}
        />

        <SegmentedControl
          value={unitWeight}
          onChange={onChangeUnit}
          options={[
            { label: 'kg', value: 'kg' },
            { label: 'lbs', value: 'lbs' },
          ]}
        />

        <HapticRulerInput
          label={l('Bodyweight', 'Poids', 'وزن الجسم')}
          value={bwDisplay}
          min={unitWeight === 'lbs' ? 80 : 35}
          max={unitWeight === 'lbs' ? 440 : 200}
          step={1}
          unit={unitWeight}
          onChange={(nextVal) => {
            const nextKg = unitWeight === 'lbs' ? lbsToKg(nextVal) : nextVal;
            onChangeBodyweightKg(Math.max(35, Math.min(250, Number(nextKg.toFixed(1)))));
          }}
        />
      </AppCard>

      <AppButton
        title={l('Check My %', 'Calculer mon %', 'احسب نسبتي %')}
        size="lg"
        fullWidth
        pill
        onPress={() => {
          playSound('next_step', 0.4);
          impactLight();
          onNext();
        }}
      />
    </>
  );
}
