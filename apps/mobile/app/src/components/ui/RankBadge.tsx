import React from 'react';
import { Animated, View } from 'react-native';
import Svg, { Defs, LinearGradient as SvgGradient, Path, Polygon, Stop } from 'react-native-svg';
import { RANK_COLORS, RANK_DISPLAY_NAMES, type RankTier } from '@apexlift/shared';
import { useFloatEffect } from '../../theme/animations';
import { RANK_SOLID_ACCENT } from '../../theme/rankGradients';
import { AnimatedRankShine } from '../rank/AnimatedRankShine';
import { AppText } from './AppText';

export interface RankBadgeProps {
  tier: RankTier;
  division?: 0 | 1 | 2 | 3;
  size?: number;
  showLabel?: boolean;
  showShine?: boolean;
  floating?: boolean;
}

/**
 * Clean-room original TOP1.Fit geometric athletic shield crest.
 * Zero third-party image assets; crisp vector scaling at any DPR.
 */
export function RankBadge({
  tier,
  division = 1,
  size = 64,
  showLabel = false,
  showShine = false,
  floating = false,
}: RankBadgeProps) {
  const palette = RANK_COLORS[tier] ?? RANK_COLORS.Unranked;
  const accent = RANK_SOLID_ACCENT[tier] ?? palette.primary;
  const roman = division === 3 ? 'III' : division === 2 ? 'II' : division === 1 ? 'I' : '';
  const display = RANK_DISPLAY_NAMES[tier] ?? 'Unranked';
  const floatY = useFloatEffect(floating ? 3 : 0, 2800);
  const gradId = `top1Crest_${tier}_${size}`;
  const isUnranked = tier === 'Unranked';

  const glyphText = isUnranked ? '—' : roman || 'I';

  const innerBadge = (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <SvgGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor={isUnranked ? '#334155' : palette.primary} />
            <Stop offset="100%" stopColor={isUnranked ? '#1E293B' : palette.accent} />
          </SvgGradient>
        </Defs>
        {/* Outer precision hex shield */}
        <Polygon
          points="50,4 91,24 85,72 50,96 15,72 9,24"
          fill={`url(#${gradId})`}
          stroke={isUnranked ? 'rgba(148,163,184,0.35)' : 'rgba(255,255,255,0.45)'}
          strokeWidth={3.5}
        />
        {/* Inner beveled facet */}
        <Polygon
          points="50,14 81,30 76,66 50,86 24,66 19,30"
          fill="rgba(11,13,18,0.28)"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth={1.5}
        />
        {/* Top chevron peak */}
        {!isUnranked ? (
          <Path
            d="M34 38 L50 26 L66 38"
            fill="none"
            stroke="rgba(255,255,255,0.88)"
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}
      </Svg>
      <View
        style={{
          position: 'absolute',
          top: isUnranked ? undefined : '44%',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <AppText
          size={size >= 84 ? 'lg' : size >= 54 ? 'sm' : 'xxsm'}
          weight="black"
          style={{
            color: '#FFFFFF',
            letterSpacing: 0.6,
            includeFontPadding: false,
          }}
        >
          {glyphText}
        </AppText>
      </View>
    </View>
  );

  return (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <View
        style={{
          width: size,
          height: size,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {showShine && !isUnranked ? (
          <AnimatedRankShine size={Math.round(size * 1.65)} baseColor={accent} />
        ) : null}

        {floating ? (
          <Animated.View style={{ transform: [{ translateY: floatY }] }}>
            {innerBadge}
          </Animated.View>
        ) : (
          innerBadge
        )}
      </View>

      {showLabel ? (
        <AppText size="sm" weight="xbold" style={{ color: accent }}>
          {isUnranked ? display : `${display} ${roman}`}
        </AppText>
      ) : null}
    </View>
  );
}
