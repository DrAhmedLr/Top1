import React from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { hexToRgba, RADII } from '../../theme/tokens';
import { useResponsiveLayout } from '../../theme/useResponsiveLayout';
import { useTheme } from '../../theme/ThemeProvider';

export interface AppCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  variant?: 'second' | 'second_outlined' | 'third' | 'gradient';
  gradientColors?: [string, string];
  elevated?: boolean;
  bordered?: boolean;
  padding?: number;
  glowColor?: string;
  selected?: boolean;
  onPress?: () => void;
}

const OUTER_LAYOUT_KEYS = new Set<keyof ViewStyle>([
  'flex',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'width',
  'minWidth',
  'maxWidth',
  'height',
  'minHeight',
  'maxHeight',
  'margin',
  'marginTop',
  'marginBottom',
  'marginLeft',
  'marginRight',
  'marginHorizontal',
  'marginVertical',
  'alignSelf',
  'position',
  'top',
  'left',
  'right',
  'bottom',
  'zIndex',
]);

function splitCardStyles(style: StyleProp<ViewStyle>): {
  outerLayoutStyle: ViewStyle;
  innerContentStyle: ViewStyle;
} {
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>;
  const outerLayoutStyle: Record<string, unknown> = {};
  const innerContentStyle: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(flat)) {
    if (value === undefined) continue;
    if (OUTER_LAYOUT_KEYS.has(key as keyof ViewStyle)) {
      outerLayoutStyle[key] = value;
    } else {
      innerContentStyle[key] = value;
    }
  }
  return {
    outerLayoutStyle: outerLayoutStyle as ViewStyle,
    innerContentStyle: innerContentStyle as ViewStyle,
  };
}

/**
 * Layered Surface Card modeled on mod_02982_getOverlaySurfaceStyle.js (cardShadow + subtle gradient + hairline)
 */
export function AppCard({
  children,
  style,
  gradientColors,
  elevated = true,
  bordered = true,
  padding,
  glowColor,
  selected = false,
  onPress,
}: AppCardProps) {
  const { theme } = useTheme();
  const { cardPad } = useResponsiveLayout();
  const resolvedPadding = padding ?? cardPad;
  const c = theme.colors;
  const colors = gradientColors ?? c.cardGradient;
  const resolvedGlow = glowColor ?? (selected ? c.constant : undefined);

  const { outerLayoutStyle, innerContentStyle } = splitCardStyles(style);
  const hasExplicitSizing =
    outerLayoutStyle.flex !== undefined ||
    outerLayoutStyle.flexBasis !== undefined ||
    outerLayoutStyle.width !== undefined;
  const shouldFillInner =
    outerLayoutStyle.flex !== undefined ||
    outerLayoutStyle.height !== undefined ||
    outerLayoutStyle.minHeight !== undefined;

  const shadowStyle: ViewStyle = elevated
    ? Platform.select<ViewStyle>({
        web: {
          boxShadow: resolvedGlow
            ? `0px 10px 30px ${hexToRgba(resolvedGlow, 0.16)}, 0px 2px 8px rgba(0,0,0,0.22)`
            : theme.dark
              ? '0px 4px 16px rgba(0, 0, 0, 0.34)'
              : '0px 2px 12px rgba(0, 0, 0, 0.05)',
        } as ViewStyle,
        default: {
          shadowColor: resolvedGlow ?? '#000000',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: resolvedGlow ? 0.2 : theme.dark ? 0.28 : 0.05,
          shadowRadius: 12,
          elevation: 3,
        },
      }) ?? {}
    : {};

  const containerStyle: StyleProp<ViewStyle> = [
    {
      ...(hasExplicitSizing ? {} : { width: '100%' }),
      borderRadius: RADII.card + 2,
      overflow: 'hidden',
      borderWidth: selected ? 1.5 : bordered ? 1 : 0,
      borderColor: resolvedGlow
        ? hexToRgba(resolvedGlow, selected ? 0.72 : 0.32)
        : theme.dark
          ? hexToRgba('#FFFFFF', 0.08)
          : hexToRgba('#000000', 0.06),
    },
    shadowStyle,
    outerLayoutStyle,
  ];

  const inner = (
    <LinearGradient
      colors={colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 0.4, y: 1 }}
      style={[
        { padding: resolvedPadding },
        shouldFillInner ? { flex: 1 } : undefined,
        innerContentStyle,
      ]}
    >
      {children}
    </LinearGradient>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          containerStyle,
          Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : undefined,
          { opacity: pressed ? 0.92 : 1, transform: [{ scale: pressed ? 0.99 : 1 }] },
        ]}
      >
        {inner}
      </Pressable>
    );
  }

  return <View style={containerStyle}>{inner}</View>;
}
