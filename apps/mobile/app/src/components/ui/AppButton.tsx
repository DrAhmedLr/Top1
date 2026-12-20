import React, { useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { USE_NATIVE_DRIVER } from '../../theme/animations';
import { hexToRgba, RADII } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeProvider';
import { impactLight } from '../../utils/haptics';
import { playSound } from '../../utils/soundscape';
import { AppText, type TextTone } from './AppText';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'destructive'
  | 'danger'
  | 'check'
  | 'gold';

export type ButtonSize = 'sm' | 'md' | 'lg';

export interface AppButtonProps {
  title?: string;
  label?: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  pill?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Clean Apple-style tactile button with spring scale physics (0.97 on press),
 * subtle top hairline sheen, and calibrated haptic detent.
 */
export function AppButton({
  title,
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  fullWidth = false,
  pill = false,
  leftIcon,
  rightIcon,
  style,
}: AppButtonProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const resolvedLabel = title ?? label ?? '';

  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  const height = size === 'sm' ? 38 : size === 'lg' ? 52 : 46;
  const paddingHorizontal = size === 'sm' ? 14 : size === 'lg' ? 22 : 18;
  const radius = pill ? RADII.pill : size === 'sm' ? 12 : 14;

  const gradientMap: Record<ButtonVariant, [string, string]> = {
    primary: [c.constantOvertone, c.constant],
    secondary: theme.dark ? [c.thirdBg, c.thirdBg] : ['#ECEEF2', '#E5E7EC'],
    outline: ['transparent', 'transparent'],
    ghost: ['transparent', 'transparent'],
    destructive: ['#FF5B52', c.notificationBadge],
    danger: ['#FF5B52', c.danger],
    check: ['#42E06B', c.check],
    gold: ['#FFE066', '#E5A900'],
  };

  const solidBgMap: Partial<Record<ButtonVariant, string>> = {
    primary: c.constant,
    secondary: c.thirdBg,
    check: c.check,
    danger: c.danger,
    destructive: c.notificationBadge,
  };

  const textToneMap: Record<ButtonVariant, TextTone> = {
    primary: 'constantT',
    secondary: 'reg',
    outline: 'reg',
    ghost: 'constant',
    destructive: 'white',
    danger: 'white',
    check: 'black',
    gold: 'black',
  };

  const onPressIn = () => {
    if (disabled || loading) return;
    impactLight();
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 0.968,
        friction: 7,
        tension: 340,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(opacity, {
        toValue: variant === 'ghost' ? 0.55 : 0.9,
        duration: 80,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start();
  };

  const onPressOut = () => {
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        friction: 6,
        tension: 260,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 140,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start();
  };

  const handlePress = () => {
    if (disabled || loading) return;
    playSound('tick', 0.32);
    onPress?.();
  };

  const isFlatSolid = variant === 'primary' || variant === 'secondary';
  const borderColor =
    variant === 'outline'
      ? theme.dark
        ? hexToRgba('#FFFFFF', 0.16)
        : hexToRgba('#000000', 0.12)
      : variant === 'ghost'
        ? 'transparent'
        : variant === 'secondary'
          ? theme.dark
            ? hexToRgba('#FFFFFF', 0.06)
            : hexToRgba('#000000', 0.04)
          : hexToRgba('#FFFFFF', 0.16);

  const innerContent = loading ? (
    <ActivityIndicator
      size="small"
      color={variant === 'primary' || variant === 'danger' || variant === 'destructive' ? '#FFFFFF' : c.text}
    />
  ) : (
    <>
      {leftIcon ? <View>{leftIcon}</View> : null}
      <AppText
        size={size === 'sm' ? 'sm' : 'md'}
        weight={variant === 'ghost' ? 'semibold' : 'bold'}
        tone={textToneMap[variant]}
        align="center"
        style={{ letterSpacing: -0.1, flexShrink: 1 }}
      >
        {resolvedLabel}
      </AppText>
      {rightIcon ? <View>{rightIcon}</View> : null}
    </>
  );

  return (
    <View
      style={[
        {
          width: fullWidth ? '100%' : undefined,
          opacity: disabled ? 0.4 : 1,
        },
        style,
      ]}
    >
      <Pressable
        onPress={handlePress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        disabled={disabled || loading}
        style={[
          { width: '100%' },
          Platform.OS === 'web' && !disabled && !loading
            ? ({ cursor: 'pointer' } as ViewStyle)
            : undefined,
        ]}
      >
        <Animated.View
          style={{
            minHeight: height,
            borderRadius: radius,
            overflow: 'hidden',
            borderWidth: variant === 'ghost' ? 0 : 1,
            borderColor,
            backgroundColor: isFlatSolid ? solidBgMap[variant] : undefined,
            transform: [{ scale }],
            opacity,
          }}
        >
          {isFlatSolid ? (
            <View
              style={{
                minHeight: height,
                paddingHorizontal,
                paddingVertical: 8,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 7,
              }}
            >
              {innerContent}
            </View>
          ) : (
            <LinearGradient
              colors={gradientMap[variant]}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={{
                minHeight: height,
                paddingHorizontal,
                paddingVertical: 8,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 7,
              }}
            >
              {innerContent}
            </LinearGradient>
          )}
        </Animated.View>
      </Pressable>
    </View>
  );
}
