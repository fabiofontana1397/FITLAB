import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import Animated, { Easing, interpolateColor, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';

import { MonoLabel } from '@/components/orra/orra';
import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { Orra } from '@/constants/theme';
import { hapticSelection } from '@/lib/haptics';

const SLOT = 40;
const DOT = 30;
/** How much of what follows peeks in at the right edge, so the row reads as scrollable. */
const PEEK = 30;
/** The plain line between months that are not being lived. */
const LINK = 30;
const WEEK_GAP = 4;

export type OrraMonth = {
  index: number;
  /** Short calendar name: "Dic", "Gen"… */
  label: string;
  /** Unlocked (its number shows) or still locked (a small lock). */
  open: boolean;
};

/**
 * design-new (orra): every month of the plan on one row that scrolls sideways. The month being lived is joined to the
 * next by its four weeks, which fill as the days go by; every other month is joined to the next by a short line. Two
 * months fill the width and the next peeks in from the right; the row snaps month by month with a soft deceleration.
 *
 * Tapping a month selects it: its dot turns white with a small spring and the row glides so it is in full view — the
 * months before it stay a swipe away, so going back is always possible. Tapping the selected month opens its details.
 */
export function OrraMonthPath({
  months,
  current,
  selected,
  weekFraction,
  onPress,
}: {
  months: OrraMonth[];
  current: number;
  selected: number;
  /** How far along the month being lived is, in weeks (0 … 4). */
  weekFraction: number;
  onPress: (month: number) => void;
}) {
  const [width, setWidth] = useState(0);
  const scroll = useRef<ScrollViewInstance>(null);
  const scrollX = useRef(0);
  const lastSnap = useRef(-1);
  const currentIdx = Math.max(0, months.findIndex((m) => m.index === current));
  const weeksW = Math.max(120, width - 2 * SLOT - PEEK);
  const linkW = (i: number) => (i === currentIdx ? weeksW : LINK);
  const xs = months.map((_, i) => {
    let x = 0;
    for (let j = 0; j < i; j++) x += SLOT + linkW(j);
    return x;
  });
  const contentW = (xs[xs.length - 1] ?? 0) + SLOT;
  const maxX = Math.max(0, contentW + PEEK - width);
  const snaps = xs.map((x) => Math.min(x, maxX));

  // Opens on the month being lived. When another month is picked the row glides just enough to show it whole:
  // back to it if it is off to the left, forward if it is cut on the right.
  useEffect(() => {
    if (width === 0) return;
    const i = Math.max(0, months.findIndex((m) => m.index === selected));
    const x = xs[i] ?? 0;
    const left = scrollX.current;
    if (x < left + 1) scroll.current?.scrollTo({ x: Math.min(x, maxX), animated: true });
    else if (x + SLOT > left + width - 8) scroll.current?.scrollTo({ x: Math.min(maxX, Math.max(0, x + SLOT + PEEK - width)), animated: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, width]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    scrollX.current = x;
    // A light tick each time a month lands on the left edge while swiping.
    const nearest = snaps.reduce((best, s, i) => (Math.abs(s - x) < Math.abs(snaps[best] - x) ? i : best), 0);
    if (Math.abs(snaps[nearest] - x) < 2 && nearest !== lastSnap.current) {
      if (lastSnap.current !== -1) hapticSelection();
      lastSnap.current = nearest;
    }
  };

  return (
    <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)} accessibilityRole="tablist">
      {width > 0 ? (
        <ScrollView
          ref={scroll}
          horizontal
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          snapToOffsets={snaps}
          snapToEnd={false}
          disableIntervalMomentum
          contentOffset={{ x: Math.min(xs[currentIdx] ?? 0, maxX), y: 0 }}
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentContainerStyle={{ paddingRight: PEEK }}
        >
          {months.map((m, i) => (
            <View key={m.index} style={styles.item}>
              <MonthDot month={m} order={i} active={m.index === selected} lived={m.index === current} done={m.index < current} onPress={() => onPress(m.index)} />
              {i < months.length - 1 ? (
                i === currentIdx ? (
                  <Weeks width={weeksW} fraction={weekFraction} />
                ) : (
                  <View style={[styles.link, { width: LINK }]}>
                    <View style={[styles.linkLine, { backgroundColor: i < currentIdx ? Orra.dot : '#3A3A3C' }]} />
                  </View>
                )
              ) : null}
            </View>
          ))}
        </ScrollView>
      ) : (
        <View style={{ height: DOT + 22 }} />
      )}
    </View>
  );
}

function MonthDot({ month, order, active, lived, done, onPress }: { month: OrraMonth; order: number; active: boolean; lived: boolean; done: boolean; onPress: () => void }) {
  const reduceMotion = useReducedMotion();
  const on = useSharedValue(active ? 1 : 0);
  const pop = useSharedValue(1);
  const enter = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) return;
    enter.set(withDelay(60 + Math.min(order, 6) * 60, withSpring(1, { damping: 16, stiffness: 220, mass: 0.7 })));
  }, [order, reduceMotion, enter]);

  useEffect(() => {
    on.set(reduceMotion ? (active ? 1 : 0) : withTiming(active ? 1 : 0, { duration: 260, easing: Easing.out(Easing.cubic) }));
    if (active && !reduceMotion) {
      pop.set(0.82);
      pop.set(withSpring(1, { damping: 9, stiffness: 260 }));
    }
  }, [active, reduceMotion, on, pop]);

  const ring = lived ? 'rgba(255,255,255,0.9)' : '#58585C';
  const dotStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(on.get(), [0, 1], ['rgba(255,255,255,0)', '#FFFFFF']),
    borderColor: interpolateColor(on.get(), [0, 1], [ring, '#FFFFFF']),
    opacity: Math.min(1, enter.get() * 1.4),
    transform: [{ scale: pop.get() * (0.7 + 0.3 * enter.get()) }],
  }));
  const darkNum = useAnimatedStyle(() => ({ opacity: on.get() }));
  const lightNum = useAnimatedStyle(() => ({ opacity: 1 - on.get() }));

  const showNumber = month.open || active;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`Mese ${month.index}, ${month.label}${done ? ', concluso' : lived ? ', in corso' : month.open ? '' : ', bloccato'}${active ? ': dettagli' : ''}`}
      style={({ pressed }) => [styles.col, { transform: [{ scale: pressed ? 0.92 : 1 }] }]}
    >
      <Animated.View style={[styles.dot, { borderWidth: lived ? 1.5 : 1 }, dotStyle]}>
        {showNumber ? (
          <>
            <Animated.View style={[StyleSheet.absoluteFill, styles.center, darkNum]}>
              <ThemedText style={[styles.num, { color: '#111111' }]}>{month.index}</ThemedText>
            </Animated.View>
            <Animated.View style={[StyleSheet.absoluteFill, styles.center, lightNum]}>
              <ThemedText style={[styles.num, { color: '#FFFFFF' }]}>{month.index}</ThemedText>
            </Animated.View>
          </>
        ) : (
          <Icon name="lock" size={11} color={Orra.inactiveOnDark} />
        )}
      </Animated.View>
      <ThemedText numberOfLines={1} style={[styles.label, { color: active ? '#FFFFFF' : Orra.inactiveOnDark, fontWeight: active ? '600' : '400' }]}>
        {month.label}
      </ThemedText>
    </Pressable>
  );
}

/** The four weeks of the month being lived, between its dot and the next: orange as the days go by. */
function Weeks({ width, fraction }: { width: number; fraction: number }) {
  const current = Math.min(4, Math.ceil(fraction));
  return (
    <View style={[styles.weeks, { width }]}>
      <View style={styles.weekBars}>
        {[0, 1, 2, 3].map((w) => (
          <WeekBar key={w} index={w} fill={Math.max(0, Math.min(1, fraction - w))} />
        ))}
      </View>
      <View style={styles.weekLabels}>
        {[1, 2, 3, 4].map((w) => (
          <MonoLabel key={w} style={styles.weekLabel} color={current === w ? '#FFFFFF' : Orra.inactiveOnDark}>{`Sett ${w}`}</MonoLabel>
        ))}
      </View>
    </View>
  );
}

function WeekBar({ index, fill }: { index: number; fill: number }) {
  const reduceMotion = useReducedMotion();
  const [w, setW] = useState(0);
  const p = useSharedValue(reduceMotion ? fill : 0);
  useEffect(() => {
    p.set(reduceMotion ? fill : withDelay(200 + index * 110, withTiming(fill, { duration: 650, easing: Easing.out(Easing.cubic) })));
  }, [fill, index, reduceMotion, p]);
  const style = useAnimatedStyle(() => ({ width: p.get() * w }));
  return (
    <View style={styles.weekTrack} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <Animated.View style={[styles.weekFill, style]} />
    </View>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'flex-start' },
  col: { width: SLOT, alignItems: 'center', gap: 6 },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  center: { alignItems: 'center', justifyContent: 'center' },
  num: { fontSize: 12, lineHeight: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  label: { fontSize: 11, lineHeight: 14 },
  link: { height: DOT, justifyContent: 'center', paddingHorizontal: 4 },
  linkLine: { height: 2, borderRadius: 1 },
  weeks: { paddingTop: 12.5, paddingHorizontal: 4, gap: 18 },
  weekBars: { flexDirection: 'row', gap: WEEK_GAP },
  weekTrack: { flex: 1, height: 5, borderRadius: 3, backgroundColor: '#3A3A3C', overflow: 'hidden' },
  weekFill: { height: 5, borderRadius: 3, backgroundColor: Orra.dot },
  weekLabels: { flexDirection: 'row', justifyContent: 'space-around' },
  weekLabel: { fontSize: 8 },
});
