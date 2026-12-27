import React from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { selectionHaptic } from '../../utils/haptics';
import { playSound } from '../../utils/soundscape';
import type { LocalePick } from '../../utils/tierPresentation';
import { AppCard, AppText } from '../ui';

const RPE_LEVELS: Array<{
  rpe: number;
  rir: number;
  label: [string, string, string];
  color: string;
}> = [
  { rpe: 6, rir: 4, label: ['Easy', 'Facile', 'سهل'], color: '#30D158' },
  { rpe: 7, rir: 3, label: ['Steady', 'Modéré', 'متوازن'], color: '#64D2FF' },
  { rpe: 8, rir: 2, label: ['Hard', 'Dur', 'قوي'], color: '#0A84FF' },
  { rpe: 9, rir: 1, label: ['Heavy', 'Intense', 'شديد'], color: '#FF9F0A' },
  { rpe: 10, rir: 0, label: ['Max', 'Max', 'أقصى'], color: '#FF453A' },
];

export function TodayReadinessBar({
  targetRpe,
  onSelectRpe,
  l,
}: {
  targetRpe: number;
  onSelectRpe: (rpe: number) => void;
  l: LocalePick;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const activeRpeSpec = RPE_LEVELS.find((x) => x.rpe === targetRpe) ?? RPE_LEVELS[2];

  return (
    <AppCard style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <AppText size="md" weight="bold">
          {l('Effort Target', 'Intensité', 'الجهد')}
        </AppText>
        <View
          style={{
            paddingHorizontal: 11,
            paddingVertical: 4,
            borderRadius: RADII.pill,
            backgroundColor: hexToRgba(activeRpeSpec.color, 0.16),
            borderWidth: 1,
            borderColor: hexToRgba(activeRpeSpec.color, 0.35),
          }}
        >
          <AppText size="xsm" weight="black" style={{ color: activeRpeSpec.color }} tabular>
            RPE {activeRpeSpec.rpe} · {activeRpeSpec.rir} RIR · {l(...activeRpeSpec.label)}
          </AppText>
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 6 }}>
        {RPE_LEVELS.map((lvl) => {
          const active = lvl.rpe === targetRpe;
          return (
            <Pressable
              key={lvl.rpe}
              onPress={() => {
                selectionHaptic();
                playSound('ruler_tick', 0.38);
                onSelectRpe(lvl.rpe);
              }}
              style={{
                flex: 1,
                paddingVertical: 12,
                borderRadius: 12,
                alignItems: 'center',
                gap: 4,
                backgroundColor: active ? hexToRgba(lvl.color, 0.2) : c.thirdBg,
                borderWidth: 1.5,
                borderColor: active ? lvl.color : 'transparent',
              }}
            >
              <AppText
                size="md"
                weight="black"
                tabular
                style={{ color: active ? lvl.color : c.text }}
              >
                {lvl.rpe}
              </AppText>
              <View
                style={{
                  width: 18,
                  height: 3,
                  borderRadius: 2,
                  backgroundColor: active ? lvl.color : hexToRgba(lvl.color, 0.35),
                }}
              />
            </Pressable>
          );
        })}
      </View>
    </AppCard>
  );
}
