import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { parseLocaleNumber } from '@top1/shared/client';
import { useBumpSpring } from '../../theme/animations';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { selectionHaptic } from '../../utils/haptics';
import { playSound } from '../../utils/soundscape';
import { AppText } from '../ui/AppText';

export interface HapticRulerInputProps {
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (next: number) => void;
  accentColor?: string;
  label?: string;
  decimals?: number;
  prefix?: string;
}

const TICK_GAP = 14;

/**
 * Apple Health / Measure style horizontal haptic tick ruler.
 * Tap the big numeral to type directly; drag/scroll the ruler or press-hold -/+ to scrub.
 */
export function HapticRulerInput({
  value,
  min,
  max,
  step,
  unit,
  onChange,
  accentColor,
  label,
  decimals,
  prefix = '',
}: HapticRulerInputProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const accent = accentColor ?? c.constant;

  const resolvedDecimals =
    decimals ?? (step < 0.1 ? 2 : step < 1 ? 1 : 0);

  const totalSteps = useMemo(
    () => Math.max(1, Math.round((max - min) / step)),
    [min, max, step]
  );

  const clampAndSnap = (raw: number) => {
    const idx = Math.max(0, Math.min(totalSteps, Math.round((raw - min) / step)));
    return Number((min + idx * step).toFixed(resolvedDecimals));
  };

  const currentIdx = Math.max(0, Math.min(totalSteps, Math.round((value - min) / step)));
  const scrollRef = useRef<ScrollView>(null);
  const lastIdxRef = useRef(currentIdx);
  const isUserScrollingRef = useRef(false);
  const ignoreScrollUntilRef = useRef(0);
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdDelayRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isHoldingRef = useRef(false);
  const suppressPressUntilRef = useRef(0);
  const [rulerWidth, setRulerWidth] = useState(300);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const { scale, bump } = useBumpSpring();

  const sidePad = Math.max(40, rulerWidth / 2);

  useEffect(() => {
    if (isUserScrollingRef.current) return;
    lastIdxRef.current = currentIdx;
    const x = currentIdx * TICK_GAP;
    ignoreScrollUntilRef.current = Date.now() + 260;
    scrollRef.current?.scrollTo({ x, animated: false });
  }, [currentIdx, rulerWidth]);

  useEffect(() => {
    return () => {
      if (holdDelayRef.current) clearTimeout(holdDelayRef.current);
      if (holdTimerRef.current) clearInterval(holdTimerRef.current);
      if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    };
  }, []);

  const emitIndex = (idx: number, fromUser = true) => {
    const clampedIdx = Math.max(0, Math.min(totalSteps, idx));
    if (clampedIdx === lastIdxRef.current) return;
    lastIdxRef.current = clampedIdx;
    const nextVal = Number((min + clampedIdx * step).toFixed(resolvedDecimals));
    if (fromUser) {
      selectionHaptic();
      playSound('ruler_tick', 0.32);
      bump(1.06);
    }
    onChange(nextVal);
  };

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (Date.now() < ignoreScrollUntilRef.current) return;
    isUserScrollingRef.current = true;
    const x = e.nativeEvent.contentOffset.x;
    const idx = Math.round(x / TICK_GAP);
    emitIndex(idx, true);
    if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    scrollTimeoutRef.current = setTimeout(() => {
      isUserScrollingRef.current = false;
    }, 180);
  };

  const nudge = (deltaSteps: number) => {
    const baseIdx = isHoldingRef.current ? lastIdxRef.current : currentIdx;
    const nextIdx = Math.max(0, Math.min(totalSteps, baseIdx + deltaSteps));
    if (nextIdx === baseIdx) return;
    lastIdxRef.current = baseIdx;
    ignoreScrollUntilRef.current = Date.now() + 360;
    isUserScrollingRef.current = false;
    emitIndex(nextIdx, true);
    scrollRef.current?.scrollTo({ x: nextIdx * TICK_GAP, animated: false });
  };

  const handleStepPress = (deltaSteps: number) => {
    if (Date.now() < suppressPressUntilRef.current) return;
    nudge(deltaSteps);
  };

  const startContinuousHold = (deltaSteps: number) => {
    isHoldingRef.current = true;
    nudge(deltaSteps);
    if (holdTimerRef.current) clearInterval(holdTimerRef.current);
    holdTimerRef.current = setInterval(() => {
      nudge(deltaSteps);
    }, 90);
  };

  const stopHold = () => {
    if (holdDelayRef.current) {
      clearTimeout(holdDelayRef.current);
      holdDelayRef.current = null;
    }
    if (holdTimerRef.current) {
      clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (isHoldingRef.current) {
      isHoldingRef.current = false;
      suppressPressUntilRef.current = Date.now() + 260;
    }
  };

  const ticks = useMemo(() => {
    // Cap rendered tick DOM nodes safely for ultra-wide ranges
    const arr: number[] = [];
    const stride = totalSteps > 260 ? Math.ceil(totalSteps / 260) : 1;
    for (let i = 0; i <= totalSteps; i++) {
      if (i % stride === 0 || i === totalSteps) arr.push(i);
    }
    return arr;
  }, [totalSteps]);

  const effectiveTickGap = totalSteps > 260 ? TICK_GAP * Math.ceil(totalSteps / 260) : TICK_GAP;
  const formattedVal = Number(value.toFixed(resolvedDecimals)).toString();

  const onLayoutRuler = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 20 && Math.abs(w - rulerWidth) > 2) setRulerWidth(w);
  };

  return (
    <View style={{ gap: 10 }}>
      {label ? (
        <AppText size="xsm" weight="semibold" tone="sub" align="center">
          {label}
        </AppText>
      ) : null}

      {/* Big Numeral Readout with Circular - / + Buttons */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Decrease"
          onPress={() => handleStepPress(-1)}
          onLongPress={() => startContinuousHold(-1)}
          delayLongPress={300}
          onPressOut={stopHold}
          hitSlop={8}
          style={({ pressed }) => ({
            width: 42,
            height: 42,
            borderRadius: 21,
            backgroundColor: pressed ? hexToRgba(accent, 0.25) : c.thirdBg,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 1,
            borderColor: theme.dark ? hexToRgba('#FFFFFF', 0.08) : hexToRgba('#000000', 0.06),
          })}
        >
          <AppText size="lg" weight="bold">−</AppText>
        </Pressable>

        {editing ? (
          <View style={{ minWidth: 120, alignItems: 'center' }}>
            <TextInput
              autoFocus
              keyboardType="decimal-pad"
              value={draft}
              onChangeText={setDraft}
              onBlur={() => {
                const parsed = parseLocaleNumber(draft);
                if (parsed !== null) {
                  const snapped = clampAndSnap(parsed);
                  onChange(snapped);
                  lastIdxRef.current = Math.round((snapped - min) / step);
                }
                setEditing(false);
              }}
              onSubmitEditing={() => {
                const parsed = parseLocaleNumber(draft);
                if (parsed !== null) {
                  const snapped = clampAndSnap(parsed);
                  onChange(snapped);
                  lastIdxRef.current = Math.round((snapped - min) / step);
                }
                setEditing(false);
              }}
              style={{
                minWidth: 110,
                paddingVertical: 6,
                paddingHorizontal: 14,
                borderRadius: 12,
                backgroundColor: c.thirdBg,
                borderWidth: 1.5,
                borderColor: accent,
                color: c.text,
                fontSize: 32,
                fontWeight: '800',
                textAlign: 'center',
              }}
            />
          </View>
        ) : (
          <Pressable
            onPress={() => {
              setDraft(formattedVal);
              setEditing(true);
            }}
            style={{ minWidth: 120, alignItems: 'center' }}
          >
            <Animated.View
              style={{
                flexDirection: 'row',
                alignItems: 'baseline',
                gap: 5,
                transform: [{ scale }],
              }}
            >
              <AppText
                weight="black"
                tabular
                style={{ fontSize: 38, lineHeight: 42, letterSpacing: -0.8 }}
              >
                {prefix}{formattedVal}
              </AppText>
              <AppText size="md" weight="bold" style={{ color: accent }}>
                {unit}
              </AppText>
            </Animated.View>
          </Pressable>
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Increase"
          onPress={() => handleStepPress(1)}
          onLongPress={() => startContinuousHold(1)}
          delayLongPress={300}
          onPressOut={stopHold}
          hitSlop={8}
          style={({ pressed }) => ({
            width: 42,
            height: 42,
            borderRadius: 21,
            backgroundColor: pressed ? hexToRgba(accent, 0.25) : c.thirdBg,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 1,
            borderColor: theme.dark ? hexToRgba('#FFFFFF', 0.08) : hexToRgba('#000000', 0.06),
          })}
        >
          <AppText size="lg" weight="bold">+</AppText>
        </Pressable>
      </View>

      {/* Horizontal Haptic Tick Ruler */}
      <View
        onLayout={onLayoutRuler}
        style={{
          height: 54,
          borderRadius: 14,
          backgroundColor: theme.dark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
          borderWidth: 1,
          borderColor: theme.dark ? hexToRgba('#FFFFFF', 0.07) : hexToRgba('#000000', 0.05),
          overflow: 'hidden',
          justifyContent: 'center',
        }}
      >
        <ScrollView
          ref={scrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={TICK_GAP}
          decelerationRate="fast"
          scrollEventThrottle={16}
          onScroll={handleScroll}
          contentContainerStyle={{
            paddingHorizontal: sidePad,
            alignItems: 'flex-end',
            height: 54,
          }}
          style={Platform.OS === 'web' ? ({ cursor: 'grab' } as object) : undefined}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-end',
              height: 46,
              width: totalSteps * TICK_GAP + 1,
            }}
          >
            {ticks.map((i) => {
              const isMajor = i % 10 === 0;
              const isMid = i % 5 === 0 && !isMajor;
              const tickHeight = isMajor ? 22 : isMid ? 15 : 9;
              return (
                <View
                  key={i}
                  style={{
                    position: 'absolute',
                    left: i * TICK_GAP,
                    bottom: 8,
                    width: 2,
                    marginLeft: -1,
                    height: tickHeight,
                    borderRadius: 1,
                    backgroundColor: isMajor
                      ? theme.dark
                        ? 'rgba(255,255,255,0.5)'
                        : 'rgba(0,0,0,0.42)'
                      : theme.dark
                        ? 'rgba(255,255,255,0.18)'
                        : 'rgba(0,0,0,0.16)',
                  }}
                />
              );
            })}
            {/* Hidden spacer so scrollbar covers full range even with strided ticks */}
            <View style={{ width: effectiveTickGap > 0 ? totalSteps * TICK_GAP : 1, height: 1 }} />
          </View>
        </ScrollView>

        {/* Center Precision Needle */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: '50%',
            marginLeft: -1.5,
            top: 6,
            bottom: 6,
            width: 3,
            borderRadius: RADII.pill,
            backgroundColor: accent,
          }}
        />
      </View>
    </View>
  );
}
