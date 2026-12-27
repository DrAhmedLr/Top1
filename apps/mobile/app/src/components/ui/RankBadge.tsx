import React, { useEffect, useId, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Stop } from 'react-native-svg';
import type { RankTier } from '@top1/shared/client';
import { useFloatEffect } from '../../theme/animations';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba } from '../../theme/tokens';
import { percentToVisualSpec } from '../../utils/tierPresentation';
import { AppText } from './AppText';

export interface PercentageBadgeProps {
  topPercent?: number | null;
  tier?: RankTier;
  division?: 0 | 1 | 2 | 3;
  size?: number;
  showLabel?: boolean;
  showShine?: boolean;
  floating?: boolean;
  compact?: boolean;
}

export type RankBadgeProps = PercentageBadgeProps;

const TIER_TO_FALLBACK_PERCENT: Record<RankTier, number | null> = {
  Olympian: 0.1,
  Titan: 0.5,
  Champion: 1,
  Elite: 2.5,
  Veteran: 5,
  Intermediate: 10,
  Enthusiast: 25,
  Novice: 50,
  Rookie: 70,
  Unranked: null,
};

/**
 * Pure coded Apple-Watch-inspired SVG Precision Percentage Ring.
 * Directly displays your exact Top % level with smooth logarithmic ring sweep.
 * Zero league shields, zero Roman numerals.
 */
export function PercentageBadge({
  topPercent,
  tier = 'Unranked',
  size = 64,
  showLabel = false,
  showShine = false,
  floating = false,
  compact,
}: PercentageBadgeProps) {
  const { theme } = useTheme();
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  const resolvedPercent =
    topPercent !== undefined ? topPercent : TIER_TO_FALLBACK_PERCENT[tier] ?? null;
  const spec = percentToVisualSpec(resolvedPercent);
  const isUnranked = resolvedPercent === null || !Number.isFinite(resolvedPercent) || resolvedPercent <= 0;
  const isCompact = compact ?? size < 52;
  const floatY = useFloatEffect(floating ? 3.5 : 0, 2800);

  // Smoothly interpolate ring fill across iOS, Android, and Web without SVG native-driver warnings.
  const [displayProgress, setDisplayProgress] = useState(spec.progress);
  const currentProgressRef = useRef(spec.progress);

  useEffect(() => {
    const startVal = currentProgressRef.current;
    const endVal = spec.progress;
    if (Math.abs(endVal - startVal) < 0.004) {
      currentProgressRef.current = endVal;
      setDisplayProgress(endVal);
      return;
    }

    const duration = 340;
    const startTime = Date.now();
    let rafId = 0;

    const tick = () => {
      const elapsed = Date.now() - startTime;
      const t = Math.min(1, elapsed / duration);
      // Apple ease-out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      const next = startVal + (endVal - startVal) * eased;
      currentProgressRef.current = next;
      setDisplayProgress(next);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [spec.progress]);

  const strokeWidth = isCompact ? Math.max(3, Math.round(size * 0.095)) : Math.max(4.5, Math.round(size * 0.088));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - Math.max(0, Math.min(1, displayProgress)));
  const discBg = theme.dark ? '#111216' : '#FFFFFF';
  const trackColor = theme.dark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)';
  const gradId = `pctRing_${safeId}`;

  const valueFontSize = isCompact
    ? Math.max(9.5, Math.round(size * 0.27))
    : Math.max(14, Math.round(size * (spec.compactLabel.length >= 4 ? 0.21 : 0.255)));

  const haloVisible = showShine && !isUnranked && (resolvedPercent ?? 100) <= 5;

  const badgeCore = (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: discBg,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: isUnranked
          ? theme.dark
            ? 'rgba(255,255,255,0.06)'
            : 'rgba(0,0,0,0.05)'
          : hexToRgba(spec.color, theme.dark ? 0.24 : 0.18),
        ...(haloVisible
          ? {
              shadowColor: spec.color,
              shadowOffset: { width: 0, height: 0 },
              shadowOpacity: 0.45,
              shadowRadius: Math.round(size * 0.22),
              elevation: 6,
            }
          : {}),
      }}
    >
      <Svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}
      >
        <Defs>
          <SvgGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={spec.color} />
            <Stop offset="100%" stopColor={spec.secondaryColor} />
          </SvgGradient>
        </Defs>

        {/* Track */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          strokeDasharray={isUnranked ? '4 4' : undefined}
          fill="none"
        />

        {/* Progress Arc */}
        {!isUnranked && displayProgress > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={`url(#${gradId})`}
            strokeWidth={strokeWidth}
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            fill="none"
          />
        ) : null}
      </Svg>

      {/* Center Readout */}
      <View style={{ alignItems: 'center', justifyContent: 'center' }}>
        {!isCompact && !isUnranked ? (
          <AppText
            weight="bold"
            style={{
              fontSize: Math.max(8, Math.round(size * 0.115)),
              lineHeight: Math.max(9, Math.round(size * 0.13)),
              color: spec.color,
              letterSpacing: 0.8,
              includeFontPadding: false,
            }}
          >
            TOP
          </AppText>
        ) : null}
        <AppText
          weight="black"
          tabular
          style={{
            fontSize: valueFontSize,
            lineHeight: Math.round(valueFontSize * 1.12),
            color: isUnranked ? theme.colors.subText : theme.colors.text,
            letterSpacing: -0.4,
            includeFontPadding: false,
          }}
        >
          {spec.compactLabel}
        </AppText>
      </View>
    </View>
  );

  return (
    <View style={{ alignItems: 'center', gap: 5 }}>
      {floating ? (
        <Animated.View style={{ transform: [{ translateY: floatY }] }}>
          {badgeCore}
        </Animated.View>
      ) : (
        badgeCore
      )}
      {showLabel ? (
        <AppText size="xsm" weight="bold" style={{ color: spec.color }} tabular>
          {isUnranked ? '—' : spec.fullLabel}
        </AppText>
      ) : null}
    </View>
  );
}

/**
 * Backward-compatible alias so every existing screen seamlessly renders the new PercentageBadge.
 */
export const RankBadge = PercentageBadge;
