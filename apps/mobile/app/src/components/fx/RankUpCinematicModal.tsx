import React, { useEffect, useRef, useState } from 'react';
import { Animated, Modal, View } from 'react-native';
import type { RankTier } from '@apexlift/shared';
import { AppButton, AppText, RankBadge } from '../ui';
import { USE_NATIVE_DRIVER } from '../../theme/animations';
import { RANK_SOLID_ACCENT } from '../../theme/rankGradients';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { impactHeavy, notifySuccess } from '../../utils/haptics';
import { playRankTierSting } from '../../utils/soundscape';
import { ConfettiOverlay } from './ConfettiOverlay';

export interface RankUpCinematicModalProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  tier: RankTier;
  division?: 0 | 1 | 2 | 3;
  rating?: number;
  deltaSr?: number;
  mode?: 'rank' | 'muscle';
  muscleName?: string;
}

/**
 * Clean-room milestone celebration modal using original geometric SVG RankBadge.
 */
export function RankUpCinematicModal({
  visible,
  onClose,
  title = 'NEW TIER REACHED',
  subtitle,
  tier,
  division = 1,
}: RankUpCinematicModalProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const accent = RANK_SOLID_ACCENT[tier] ?? c.constant;
  const scaleAnim = useRef(new Animated.Value(0.84)).current;
  const [burstKey, setBurstKey] = useState(0);

  useEffect(() => {
    if (!visible) return;
    setBurstKey((k) => k + 1);
    impactHeavy();
    notifySuccess();
    playRankTierSting(tier);
    scaleAnim.setValue(0.84);
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 7,
      tension: 120,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [visible, tier, scaleAnim]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(6, 8, 12, 0.84)',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
        }}
      >
        <ConfettiOverlay visible={visible} burstKey={burstKey} count={30} />
        <Animated.View
          style={{
            width: '100%',
            maxWidth: 380,
            borderRadius: RADII.cardLarge,
            backgroundColor: c.secondBg,
            borderWidth: 1,
            borderColor: hexToRgba(accent, 0.55),
            padding: 26,
            alignItems: 'center',
            gap: 14,
            transform: [{ scale: scaleAnim }],
          }}
        >
          <AppText size="xxsm" weight="black" style={{ color: accent, letterSpacing: 1.4 }}>
            MILESTONE
          </AppText>
          <RankBadge tier={tier} division={division} size={96} showShine floating />
          <AppText size="xl" weight="black" align="center">
            {title}
          </AppText>
          {subtitle ? (
            <AppText size="sm" tone="sub" align="center">
              {subtitle}
            </AppText>
          ) : null}
          <AppButton label="Continue" onPress={onClose} fullWidth />
        </Animated.View>
      </View>
    </Modal>
  );
}
