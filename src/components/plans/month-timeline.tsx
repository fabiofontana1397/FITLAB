import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { OnBrand } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { hapticSelection } from '@/lib/haptics';

const DOT = 30;
const SLOT = 40;
const STAGGER_MS = 70;
/** The accent ramp of the app's progress fills. */
const ACCENT_RAMP = ['#FFA11E', '#FF5A00'] as const;

export type MonthTimelineProps = {
  months: number[];
  /** The month the person is living. */
  current: number;
  selected: number;
  /** How far along the plan is, in months. Unused by the dots, kept for callers. */
  elapsedMonths?: number;
  onSelect: (month: number) => void;
  /** One label per month (its calendar name), in the same order as `months`. */
  labels?: string[];
};

/**
 * The plan's months as a row of dots with their names under them. Months behind carry a check, the one being lived
 * is the solid accent dot and breathes, the ones ahead are quiet and locked — still tappable to look at them. A thin
 * ring marks the chosen month. The dots pop in one after the other when the box opens.
 */
export function MonthTimeline({ months, current, selected, onSelect, labels }: MonthTimelineProps) {
  const short = months.length > 4;
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {months.map((m, i) => {
        const label = labels?.[i] ?? `Mese ${m}`;
        return (
          <MonthDot
            key={m}
            index={i}
            month={m}
            label={short ? label.slice(0, 3) : label}
            fullLabel={label}
            state={m < current ? 'done' : m === current ? 'running' : 'locked'}
            selected={m === selected}
            onPress={() => {
              hapticSelection();
              onSelect(m);
            }}
          />
        );
      })}
    </View>
  );
}

function MonthDot({
  index,
  month,
  label,
  fullLabel,
  state,
  selected,
  onPress,
}: {
  index: number;
  month: number;
  label: string;
  fullLabel: string;
  state: 'done' | 'running' | 'locked';
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();

  // Each dot pops in after the one before it.
  const enter = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) return;
    enter.set(withDelay(80 + index * STAGGER_MS, withSpring(1, { damping: 14, stiffness: 220 })));
  }, [index, reduceMotion, enter]);
  const dotStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, enter.value * 1.4), transform: [{ scale: 0.6 + 0.4 * enter.value }] }));

  // The selection ring springs in and out.
  const ring = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    ring.set(reduceMotion ? (selected ? 1 : 0) : withSpring(selected ? 1 : 0, { damping: 15, stiffness: 260 }));
  }, [selected, reduceMotion, ring]);
  const ringStyle = useAnimatedStyle(() => ({ opacity: ring.value, transform: [{ scale: 0.8 + 0.2 * ring.value }] }));

  // The month being lived breathes: a halo that swells and fades, slowly.
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (state !== 'running' || reduceMotion) return;
    pulse.set(withDelay(900, withRepeat(withSequence(withTiming(1, { duration: 1700, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 0 }), withTiming(0, { duration: 900 })), -1)));
  }, [state, reduceMotion, pulse]);
  const pulseStyle = useAnimatedStyle(() => ({ opacity: 0.35 * (1 - pulse.value), transform: [{ scale: 1 + pulse.value * 0.6 }] }));

  const stateLabel = state === 'done' ? 'concluso' : state === 'running' ? 'in corso' : 'bloccato';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={`${fullLabel}, ${stateLabel}`}
      style={({ pressed }) => [styles.cell, { opacity: pressed ? 0.6 : 1 }]}
    >
      <View style={styles.dotSlot}>
        <Animated.View pointerEvents="none" style={[styles.ring, { borderColor: state === 'running' ? theme.accent : theme.text }, ringStyle]} />
        {state === 'running' ? <Animated.View pointerEvents="none" style={[styles.dot, styles.halo, { backgroundColor: theme.accent }, pulseStyle]} /> : null}
        <Animated.View style={[styles.dot, { backgroundColor: state === 'done' ? theme.text : state === 'locked' ? theme.backgroundElement : undefined }, dotStyle]}>
          {state === 'running' ? <LinearGradient colors={ACCENT_RAMP} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} /> : null}
          {state === 'done' ? (
            <Icon name="check" size={15} color={theme.background} />
          ) : state === 'running' ? (
            <ThemedText style={[styles.number, { color: OnBrand.text }]}>{month}</ThemedText>
          ) : (
            <Icon name="lock" size={13} color={theme.textTertiary} />
          )}
        </Animated.View>
      </View>
      <ThemedText
        numberOfLines={1}
        style={[styles.label, { color: selected ? (state === 'running' ? theme.accent : theme.text) : theme.textTertiary, fontWeight: selected ? '700' : '500' }]}
      >
        {label}
      </ThemedText>
    </Pressable>
  );
}

const WEEK_DAYS = [7, 7, 7, 9];
const WEEK_STARTS = [0, 7, 14, 21];
const SHIMMER = 30;

/**
 * The chosen month split into its four weeks (the last runs nine days, so the four make 30): weeks behind are full,
 * the week being lived fills up to today with a slow light sweeping across it, the ones ahead are empty.
 * `daysElapsed` is how many days of the month have passed (0 … 30).
 */
export function MonthWeeksProgress({ daysElapsed }: { daysElapsed: number }) {
  const fills = WEEK_DAYS.map((len, i) => Math.min(1, Math.max(0, (daysElapsed - WEEK_STARTS[i]) / len)));
  const currentWeek = fills.findIndex((f) => f < 1);
  const running = daysElapsed > 0 && daysElapsed < 30 ? currentWeek : -1;
  return (
    <View style={styles.weeks}>
      {fills.map((f, i) => (
        <WeekSegment key={i} index={i} fill={i === running ? Math.max(f, 0.06) : f} running={i === running} />
      ))}
    </View>
  );
}

function WeekSegment({ index, fill, running, bare, delay = 0 }: { index: number; fill: number; running: boolean; bare?: boolean; delay?: number }) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);

  const progress = useSharedValue(reduceMotion ? fill : 0);
  useEffect(() => {
    progress.set(reduceMotion ? fill : withDelay(delay + 150 + index * 110, withTiming(fill, { duration: 650, easing: Easing.out(Easing.cubic) })));
  }, [fill, index, delay, reduceMotion, progress]);
  const fillStyle = useAnimatedStyle(() => ({ width: progress.value * width }));

  const sweep = useSharedValue(0);
  useEffect(() => {
    if (!running || reduceMotion) return;
    sweep.set(withDelay(delay + 150 + index * 110 + 650, withRepeat(withSequence(withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.quad) }), withTiming(1, { duration: 1400 }), withTiming(0, { duration: 0 })), -1)));
  }, [running, reduceMotion, index, delay, sweep]);
  const sweepStyle = useAnimatedStyle(() => ({
    opacity: sweep.value > 0 && sweep.value < 1 ? 1 : 0,
    transform: [{ translateX: -SHIMMER + sweep.value * (progress.value * width + SHIMMER) }],
  }));

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  return (
    <View style={styles.week} accessible accessibilityLabel={`Settimana ${index + 1}, ${fill >= 1 ? 'conclusa' : running ? 'in corso' : 'da iniziare'}`}>
      <View style={[styles.weekTrack, bare && styles.weekTrackBare, { backgroundColor: theme.backgroundElement }]} onLayout={onLayout}>
        <Animated.View style={[styles.weekFill, { backgroundColor: running ? undefined : ACCENT_RAMP[1] }, fillStyle]}>
          {running ? <LinearGradient colors={ACCENT_RAMP} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} /> : null}
          {running ? (
            <Animated.View pointerEvents="none" style={[styles.sweep, sweepStyle]}>
              <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
            </Animated.View>
          ) : null}
        </Animated.View>
      </View>
      {bare ? null : (
        <ThemedText style={[styles.weekLabel, { color: running ? theme.text : theme.textTertiary, fontWeight: running ? '600' : '500' }]} numberOfLines={1}>
          {`Sett. ${index + 1}`}
        </ThemedText>
      )}
    </View>
  );
}

/* ------------------------------------------------------------------------------------------------------------------ */
/* MonthPath: two months in view, joined by the four weeks of the first; the rest scroll in from the right.          */
/* ------------------------------------------------------------------------------------------------------------------ */

const PATH_SLOT = 50;
const PATH_DOT = 34;
/** How much of the next connector peeks in at the right edge, so it reads as scrollable. */
const PEEK = 26;
/** The plain line joining months that are not being lived. */
const SHORT_LINK = 22;

export type MonthPathProps = {
  months: number[];
  current: number;
  selected: number;
  onSelect: (month: number) => void;
  /** One label per month (its calendar name), in the same order as `months`. */
  labels: string[];
  /** How far along month `m` is (0 … 1): 1 for months behind, 0 for months ahead. */
  fractionOf: (month: number) => number;
};

/**
 * The plan's months as a path: exactly two months fill the width (the one being lived and the next), joined by the four
 * weeks of the first as thin bars that fill as the days go by. Further months wait off to the right and scroll in,
 * snapping one month at a time. Months ahead are locked but still tappable to look at them; tapping a month brings it
 * to the left, right above its details.
 */
export function MonthPath({ months, current, selected, onSelect, labels, fractionOf }: MonthPathProps) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const scroll = useRef<ScrollView>(null);
  const scrollX = useRef(0);
  const currentIdx = Math.max(0, months.indexOf(current));
  const weeksLink = Math.max(60, width - 2 * PATH_SLOT - PEEK);
  // Only the month being lived shows its weeks; every other month is joined to the next by a short plain line.
  const linkWidth = (i: number) => (i === currentIdx ? weeksLink : SHORT_LINK);
  const xs = months.map((_, i) => {
    let x = 0;
    for (let j = 0; j < i; j++) x += PATH_SLOT + linkWidth(j);
    return x;
  });
  const indexOf = (m: number) => Math.max(0, months.indexOf(m));

  // Open on the month being lived; when another month is chosen, scroll only as far as needed to show it whole.
  useEffect(() => {
    if (width === 0) return;
    const x = xs[indexOf(selected)] ?? 0;
    const left = scrollX.current;
    if (x < left) scroll.current?.scrollTo({ x, animated: true });
    else if (x + PATH_SLOT > left + width) scroll.current?.scrollTo({ x: x + PATH_SLOT + 12 - width, animated: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, width]);

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={styles.pathFrame} accessibilityRole="tablist">
      {width > 0 ? (
        <ScrollView
          ref={scroll}
          horizontal
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          snapToOffsets={xs}
          contentOffset={{ x: xs[currentIdx] ?? 0, y: 0 }}
          onScroll={(e) => {
            scrollX.current = e.nativeEvent.contentOffset.x;
          }}
          scrollEventThrottle={32}
          contentContainerStyle={{ paddingRight: PEEK }}
        >
          {months.map((m, i) => {
            const state = m < current ? 'done' : m === current ? 'running' : 'locked';
            return (
              <View key={m} style={styles.pathItem}>
                <PathDot
                  index={i}
                  month={m}
                  label={labels[i]?.slice(0, 3) ?? `M${m}`}
                  fullLabel={labels[i] ?? `Mese ${m}`}
                  state={state}
                  selected={m === selected}
                  onPress={() => {
                    hapticSelection();
                    onSelect(m);
                  }}
                />
                {i < months.length - 1 ? (
                  i === currentIdx ? (
                    <PathLink width={weeksLink} fraction={fractionOf(m)} delay={i * 90} />
                  ) : (
                    <View style={styles.shortLink}>
                      <View style={[styles.shortLine, { backgroundColor: i < currentIdx ? ACCENT_RAMP[1] : theme.backgroundElement }]} />
                    </View>
                  )
                ) : null}
              </View>
            );
          })}
        </ScrollView>
      ) : (
        <View style={{ height: PATH_SLOT + 22 }} />
      )}
    </View>
  );
}

/** The four weeks of a month, as the bridge to the next one. */
function PathLink({ width, fraction, delay }: { width: number; fraction: number; delay: number }) {
  const daysElapsed = fraction * 30;
  const fills = WEEK_DAYS.map((len, i) => Math.min(1, Math.max(0, (daysElapsed - WEEK_STARTS[i]) / len)));
  const currentWeek = fills.findIndex((f) => f < 1);
  const running = daysElapsed > 0 && daysElapsed < 30 ? currentWeek : -1;
  return (
    <View style={[styles.link, { width }]}>
      {fills.map((f, i) => (
        <WeekSegment key={i} index={i} bare delay={delay} fill={i === running ? Math.max(f, 0.08) : f} running={i === running} />
      ))}
    </View>
  );
}

function PathDot({
  index,
  month,
  label,
  fullLabel,
  state,
  selected,
  onPress,
}: {
  index: number;
  month: number;
  label: string;
  fullLabel: string;
  state: 'done' | 'running' | 'locked';
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const running = state === 'running';

  // Entrance: each dot settles in with a soft overshoot, one after the other.
  const enter = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) return;
    enter.set(withDelay(60 + index * STAGGER_MS, withSpring(1, { damping: 11, stiffness: 180, mass: 0.8 })));
  }, [index, reduceMotion, enter]);
  const dotStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, enter.value * 1.5), transform: [{ scale: 0.4 + 0.6 * enter.value }] }));

  // The month being lived: a soft glow breathes behind it.
  const breath = useSharedValue(0);
  useEffect(() => {
    if (!running || reduceMotion) return;
    breath.set(withDelay(1200, withRepeat(withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.sin) }), -1, true)));
  }, [running, reduceMotion, breath]);
  const glowStyle = useAnimatedStyle(() => ({ opacity: 0.16 + 0.2 * breath.value, transform: [{ scale: 1.05 + 0.17 * breath.value }] }));
  const coreStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.035 * breath.value }] }));

  // Any other chosen month gets a hairline ring that springs in.
  const ring = useSharedValue(selected && !running ? 1 : 0);
  useEffect(() => {
    const to = selected && !running ? 1 : 0;
    ring.set(reduceMotion ? to : withSpring(to, { damping: 15, stiffness: 260 }));
  }, [selected, running, reduceMotion, ring]);
  const ringStyle = useAnimatedStyle(() => ({ opacity: ring.value, transform: [{ scale: 0.85 + 0.15 * ring.value }] }));

  const stateLabel = state === 'done' ? 'concluso' : running ? 'in corso' : 'bloccato';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={`${fullLabel}, ${stateLabel}`}
      style={({ pressed }) => [styles.pathCell, { transform: [{ scale: pressed ? 0.94 : 1 }] }]}
    >
      <View style={styles.pathSlot}>
        <Animated.View pointerEvents="none" style={[styles.pathRing, { borderColor: theme.text }, ringStyle]} />
        {running ? (
          <>
            <Animated.View pointerEvents="none" style={[styles.pathGlow, { backgroundColor: ACCENT_RAMP[1] }, glowStyle]} />
          </>
        ) : null}
        <Animated.View style={dotStyle}>
          <Animated.View
            style={[styles.pathDot, { backgroundColor: state === 'done' ? theme.text : state === 'locked' ? theme.backgroundElement : undefined }, running && coreStyle]}
          >
            {running ? (
              <>
                <LinearGradient colors={ACCENT_RAMP} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
                {/* A faint sheen on the upper half: the dot reads as a lit pearl, not a flat disc. */}
                <LinearGradient colors={['rgba(255,255,255,0.32)', 'rgba(255,255,255,0)']} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 0.6 }} style={StyleSheet.absoluteFill} />
              </>
            ) : null}
            {state === 'done' ? (
              <Icon name="check" size={15} color={theme.background} />
            ) : running ? (
              <ThemedText style={[styles.number, { color: OnBrand.text }]}>{month}</ThemedText>
            ) : (
              <Icon name="lock" size={13} color={theme.textTertiary} />
            )}
          </Animated.View>
        </Animated.View>
      </View>
      <ThemedText
        numberOfLines={1}
        style={[styles.pathLabel, { color: selected ? (running ? ACCENT_RAMP[1] : theme.text) : theme.textTertiary, fontWeight: selected ? '600' : '500' }]}
      >
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  cell: { flex: 1, minWidth: 0, alignItems: 'center', gap: 4 },
  dotSlot: { width: SLOT, height: SLOT, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: SLOT, height: SLOT, borderRadius: SLOT / 2, borderWidth: 1.5 },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  halo: { position: 'absolute' },
  number: { fontSize: 13, lineHeight: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  label: { fontSize: 12, lineHeight: 15, letterSpacing: 0.1 },
  weeks: { flexDirection: 'row', gap: 5 },
  week: { flex: 1, minWidth: 0, gap: 6 },
  weekTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  weekFill: { height: '100%', borderRadius: 3, overflow: 'hidden' },
  sweep: { position: 'absolute', top: 0, bottom: 0, left: 0, width: SHIMMER },
  weekLabel: { fontSize: 11, lineHeight: 14, letterSpacing: 0.1 },
  weekTrackBare: { height: 4, borderRadius: 2 },
  pathFrame: {},
  pathItem: { flexDirection: 'row', alignItems: 'flex-start' },
  pathCell: { width: PATH_SLOT, alignItems: 'center', gap: 6 },
  pathSlot: { width: PATH_SLOT, height: PATH_SLOT, alignItems: 'center', justifyContent: 'center' },
  pathRing: { position: 'absolute', width: PATH_SLOT - 4, height: PATH_SLOT - 4, borderRadius: (PATH_SLOT - 4) / 2, borderWidth: 1.5 },
  pathGlow: { position: 'absolute', width: PATH_DOT + 6, height: PATH_DOT + 6, borderRadius: (PATH_DOT + 6) / 2 },
  pathDot: { width: PATH_DOT, height: PATH_DOT, borderRadius: PATH_DOT / 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  pathLabel: { fontSize: 12, lineHeight: 15, letterSpacing: 0.2 },
  shortLink: { width: SHORT_LINK, height: PATH_SLOT, justifyContent: 'center', paddingHorizontal: 3 },
  shortLine: { height: 2, borderRadius: 1 },
  link: { flexDirection: 'row', gap: 4, height: PATH_SLOT, alignItems: 'center', paddingHorizontal: 6 },
});
