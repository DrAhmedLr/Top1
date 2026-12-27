import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import type { AvatarConfig } from '@top1/shared/client';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba } from '../../theme/tokens';
import { AppText } from './AppText';

export interface AvatarViewProps {
  config?: Partial<AvatarConfig> & { presetKey?: string };
  size?: number;
  borderColor?: string;
  borderId?: string | null;
  presetKey?: string | null;
  name?: string;
}

function initialsFromName(name?: string): string {
  if (!name) return '';
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Clean-room minimalist athletic monogram / vector emblem avatar.
 * Zero third-party raster assets or spinning cosmetic rings.
 */
export function AvatarView({
  config,
  size = 48,
  borderColor,
  name,
}: AvatarViewProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const accent = borderColor ?? config?.outfitColor ?? c.constant;
  const initials = initialsFromName(name);

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: 'hidden',
        borderWidth: 1.5,
        borderColor: hexToRgba(accent, 0.55),
        backgroundColor: hexToRgba(accent, theme.dark ? 0.16 : 0.12),
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {initials ? (
        <AppText
          weight="black"
          style={{
            color: accent,
            fontSize: Math.max(11, Math.round(size * 0.36)),
            letterSpacing: 0.4,
            includeFontPadding: false,
          }}
        >
          {initials}
        </AppText>
      ) : (
        <Svg width={Math.round(size * 0.56)} height={Math.round(size * 0.56)} viewBox="0 0 24 24">
          <Circle cx={12} cy={8.5} r={4} fill={accent} />
          <Path
            d="M4.5 20C4.5 16.2 7.8 14 12 14C16.2 14 19.5 16.2 19.5 20"
            fill="none"
            stroke={accent}
            strokeWidth={2.2}
            strokeLinecap="round"
          />
        </Svg>
      )}
    </View>
  );
}
