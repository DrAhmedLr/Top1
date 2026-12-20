import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocale } from '../../i18n/LocaleProvider';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { localTodayIso } from '../../utils/funnelTelemetry';
import { selectionHaptic } from '../../utils/haptics';
import { playSound } from '../../utils/soundscape';
import { formatCalendarDateLabel } from '../../utils/tierPresentation';
import { AppModal } from '../ui/AppModal';
import { AppText } from '../ui/AppText';

export interface AppleDatePickerFieldProps {
  value: string; // YYYY-MM-DD
  onChange: (isoDate: string) => void;
  maxDate?: string; // defaults to today
  label?: string;
}

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function toIso(y: number, mZero: number, d: number): string {
  return `${y}-${String(mZero + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/**
 * Apple-style Date field:
 * - Label is strictly "Date" (never "(YYYY-MM-DD)").
 * - Inline "Today" pill right inside the input box.
 * - Clicking opens a sleek month calendar popover (future dates disabled).
 */
export function AppleDatePickerField({
  value,
  onChange,
  maxDate,
  label,
}: AppleDatePickerFieldProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const { l } = useLocale();
  const todayIso = localTodayIso();
  const capIso = maxDate ?? todayIso;
  const activeIso = value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : todayIso;
  const isToday = activeIso === todayIso;

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(() => parseInt(activeIso.slice(0, 4), 10) || new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => (parseInt(activeIso.slice(5, 7), 10) || new Date().getMonth() + 1) - 1);

  const openPicker = () => {
    selectionHaptic();
    playSound('tick', 0.25);
    setViewYear(parseInt(activeIso.slice(0, 4), 10) || new Date().getFullYear());
    setViewMonth((parseInt(activeIso.slice(5, 7), 10) || new Date().getMonth() + 1) - 1);
    setOpen(true);
  };

  const monthTitle = useMemo(() => {
    try {
      return new Date(viewYear, viewMonth, 1).toLocaleDateString(undefined, {
        month: 'long',
        year: 'numeric',
      });
    } catch {
      return `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
    }
  }, [viewYear, viewMonth]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ iso: string | null; day: number | null }> = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ iso: null, day: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ iso: toIso(viewYear, viewMonth, d), day: d });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ iso: null, day: null });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const stepMonth = (delta: number) => {
    selectionHaptic();
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const selectDate = (iso: string) => {
    if (iso > capIso) return;
    selectionHaptic();
    playSound('tick', 0.3);
    onChange(iso);
    setOpen(false);
  };

  const capYear = parseInt(capIso.slice(0, 4), 10);
  const capMonth = parseInt(capIso.slice(5, 7), 10) - 1;
  const canGoNextMonth = viewYear < capYear || (viewYear === capYear && viewMonth < capMonth);

  return (
    <View style={{ gap: 6 }}>
      <AppText size="xsm" weight="semibold" tone="sub">
        {label ?? l('Date', 'Date', 'التاريخ')}
      </AppText>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: c.thirdBg,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: theme.dark ? hexToRgba('#FFFFFF', 0.07) : hexToRgba('#000000', 0.06),
          paddingLeft: 14,
          paddingRight: 8,
          minHeight: 48,
          gap: 10,
        }}
      >
        <Pressable
          onPress={openPicker}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 10 }}
        >
          <Ionicons name="calendar-outline" size={18} color={c.constant} />
          <AppText size="md" weight="semibold">
            {formatCalendarDateLabel(activeIso, todayIso, l)}
          </AppText>
        </Pressable>

        <Pressable
          onPress={() => {
            selectionHaptic();
            playSound('tick', 0.3);
            onChange(todayIso);
          }}
          style={{
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: RADII.pill,
            backgroundColor: isToday ? c.constant : theme.dark ? '#2A2B31' : '#FFFFFF',
          }}
        >
          <AppText size="xsm" weight="bold" tone={isToday ? 'constantT' : 'reg'}>
            {l('Today', 'Aujourd’hui', 'اليوم')}
          </AppText>
        </Pressable>
      </View>

      <AppModal visible={open} onClose={() => setOpen(false)} contentStyle={{ padding: 18, gap: 12 }}>
        {/* Month Navigation */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable
            onPress={() => stepMonth(-1)}
            hitSlop={10}
            style={{
              width: 34,
              height: 34,
              borderRadius: 17,
              backgroundColor: c.thirdBg,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="chevron-back" size={18} color={c.text} />
          </Pressable>
          <AppText size="md" weight="bold">
            {monthTitle}
          </AppText>
          <Pressable
            disabled={!canGoNextMonth}
            onPress={() => stepMonth(1)}
            hitSlop={10}
            style={{
              width: 34,
              height: 34,
              borderRadius: 17,
              backgroundColor: c.thirdBg,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: canGoNextMonth ? 1 : 0.3,
            }}
          >
            <Ionicons name="chevron-forward" size={18} color={c.text} />
          </Pressable>
        </View>

        {/* Weekday Headers */}
        <View style={{ flexDirection: 'row' }}>
          {WEEKDAYS.map((wd, idx) => (
            <View key={`${wd}_${idx}`} style={{ flex: 1, alignItems: 'center', paddingVertical: 4 }}>
              <AppText size="xxsm" weight="bold" tone="sub">
                {wd}
              </AppText>
            </View>
          ))}
        </View>

        {/* Days Grid */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {calendarCells.map((cell, idx) => {
            if (!cell.iso || !cell.day) {
              return <View key={`empty_${idx}`} style={{ width: '14.285%', height: 40 }} />;
            }
            const iso = cell.iso;
            const selected = iso === activeIso;
            const isCellToday = iso === todayIso;
            const disabled = iso > capIso;
            return (
              <Pressable
                key={iso}
                disabled={disabled}
                onPress={() => selectDate(iso)}
                style={{
                  width: '14.285%',
                  height: 40,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <View
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 17,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: selected ? c.constant : 'transparent',
                    borderWidth: isCellToday && !selected ? 1.5 : 0,
                    borderColor: c.constant,
                    opacity: disabled ? 0.25 : 1,
                  }}
                >
                  <AppText
                    size="sm"
                    weight={selected || isCellToday ? 'bold' : 'medium'}
                    tone={selected ? 'constantT' : isCellToday ? 'constant' : 'reg'}
                    tabular
                  >
                    {cell.day}
                  </AppText>
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* Quick Today Jump */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 4 }}>
          <Pressable onPress={() => selectDate(todayIso)} style={{ paddingVertical: 6, paddingHorizontal: 10 }}>
            <AppText size="sm" weight="bold" tone="constant">
              {l('Jump to Today', 'Aujourd’hui', 'اليوم')}
            </AppText>
          </Pressable>
          <Pressable onPress={() => setOpen(false)} style={{ paddingVertical: 6, paddingHorizontal: 10 }}>
            <AppText size="sm" weight="semibold" tone="sub">
              {l('Close', 'Fermer', 'إغلاق')}
            </AppText>
          </Pressable>
        </View>
      </AppModal>
    </View>
  );
}
