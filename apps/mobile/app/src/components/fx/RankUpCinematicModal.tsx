import React, { useEffect, useRef, useState } from 'react';
import { Animated, Modal, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { RankTier } from '@top1/shared/client';
import { AppButton, AppText, PercentageBadge } from '../ui';
import { USE_NATIVE_DRIVER } from '../../theme/animations';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { impactHeavy, notifySuccess } from '../../utils/haptics';
import { playSound } from '../../utils/soundscape';
import { percentToVisualSpec } from '../../utils/tierPresentation';
import { ConfettiOverlay } from './ConfettiOverlay';

export interface RankUpCinematicModalProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  metricName?: string;
  valueLabel?: string;
  previousTopPercent?: number | null;
  newTopPercent?: number | null;
  tier?: RankTier;
  division?: 0 | 1 | 2 | 3;
  rating?: number;
  deltaSr?: number;
  mode?: 'rank' | 'muscle';
  muscleName?: string;
}

/**
 * Celebratory Apple-style percentage progression reveal.
 * Animates Previous % -> New % with luminous ring, confetti burst & crystalline chord.
 */
export function RankUpCinematicModal({
  visible,
  onClose,
  title,
  subtitle,
  metricName,
  valueLabel,
  previousTopPercent,
  newTopPercent,
  tier = 'Unranked',
}: RankUpCinematicModalProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const spec = percentToVisualSpec(newTopPercent);
  const scaleAnim = useRef(new Animated.Value(0.84)).current;
  const [burstKey, setBurstKey] = useState(0);
  const [ringPercent, setRingPercent] = useState<number | null | undefined>(previousTopPercent ?? newTopPercent);

  const improved =
    typeof previousTopPercent === 'number' &&
    typeof newTopPercent === 'number' &&
    newTopPercent < previousTopPercent - 0.01;

  useEffect(() => {
    if (!visible) return;
    setBurstKey((k) => k + 1);
    setRingPercent(previousTopPercent ?? newTopPercent);
    impactHeavy();
    notifySuccess();
    playSound('pr_sparkle', 0.85);
    scaleAnim.setValue(0.84);
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 7,
      tension: 130,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();

    const t = setTimeout(() => {
      setRingPercent(newTopPercent);
    }, 240);
    return () => clearTimeout(t);
  }, [visible, previousTopPercent, newTopPercent, scaleAnim]);

  const prevSpec = percentToVisualSpec(previousTopPercent);
  const headline = title ?? metricName ?? 'Saved';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(0, 0, 0, 0.86)',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
        }}
      >
        <ConfettiOverlay visible={visible} burstKey={burstKey} count={36} />
        <Animated.View
          style={{
            width: '100%',
            maxWidth: 360,
            borderRadius: RADII.cardLarge + 4,
            backgroundColor: c.secondBg,
            borderWidth: 1,
            borderColor: hexToRgba(spec.color, 0.38),
            padding: 28,
            alignItems: 'center',
            gap: 16,
            transform: [{ scale: scaleAnim }],
          }}
        >
          <PercentageBadge
            topPercent={ringPercent}
            tier={tier}
            size={112}
            showShine
            floating
          />

          <View style={{ alignItems: 'center', gap: 4 }}>
            <AppText size="xl" weight="black" align="center">
              {headline}
            </AppText>
            {valueLabel ? (
              <AppText size="md" weight="bold" tone="sub" align="center" tabular>
                {valueLabel}
              </AppText>
            ) : null}
          </View>

          {improved ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                paddingHorizontal: 14,
                paddingVertical: 8,
                borderRadius: RADII.pill,
                backgroundColor: hexToRgba(c.check, 0.14),
                borderWidth: 1,
                borderColor: hexToRgba(c.check, 0.32),
              }}
            >
              <AppText size="sm" weight="bold" tone="sub" tabular>
                {prevSpec.fullLabel}
              </AppText>
              <Ionicons name="arrow-forward" size={14} color={c.check} />
              <AppText size="sm" weight="black" tone="check" tabular>
                {spec.fullLabel}
              </AppText>
            </View>
          ) : subtitle ? (
            <AppText size="sm" tone="sub" align="center">
              {subtitle}
            </AppText>
          ) : null}

          <AppButton label="Done" size="lg" onPress={onClose} fullWidth pill />
        </Animated.View>
      </View>
    </Modal>
  );
}
