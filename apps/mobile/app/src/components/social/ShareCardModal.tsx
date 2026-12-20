import React, { useState } from 'react';
import { Modal, Platform, Share, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatDuration, formatWeight, RANKED_MUSCLE_GROUPS, type RankTier, type WeightUnit } from '@apexlift/shared';
import { MuscleBodygraphSvg, type MuscleRankEntry } from '../rank/MuscleBodygraphSvg';
import { AppButton, AppText, RankBadge } from '../ui';
import { RANK_SOLID_ACCENT } from '../../theme/rankGradients';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { notifySuccess } from '../../utils/haptics';
import { playSound } from '../../utils/soundscape';

export interface ShareCardModalProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  authorName: string;
  durationSeconds: number;
  totalVolumeKg: number;
  totalSets: number;
  prCount: number;
  unit: WeightUnit;
  tier?: RankTier;
  workedMuscles?: string[];
}

export function ShareCardModal({
  visible,
  onClose,
  title,
  authorName,
  durationSeconds,
  totalVolumeKg,
  totalSets,
  prCount,
  unit,
  tier = 'Unranked',
  workedMuscles = [],
}: ShareCardModalProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const accent = RANK_SOLID_ACCENT[tier] ?? c.constant;
  const [copied, setCopied] = useState(false);

  const musclesMap: Record<string, MuscleRankEntry> = {};
  for (const m of RANKED_MUSCLE_GROUPS) {
    const hit = workedMuscles.includes(m);
    musclesMap[m] = {
      muscle: m,
      rating: hit ? 540 : 0,
      tier: hit ? (tier === 'Unranked' ? 'Elite' : tier) : 'Unranked',
      division: 1,
      label: hit ? tier : 'Unranked',
      topExerciseName: null,
      topExerciseId: null,
      exerciseCount: hit ? 1 : 0,
    };
  }

  const handleShare = async () => {
    const summary = `${title} · ${authorName}\n${formatDuration(durationSeconds)} · ${formatWeight(totalVolumeKg, unit)} · ${totalSets} sets${prCount > 0 ? ` · ${prCount} PR` : ''}\nTOP1.Fit`;
    playSound('challenge_claim');
    notifySuccess();
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(summary);
        setCopied(true);
        setTimeout(() => {
          setCopied(false);
          onClose();
        }, 1200);
        return;
      }
      await Share.share({ message: summary });
    } catch {
      // non-fatal
    }
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(6, 8, 12, 0.84)',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 20,
        }}
      >
        <View
          style={{
            width: '100%',
            maxWidth: 380,
            borderRadius: RADII.cardLarge,
            backgroundColor: c.secondBg,
            borderWidth: 1,
            borderColor: hexToRgba(accent, 0.45),
            padding: 20,
            gap: 14,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <AppText size="xxsm" weight="black" tone="constant" style={{ letterSpacing: 1 }}>
                TOP1.FIT
              </AppText>
              <AppText size="lg" weight="black" numberOfLines={1}>
                {title}
              </AppText>
              <AppText size="xsm" tone="sub">
                {authorName}
              </AppText>
            </View>
            <RankBadge tier={tier} size={46} />
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', paddingVertical: 8 }}>
            <MuscleBodygraphSvg muscles={musclesMap} side="front" height={128} />
            <MuscleBodygraphSvg muscles={musclesMap} side="back" height={128} />
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[
              { icon: 'time-outline' as const, label: formatDuration(durationSeconds) },
              { icon: 'barbell-outline' as const, label: formatWeight(totalVolumeKg, unit) },
              { icon: 'checkmark-circle-outline' as const, label: `${totalSets} sets` },
            ].map((stat) => (
              <View
                key={stat.label}
                style={{
                  flex: 1,
                  backgroundColor: c.thirdBg,
                  borderRadius: RADII.input,
                  paddingVertical: 10,
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <Ionicons name={stat.icon} size={16} color={c.constant} />
                <AppText size="xsm" weight="bold">
                  {stat.label}
                </AppText>
              </View>
            ))}
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <AppButton label="Close" variant="secondary" onPress={onClose} style={{ flex: 1 }} />
            <AppButton
              label={copied ? 'Copied' : 'Copy Summary'}
              variant={copied ? 'check' : 'primary'}
              onPress={() => void handleShare()}
              style={{ flex: 1.4 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
