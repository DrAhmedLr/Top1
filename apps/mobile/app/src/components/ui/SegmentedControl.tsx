import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, View, type LayoutChangeEvent } from 'react-native';
import { USE_NATIVE_DRIVER } from '../../theme/animations';
import { hexToRgba, RADII } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeProvider';
import { selectionHaptic } from '../../utils/haptics';
import { playSound } from '../../utils/soundscape';
import { AppText } from './AppText';

export interface SegmentedOption<T extends string> {
  label: string;
  value: T;
}

export interface SegmentedControlProps<T extends string> {
  options: Array<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
}

/**
 * iOS-inspired segmented control with a sliding spring thumb pill & haptic click.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [innerWidth, setInnerWidth] = useState(0);
  const activeIdx = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );
  const thumbX = useRef(new Animated.Value(0)).current;
  const segmentWidth = options.length > 0 ? innerWidth / options.length : 0;

  useEffect(() => {
    if (segmentWidth <= 0) return;
    Animated.spring(thumbX, {
      toValue: activeIdx * segmentWidth,
      friction: 8,
      tension: 260,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [activeIdx, segmentWidth, thumbX]);

  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width - 6;
    if (w > 0 && Math.abs(w - innerWidth) > 1) {
      setInnerWidth(w);
      if (options.length > 0) {
        thumbX.setValue((activeIdx * w) / options.length);
      }
    }
  };

  return (
    <View
      onLayout={onLayout}
      style={{
        flexDirection: 'row',
        backgroundColor: theme.dark ? c.thirdBg : '#E8E8ED',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: theme.dark ? hexToRgba('#FFFFFF', 0.06) : hexToRgba('#000000', 0.04),
        padding: 3,
        position: 'relative',
      }}
    >
      {segmentWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 3,
            top: 3,
            bottom: 3,
            width: segmentWidth,
            borderRadius: 9,
            backgroundColor: theme.dark ? '#2C2C32' : '#FFFFFF',
            borderWidth: theme.dark ? 1 : 0,
            borderColor: theme.dark ? hexToRgba('#FFFFFF', 0.09) : 'transparent',
            shadowColor: '#000000',
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: theme.dark ? 0.3 : 0.1,
            shadowRadius: 3,
            elevation: 2,
            transform: [{ translateX: thumbX }],
          }}
        />
      ) : null}
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => {
              if (opt.value === value) return;
              selectionHaptic();
              playSound('tick', 0.25);
              onChange(opt.value);
            }}
            style={{
              flex: 1,
              paddingVertical: 8,
              borderRadius: RADII.sm,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <AppText
              size="sm"
              weight={active ? 'bold' : 'medium'}
              tone={active ? 'reg' : 'sub'}
            >
              {opt.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
