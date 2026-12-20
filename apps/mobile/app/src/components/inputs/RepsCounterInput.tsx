import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, TextInput, View } from 'react-native';
import { useBumpSpring } from '../../theme/animations';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { impactLight, selectionHaptic } from '../../utils/haptics';
import { playSound } from '../../utils/soundscape';
import { AppText } from '../ui/AppText';

export interface RepsCounterInputProps {
  value: number;
  min?: number;
  max?: number;
  onChange: (reps: number) => void;
  accentColor?: string;
}

/**
 * Tactile spring-animated repetition counter with press-and-hold acceleration,
 * ±5 jump pills, and tap-the-number direct editing.
 */
export function RepsCounterInput({
  value,
  min = 0,
  max = 150,
  onChange,
  accentColor,
}: RepsCounterInputProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const accent = accentColor ?? c.constant;
  const { scale, bump } = useBumpSpring();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const valRef = useRef(value);
  const holdRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tickCountRef = useRef(0);
  const isHoldingRef = useRef(false);
  const suppressPressUntilRef = useRef(0);

  useEffect(() => {
    valRef.current = value;
  }, [value]);

  useEffect(() => {
    return () => {
      if (holdRef.current) clearTimeout(holdRef.current);
    };
  }, []);

  const applyDelta = (delta: number) => {
    const base = isHoldingRef.current ? valRef.current : value;
    const next = Math.max(min, Math.min(max, Math.round(base + delta)));
    if (next === base) return;
    valRef.current = next;
    selectionHaptic();
    playSound('ruler_tick', 0.35);
    bump(1.13);
    onChange(next);
  };

  const handleStepPress = (delta: number) => {
    if (Date.now() < suppressPressUntilRef.current) return;
    applyDelta(delta);
  };

  const stopHold = () => {
    if (holdRef.current) {
      clearTimeout(holdRef.current);
      holdRef.current = null;
    }
    tickCountRef.current = 0;
    if (isHoldingRef.current) {
      isHoldingRef.current = false;
      suppressPressUntilRef.current = Date.now() + 260;
    }
  };

  const startContinuousHold = (delta: number) => {
    isHoldingRef.current = true;
    applyDelta(delta);
    tickCountRef.current = 1;
    const scheduleNext = () => {
      const delay = tickCountRef.current > 8 ? 60 : tickCountRef.current > 3 ? 95 : 220;
      holdRef.current = setTimeout(() => {
        tickCountRef.current += 1;
        applyDelta(delta);
        scheduleNext();
      }, delay);
    };
    scheduleNext();
  };

  const commitDraft = () => {
    const parsed = parseInt(draft.replace(/[^0-9]/g, ''), 10);
    if (Number.isFinite(parsed)) {
      const clamped = Math.max(min, Math.min(max, parsed));
      valRef.current = clamped;
      onChange(clamped);
      bump(1.12);
    }
    setEditing(false);
  };

  return (
    <View style={{ alignItems: 'center', gap: 14, paddingVertical: 6 }}>
      {/* Giant Counter + Circular - / + */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 26 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Decrease"
          onPress={() => handleStepPress(-1)}
          onLongPress={() => startContinuousHold(-1)}
          delayLongPress={300}
          onPressOut={stopHold}
          style={({ pressed }) => ({
            width: 58,
            height: 58,
            borderRadius: 29,
            backgroundColor: pressed ? hexToRgba(accent, 0.25) : c.thirdBg,
            borderWidth: 1,
            borderColor: theme.dark ? hexToRgba('#FFFFFF', 0.08) : hexToRgba('#000000', 0.06),
            alignItems: 'center',
            justifyContent: 'center',
          })}
        >
          <AppText size="xxl" weight="bold">−</AppText>
        </Pressable>

        {editing ? (
          <TextInput
            autoFocus
            keyboardType="number-pad"
            value={draft}
            onChangeText={setDraft}
            onBlur={commitDraft}
            onSubmitEditing={commitDraft}
            style={{
              minWidth: 108,
              paddingVertical: 6,
              paddingHorizontal: 14,
              borderRadius: 16,
              backgroundColor: c.thirdBg,
              borderWidth: 1.5,
              borderColor: accent,
              color: c.text,
              fontSize: 48,
              fontWeight: '900',
              textAlign: 'center',
            }}
          />
        ) : (
          <Pressable
            onPress={() => {
              setDraft(String(value));
              setEditing(true);
            }}
            style={{ minWidth: 108, alignItems: 'center' }}
          >
            <Animated.View style={{ alignItems: 'center', transform: [{ scale }] }}>
              <AppText
                weight="black"
                tabular
                style={{ fontSize: 56, lineHeight: 62, letterSpacing: -1.5 }}
              >
                {value}
              </AppText>
              <AppText size="xsm" weight="bold" style={{ color: accent }}>
                reps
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
          style={({ pressed }) => ({
            width: 58,
            height: 58,
            borderRadius: 29,
            backgroundColor: pressed ? accent : hexToRgba(accent, 0.2),
            borderWidth: 1,
            borderColor: hexToRgba(accent, 0.45),
            alignItems: 'center',
            justifyContent: 'center',
          })}
        >
          <AppText size="xxl" weight="bold" style={{ color: accent }}>+</AppText>
        </Pressable>
      </View>

      {/* Quick Jump Pills */}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {[-10, -5, 5, 10].map((d) => (
          <Pressable
            key={d}
            onPress={() => {
              impactLight();
              applyDelta(d);
            }}
            style={({ pressed }) => ({
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: RADII.pill,
              backgroundColor: pressed ? hexToRgba(accent, 0.22) : c.thirdBg,
              borderWidth: 1,
              borderColor: theme.dark ? hexToRgba('#FFFFFF', 0.06) : hexToRgba('#000000', 0.05),
            })}
          >
            <AppText size="xsm" weight="bold" tabular>
              {d > 0 ? `+${d}` : String(d)}
            </AppText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
