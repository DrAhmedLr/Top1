import React from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { impactLight } from '../../utils/haptics';
import type { OptimizerDailyAction } from '../../utils/percentOptimizer';
import { playSound } from '../../utils/soundscape';
import type { LocalePick } from '../../utils/tierPresentation';
import { AppCard, AppText } from '../ui';

export function ProtocolActionList({
  dailyActions,
  completedIds,
  successProbability,
  onToggleItem,
  onOpenCoach,
  l,
}: {
  dailyActions: OptimizerDailyAction[];
  completedIds: string[];
  successProbability: number;
  onToggleItem: (itemId: string) => void;
  onOpenCoach: () => void;
  l: LocalePick;
}) {
  const { theme } = useTheme();
  const c = theme.colors;

  if (dailyActions.length === 0) return null;

  return (
    <AppCard style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <AppText size="sm" weight="bold">
          {l('Today’s % Protocol', 'Protocole % du jour', 'خطة اليوم %')}
        </AppText>
        <Pressable onPress={onOpenCoach}>
          <AppText size="xxsm" weight="bold" tone="constant" tabular>
            {successProbability}% {l('prob.', 'prob.', 'احتمال')}
          </AppText>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {dailyActions.map((act) => {
          const done = completedIds.includes(act.id);
          return (
            <Pressable
              key={act.id}
              onPress={() => {
                impactLight();
                playSound(done ? 'tick' : 'set_complete_1', 0.35);
                onToggleItem(act.id);
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingHorizontal: 11,
                paddingVertical: 7,
                borderRadius: RADII.pill,
                backgroundColor: done ? hexToRgba(c.check, 0.18) : c.thirdBg,
                borderWidth: 1,
                borderColor: done ? hexToRgba(c.check, 0.45) : 'transparent',
              }}
            >
              <Ionicons
                name={done ? 'checkmark-circle' : 'ellipse-outline'}
                size={14}
                color={done ? c.check : c.subText}
              />
              <AppText
                size="xxsm"
                weight="bold"
                style={{ color: done ? c.check : c.text }}
              >
                {act.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </AppCard>
  );
}
