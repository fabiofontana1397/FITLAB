import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';

import { MonoLabel } from '@/components/orra/orra';
import { ThemedText } from '@/components/themed-text';
import type { WeightPoint } from '@/components/ui/goal-trend-chart';
import { useTheme } from '@/hooks/use-theme';
import { hapticSelection } from '@/lib/haptics';
import { appLocale } from '@/lib/i18n/locale';
import { monthShortLabel } from '@/lib/mock/dates';

const BAR_W = 34;
const GAP = 10;
const STEP = BAR_W + GAP;
const TRACK_H = 140;

type Unit = 'day' | 'week' | 'month';
type Slot = { date: string; value: number | null };

const kg = (v: number) => v.toFixed(1).replace('.', ',');

/** Under each bar: the day of the month (weigh-ins, weeks by their Monday), or the month's short name in the year view. */
function barLabel(date: string, unit: Unit): string {
  if (unit === 'month') return monthShortLabel(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1);
  return String(Number(date.slice(8, 10)));
}

/** The centred caption under the bars: the month (and year) in view, or the year in the year view. */
function periodLabel(date: string, unit: Unit): string {
  if (unit === 'month') return date.slice(0, 4);
  const s = new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, 1).toLocaleDateString(appLocale(), { month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** The year view shows every month, tracked or not: January of the first year with a weigh-in to December of this year. */
function yearSlots(real: Slot[]): Slot[] {
  const byMonth = new Map(real.map((p) => [p.date.slice(0, 7), p.value]));
  const thisYear = new Date().getFullYear();
  const firstYear = real.length > 0 ? Math.min(Number(real[0].date.slice(0, 4)), thisYear) : thisYear;
  const out: Slot[] = [];
  for (let y = firstYear; y <= thisYear; y++) {
    for (let m = 1; m <= 12; m++) {
      const key = `${y}-${String(m).padStart(2, '0')}`;
      out.push({ date: `${key}-01`, value: byMonth.get(key) ?? null });
    }
  }
  return out;
}

/**
 * The weight as capsule bars, one per weigh-in (Mese), per week (3M, 6M) or per month (Anno, all twelve months shown).
 * The row starts at the latest and scrolls back. Tapping a bar shows its weight inside the top of the bar; tapping it
 * again hides it. Under the bars, each one's day (or month), and a centred caption naming the month in view, which
 * follows the scroll.
 */
export function WeightBars({ points, unit }: { points: WeightPoint[]; unit: Unit }) {
  const theme = useTheme();
  const scroll = useRef<ScrollViewInstance>(null);
  const real: Slot[] = points.filter((p) => p.value != null).map((p) => ({ date: p.date, value: p.value }));
  const slots = unit === 'month' ? yearSlots(real) : real;
  const lastTracked = slots.reduce((acc, s, i) => (s.value != null ? i : acc), slots.length - 1);
  const [selected, setSelected] = useState<number | null>(null);
  const [frameW, setFrameW] = useState(0);
  const [scrollX, setScrollX] = useState(0);

  // A new zoom (or a new weigh-in) starts again from the latest bar, with nothing selected.
  const key = `${unit}-${real.length}-${real[real.length - 1]?.date ?? ''}`;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset the selection with the series
    setSelected(null);
  }, [key]);

  // Open on the latest weigh-in; in the year view the latest tracked month sits at the right edge (later, empty
  // months are a scroll away). The caption starts from that position.
  useEffect(() => {
    if (frameW === 0) return;
    const w = slots.length * STEP - GAP;
    const end = Math.max(0, w - frameW);
    const x = unit === 'month' ? Math.max(0, Math.min((lastTracked + 1) * STEP - GAP - frameW, end)) : end;
    if (unit === 'month') scroll.current?.scrollTo({ x, animated: false });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the caption follows the opening position
    setScrollX(x);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, frameW]);

  if (real.length === 0) {
    return (
      <ThemedText style={styles.empty} themeColor="textTertiary">
        Nessun peso registrato: tocca + per aggiungerlo.
      </ThemedText>
    );
  }

  const values = real.map((p) => p.value as number);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const contentW = slots.length * BAR_W + (slots.length - 1) * GAP;
  const scrolls = frameW > 0 && contentW > frameW;
  const idle = theme.background === '#000000' ? '#48484A' : '#C7C7CC';
  const onInk = theme.background === '#000000' ? '#000000' : '#FFFFFF';

  // The bar under the middle of the frame names the period in view.
  const leftPad = scrolls ? 0 : Math.max(0, frameW - contentW);
  const centre = Math.max(0, Math.min(slots.length - 1, Math.floor((scrollX + frameW / 2 - leftPad + GAP / 2) / STEP)));
  const period = frameW > 0 ? periodLabel(slots[centre].date, unit) : periodLabel(slots[slots.length - 1].date, unit);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => setScrollX(e.nativeEvent.contentOffset.x);

  return (
    <View style={styles.wrap}>
      <View onLayout={(e) => setFrameW(e.nativeEvent.layout.width)}>
        <ScrollView
          key={key}
          ref={scroll}
          horizontal
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={32}
          onContentSizeChange={() => {
            if (unit !== 'month') scroll.current?.scrollToEnd({ animated: false });
          }}
          contentContainerStyle={[styles.row, !scrolls && { flexGrow: 1, justifyContent: 'flex-end' }]}
        >
          {slots.map((p, i) => (
            <Bar
              key={p.date}
              index={slots.length - 1 - i}
              value={p.value}
              label={barLabel(p.date, unit)}
              height={p.value == null ? 0 : max > min ? 0.28 + ((p.value - min) / (max - min)) * 0.72 : 0.6}
              selected={i === selected}
              idle={idle}
              onInk={onInk}
              onPress={() => {
                if (p.value == null) return;
                hapticSelection();
                setSelected(i === selected ? null : i);
              }}
            />
          ))}
        </ScrollView>
      </View>
      <MonoLabel style={styles.period} color={theme.textSecondary}>
        {period}
      </MonoLabel>
    </View>
  );
}

function Bar({
  index,
  value,
  label,
  height,
  selected,
  idle,
  onInk,
  onPress,
}: {
  index: number;
  value: number | null;
  label: string;
  height: number;
  selected: boolean;
  idle: string;
  onInk: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const grow = useSharedValue(reduceMotion ? 1 : 0);
  const on = useSharedValue(selected ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) return;
    // The latest bars grow first, one after the other.
    grow.set(withDelay(Math.min(index, 8) * 45, withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) })));
  }, [index, reduceMotion, grow]);
  useEffect(() => {
    on.set(reduceMotion ? (selected ? 1 : 0) : withSpring(selected ? 1 : 0, { damping: 14, stiffness: 220 }));
  }, [selected, reduceMotion, on]);

  const fillStyle = useAnimatedStyle(() => ({ height: TRACK_H * height * grow.get() }));
  const liftStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + on.get() * 0.06 }] }));
  const tracked = value != null;

  return (
    <Pressable
      onPress={onPress}
      disabled={!tracked}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled: !tracked }}
      accessibilityLabel={tracked ? `${label}: ${kg(value)} kg` : `${label}: nessuna pesata`}
      style={styles.col}>
      <Animated.View style={[styles.track, { backgroundColor: theme.backgroundElement }, liftStyle]}>
        {tracked ? (
          <Animated.View style={[styles.fill, { backgroundColor: selected ? theme.text : idle }, fillStyle]}>
            {selected ? (
              <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(140)} style={styles.valueWrap}>
                <ThemedText style={[styles.value, { color: onInk }]} numberOfLines={1}>
                  {kg(value)}
                </ThemedText>
              </Animated.View>
            ) : null}
          </Animated.View>
        ) : null}
      </Animated.View>
      <MonoLabel style={{ fontSize: 9 }} color={selected ? theme.text : tracked ? theme.textSecondary : theme.textTertiary} numberOfLines={1}>
        {label}
      </MonoLabel>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  empty: { textAlign: 'center', paddingVertical: 40, fontSize: 13 },
  row: { gap: GAP, alignItems: 'flex-end' },
  col: { width: BAR_W, alignItems: 'center', gap: 6 },
  track: { width: BAR_W, height: TRACK_H, borderRadius: 999, justifyContent: 'flex-end', overflow: 'hidden' },
  fill: { width: '100%', borderRadius: 999, alignItems: 'center', overflow: 'hidden' },
  valueWrap: { paddingTop: 10 },
  value: { fontSize: 10, lineHeight: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  period: { fontSize: 10, textAlign: 'center' },
});
