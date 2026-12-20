import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocale } from '../../i18n/LocaleProvider';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { impactLight, impactMedium, selectionHaptic } from '../../utils/haptics';
import { playSound } from '../../utils/soundscape';
import { formatMmSs, parseMmSsToMinutes } from '../../utils/tierPresentation';
import { AppText } from '../ui/AppText';
import { SegmentedControl } from '../ui/SegmentedControl';

export interface TimedPerformanceInputProps {
  metricId: 'dead_hang' | 'sprint_400m' | 'run_5k';
  value: number; // run_5k: decimal minutes; dead_hang/sprint_400m: seconds
  onChange: (nextVal: number) => void;
  accentColor?: string;
}

/**
 * Tactile MM:SS time input + built-in live circular Stopwatch (for Dead Hang & 400m Sprint).
 * Zero decimal minutes typing — updates live every second so the Top % ring climbs in real time!
 */
export function TimedPerformanceInput({
  metricId,
  value,
  onChange,
  accentColor,
}: TimedPerformanceInputProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const { l } = useLocale();
  const accent = accentColor ?? c.constant;

  const isMinutesMetric = metricId === 'run_5k';
  const allowStopwatch = metricId === 'dead_hang' || metricId === 'sprint_400m';
  const minSec = metricId === 'run_5k' ? 12 * 60 : metricId === 'sprint_400m' ? 40 : 5;
  const maxSec = metricId === 'run_5k' ? 90 * 60 : metricId === 'sprint_400m' ? 300 : 600;

  const currentTotalSec = Math.max(
    minSec,
    Math.min(maxSec, Math.round(isMinutesMetric ? value * 60 : value))
  );

  const [mode, setMode] = useState<'log' | 'stopwatch'>('log');
  const [running, setRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const startTimeRef = useRef<number>(0);
  const baseElapsedRef = useRef<number>(0);
  const lastWholeSecRef = useRef<number>(-1);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const totalMs = baseElapsedRef.current + (Date.now() - startTimeRef.current);
      setElapsedMs(totalMs);
      const sec = Math.floor(totalMs / 1000);
      if (sec !== lastWholeSecRef.current && sec >= 1) {
        lastWholeSecRef.current = sec;
        onChange(Math.max(minSec, Math.min(maxSec, sec)));
      }
    }, 100);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, minSec, maxSec]);

  const emitTotalSec = (nextSec: number) => {
    const clamped = Math.max(minSec, Math.min(maxSec, Math.round(nextSec)));
    selectionHaptic();
    playSound('ruler_tick', 0.32);
    if (isMinutesMetric) {
      const m = Math.floor(clamped / 60);
      const s = clamped % 60;
      onChange(parseMmSsToMinutes(m, s));
    } else {
      onChange(clamped);
    }
  };

  const toggleStopwatch = () => {
    impactMedium();
    if (running) {
      baseElapsedRef.current += Date.now() - startTimeRef.current;
      setRunning(false);
      playSound('set_complete_1', 0.6);
      const finalSec = Math.max(minSec, Math.min(maxSec, Math.round(baseElapsedRef.current / 1000)));
      onChange(finalSec);
    } else {
      startTimeRef.current = Date.now();
      playSound('tick', 0.4);
      setRunning(true);
    }
  };

  const resetStopwatch = () => {
    impactLight();
    setRunning(false);
    baseElapsedRef.current = 0;
    lastWholeSecRef.current = -1;
    setElapsedMs(0);
  };

  const tenths = Math.floor((elapsedMs % 1000) / 100);
  const swDisplay = `${formatMmSs(Math.floor(elapsedMs / 1000))}.${tenths}`;
  const mins = Math.floor(currentTotalSec / 60);
  const secs = currentTotalSec % 60;
  const nudgeChips = isMinutesMetric ? [-60, -15, 15, 60] : [-15, -5, 5, 15];

  return (
    <View style={{ gap: 14 }}>
      {allowStopwatch ? (
        <SegmentedControl
          value={mode}
          onChange={(next) => {
            if (running) setRunning(false);
            setMode(next);
          }}
          options={[
            { label: l('Set Time', 'Temps', 'الوقت'), value: 'log' },
            { label: l('Stopwatch', 'Chrono', 'المؤقت'), value: 'stopwatch' },
          ]}
        />
      ) : null}

      {mode === 'stopwatch' && allowStopwatch ? (
        <View style={{ alignItems: 'center', gap: 14, paddingVertical: 6 }}>
          <Pressable
            onPress={toggleStopwatch}
            style={({ pressed }) => ({
              width: 146,
              height: 146,
              borderRadius: 73,
              backgroundColor: running
                ? hexToRgba(c.danger, 0.16)
                : hexToRgba(c.check, 0.16),
              borderWidth: 2.5,
              borderColor: running ? c.danger : c.check,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4,
              transform: [{ scale: pressed ? 0.96 : 1 }],
            })}
          >
            <AppText
              weight="black"
              tabular
              style={{
                fontSize: 30,
                lineHeight: 34,
                color: c.text,
                letterSpacing: -0.6,
              }}
            >
              {swDisplay}
            </AppText>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Ionicons
                name={running ? 'stop' : 'play'}
                size={14}
                color={running ? c.danger : c.check}
              />
              <AppText
                size="xsm"
                weight="bold"
                style={{ color: running ? c.danger : c.check }}
              >
                {running ? l('Stop', 'Stop', 'إيقاف') : l('Start', 'Démarrer', 'ابدأ')}
              </AppText>
            </View>
          </Pressable>

          {elapsedMs > 0 && !running ? (
            <Pressable
              onPress={resetStopwatch}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 6,
                borderRadius: RADII.pill,
                backgroundColor: c.thirdBg,
              }}
            >
              <AppText size="xsm" weight="bold" tone="sub">
                {l('Reset', 'Réinitialiser', 'إعادة')}
              </AppText>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <View style={{ alignItems: 'center', gap: 14, paddingVertical: 4 }}>
          {/* Clean MM : SS Dual Stepper */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ alignItems: 'center', gap: 6 }}>
              <Pressable
                onPress={() => emitTotalSec(currentTotalSec + 60)}
                style={{
                  width: 44,
                  height: 30,
                  borderRadius: 10,
                  backgroundColor: c.thirdBg,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="chevron-up" size={18} color={c.text} />
              </Pressable>
              <AppText
                weight="black"
                tabular
                style={{ fontSize: 42, lineHeight: 46, letterSpacing: -1, minWidth: 62, textAlign: 'center' }}
              >
                {String(mins).padStart(2, '0')}
              </AppText>
              <AppText size="xxsm" weight="bold" tone="sub">
                min
              </AppText>
              <Pressable
                onPress={() => emitTotalSec(currentTotalSec - 60)}
                style={{
                  width: 44,
                  height: 30,
                  borderRadius: 10,
                  backgroundColor: c.thirdBg,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="chevron-down" size={18} color={c.text} />
              </Pressable>
            </View>

            <AppText
              weight="black"
              style={{ fontSize: 38, color: accent, marginBottom: 16 }}
            >
              :
            </AppText>

            <View style={{ alignItems: 'center', gap: 6 }}>
              <Pressable
                onPress={() => emitTotalSec(currentTotalSec + (isMinutesMetric ? 5 : 1))}
                style={{
                  width: 44,
                  height: 30,
                  borderRadius: 10,
                  backgroundColor: c.thirdBg,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="chevron-up" size={18} color={c.text} />
              </Pressable>
              <AppText
                weight="black"
                tabular
                style={{ fontSize: 42, lineHeight: 46, letterSpacing: -1, minWidth: 62, textAlign: 'center' }}
              >
                {String(secs).padStart(2, '0')}
              </AppText>
              <AppText size="xxsm" weight="bold" tone="sub">
                sec
              </AppText>
              <Pressable
                onPress={() => emitTotalSec(currentTotalSec - (isMinutesMetric ? 5 : 1))}
                style={{
                  width: 44,
                  height: 30,
                  borderRadius: 10,
                  backgroundColor: c.thirdBg,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="chevron-down" size={18} color={c.text} />
              </Pressable>
            </View>
          </View>

          {/* Quick Time Nudge Chips */}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {nudgeChips.map((d) => (
              <Pressable
                key={d}
                onPress={() => emitTotalSec(currentTotalSec + d)}
                style={{
                  paddingHorizontal: 13,
                  paddingVertical: 7,
                  borderRadius: RADII.pill,
                  backgroundColor: c.thirdBg,
                  borderWidth: 1,
                  borderColor: theme.dark ? hexToRgba('#FFFFFF', 0.06) : hexToRgba('#000000', 0.05),
                }}
              >
                <AppText size="xsm" weight="bold" tabular>
                  {d === 60 ? '+1m' : d === -60 ? '-1m' : d > 0 ? `+${d}s` : `${d}s`}
                </AppText>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}
