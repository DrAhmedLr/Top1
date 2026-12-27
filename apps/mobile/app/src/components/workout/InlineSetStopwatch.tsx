import React, { useEffect, useState } from 'react';
import { Animated, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useBumpSpring } from '../../theme/animations';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba } from '../../theme/tokens';
import { impactLight, impactMedium } from '../../utils/haptics';
import { playSetCompleteTone, playSound } from '../../utils/soundscape';

export function CheckmarkButton({
  checked,
  setIndex,
  onPress,
  onLongPress,
}: {
  checked: boolean;
  setIndex: number;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const { scale, bump } = useBumpSpring();

  return (
    <Pressable
      onPress={() => {
        bump(1.22);
        if (!checked) {
          impactMedium();
          playSetCompleteTone(setIndex);
        } else {
          playSound('tick', 0.3);
        }
        onPress();
      }}
      onLongPress={onLongPress}
    >
      <Animated.View
        style={{
          width: 40,
          height: 40,
          borderRadius: 12,
          backgroundColor: checked ? c.check : c.thirdBg,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1,
          borderColor: checked
            ? c.check
            : theme.dark
              ? hexToRgba('#FFFFFF', 0.08)
              : hexToRgba('#000000', 0.06),
          transform: [{ scale }],
        }}
      >
        <Ionicons name="checkmark" size={20} color={checked ? '#000000' : c.subText} />
      </Animated.View>
    </Pressable>
  );
}

/**
 * Inline 1-tap stopwatch pill for timed sets inside ActiveWorkoutSheet.
 */
export function InlineSetStopwatch({
  seconds,
  onUpdateSeconds,
}: {
  seconds: number;
  onUpdateSeconds: (sec: number) => void;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const start = Date.now() - seconds * 1000;
    const id = setInterval(() => {
      onUpdateSeconds(Math.max(1, Math.floor((Date.now() - start) / 1000)));
    }, 250);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  return (
    <Pressable
      onPress={() => {
        impactLight();
        playSound(running ? 'timed_exercise_complete' : 'tick', 0.38);
        setRunning((r) => !r);
      }}
      style={{
        width: 34,
        height: 40,
        borderRadius: 10,
        backgroundColor: running ? hexToRgba(c.danger, 0.2) : hexToRgba(c.constant, 0.16),
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons
        name={running ? 'stop' : 'play'}
        size={15}
        color={running ? c.danger : c.constant}
      />
    </Pressable>
  );
}
