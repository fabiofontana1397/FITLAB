import { useCallback, useEffect, useRef } from 'react';
import { StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { useDismissBlocker } from '@/components/ui/swipe-dismiss';
import { hapticSelection } from '@/lib/haptics';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';

export const WHEEL_ITEM_HEIGHT = 54;
export const WHEEL_VISIBLE_ITEMS = 5;
export const WHEEL_HEIGHT = WHEEL_ITEM_HEIGHT * WHEEL_VISIBLE_ITEMS;

/** "compact": a small wheel (shorter rows, three visible, smaller digits) for a secondary field such as the time
 * under a calendar, where the regular wheel would outweigh the main content. */
export type WheelSize = 'regular' | 'compact';
const METRICS: Record<WheelSize, { item: number; visible: number; fontSize: number; lineHeight: number }> = {
  regular: { item: WHEEL_ITEM_HEIGHT, visible: WHEEL_VISIBLE_ITEMS, fontSize: 34, lineHeight: 40 },
  compact: { item: 38, visible: 3, fontSize: 22, lineHeight: 28 },
};

/** Quiet time after the last scroll event before the wheel accepts the row
 * under the band as the answer. React Native Web never fires
 * onMomentumScrollEnd or onScrollEndDrag (its ScrollView only emits
 * onScroll — see react-native-web/dist/exports/ScrollView/ScrollViewBase.js),
 * so without this the picker would simply never commit in Safari or the
 * installed PWA. On iOS and Android the native end-of-scroll callbacks still
 * commit immediately; this only catches what they miss. */
const SCROLL_IDLE_MS = 140;

export type WheelColumnProps = {
  labels: string[];
  /** Index currently under the selection band. */
  index: number;
  /** Fired when a scroll settles on a new index — never on mount. */
  onIndexChange: (index: number) => void;
  /** Parked on a value the user hasn't chosen yet: shown at low contrast. */
  dimmed?: boolean;
  width?: number;
  size?: WheelSize;
  accessibilityLabel: string;
};

/**
 * One column of an iOS-style wheel. Shared by the age picker and the meal-time
 * picker so both scroll, snap, tick and dim in exactly the same way.
 */
export function WheelColumn({ labels, index, onIndexChange, dimmed = false, width = 110, size = 'regular', accessibilityLabel }: WheelColumnProps) {
  const { item: ITEM, visible } = METRICS[size];
  const HEIGHT = ITEM * visible;
  const scrollRef = useRef<Animated.ScrollView>(null);
  const offset = useSharedValue(index * ITEM);
  const liveIndex = useSharedValue(index);
  const lastIndex = useRef<number | null>(null);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The worklet below is created once, so it calls the commit through a ref
  // rather than capturing the first render's props.
  const commitRef = useRef<(next: number) => void>(() => {});
  // Inside a sheet that closes on a downward drag, the wheel keeps its own drags.
  const keepDrag = useDismissBlocker();

  const commit = (raw: number) => {
    const next = Math.min(labels.length - 1, Math.max(0, raw));
    if (lastIndex.current === next && !dimmed) return;
    lastIndex.current = next;
    hapticSelection();
    onIndexChange(next);
  };

  useEffect(() => {
    commitRef.current = commit;
  });

  useEffect(() => () => {
    if (idleTimer.current) clearTimeout(idleTimer.current);
  }, []);

  // Only scroll for an index that changed elsewhere (mount, Back to an
  // answered question, the steppers) — not for one this wheel just reported.
  useEffect(() => {
    if (lastIndex.current === index) return;
    lastIndex.current = index;
    scrollRef.current?.scrollTo({ y: index * ITEM, animated: false });
  }, [index, ITEM]);

  const scheduleCommit = useCallback((next: number) => {
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => commitRef.current(next), SCROLL_IDLE_MS);
  }, []);

  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      offset.value = e.contentOffset.y;
      const next = Math.round(e.contentOffset.y / ITEM);
      if (next === liveIndex.value) return;
      liveIndex.value = next;
      runOnJS(scheduleCommit)(next);
    },
  });

  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (idleTimer.current) clearTimeout(idleTimer.current);
    commit(Math.round(e.nativeEvent.contentOffset.y / ITEM));
  };

  return (
    <GestureDetector gesture={keepDrag}>
    <Animated.ScrollView
      ref={scrollRef}
      showsVerticalScrollIndicator={false}
      snapToInterval={ITEM}
      decelerationRate="fast"
      scrollEventThrottle={16}
      onScroll={onScroll}
      onMomentumScrollEnd={settle}
      onScrollEndDrag={settle}
      accessibilityLabel={accessibilityLabel}
      contentContainerStyle={{ paddingVertical: (HEIGHT - ITEM) / 2 }}
      style={{ height: HEIGHT, width }}>
      {labels.map((label, i) => (
        <WheelItem key={label} index={i} offset={offset} label={label} dimmed={dimmed} size={size} />
      ))}
    </Animated.ScrollView>
    </GestureDetector>
  );
}

function WheelItem({ index, offset, label, dimmed, size }: { index: number; offset: SharedValue<number>; label: string; dimmed: boolean; size: WheelSize }) {
  const theme = useTheme();
  const m = METRICS[size];
  const ITEM = m.item;
  const style = useAnimatedStyle(() => {
    const distance = Math.abs(offset.value / ITEM - index);
    return {
      opacity: Math.max(0.16, 1 - distance * 0.42) * (dimmed ? 0.45 : 1),
      transform: [{ scale: Math.max(0.74, 1 - distance * 0.14) }],
    };
  });

  return (
    <Animated.View style={[styles.item, { height: ITEM }, style]}>
      <ThemedText style={[styles.itemText, { color: theme.text }, size === 'compact' && { fontSize: m.fontSize, lineHeight: m.lineHeight, letterSpacing: -0.4 }]}>{label}</ThemedText>
    </Animated.View>
  );
}

/** The band drawn behind the centre row of a wheel (or of a row of wheels). */
export function WheelSelectionBand({ size = 'regular' }: { size?: WheelSize } = {}) {
  const theme = useTheme();
  // No outline, like every field: white on the light page, the raised grey on the dark one.
  const bandFill = useColorScheme() === 'dark' ? theme.backgroundSelected : '#FFFFFF';
  const m = METRICS[size];
  return (
    <View
      pointerEvents="none"
      style={[styles.band, { backgroundColor: bandFill }, size === 'compact' && { height: m.item, top: (m.item * m.visible - m.item) / 2, borderRadius: 12 }]}
    />
  );
}

const styles = StyleSheet.create({
  item: { height: WHEEL_ITEM_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  itemText: { fontSize: 34, lineHeight: 40, fontWeight: '700', letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  band: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: WHEEL_ITEM_HEIGHT,
    top: (WHEEL_HEIGHT - WHEEL_ITEM_HEIGHT) / 2,
    borderRadius: 14,
  },
});
