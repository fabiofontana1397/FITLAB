import { useEffect, useMemo, useState } from 'react';
import { PanResponder, Platform, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { hapticSelection, hapticSuccess, hapticTap } from '@/lib/haptics';

const HEIGHT = 52;
const INSET = 4;
const GREEN = '#22B35E';
/** A soft spring with a little overshoot: the thumb lands, it doesn't snap. */
const SPRING = { damping: 16, stiffness: 190, mass: 0.9 };

export type DoneSwitchProps = {
  done: boolean;
  /** Called with the new state, from a tap on a side or a drag across. */
  onChange: (done: boolean) => void;
  /** Read by VoiceOver/TalkBack: the session's name. */
  title: string;
  testID?: string;
  /** design-new: drawn on the orange session card — a dark see-through track, a white thumb, white labels. */
  onBrand?: boolean;
  /** A small, quiet version for secondary rows (e.g. "Da recuperare"): less emphasis than the day's session. */
  compact?: boolean;
};

const COMPACT_HEIGHT = 32;
const COMPACT_INSET = 3;

/**
 * "Da fare | Fatto": a two-position iOS-style switch for a session. The thumb is dragged (or a side tapped) and slides
 * over with a spring; on "Fatto" it turns green with white text. The state always reads at a glance, and the same
 * switch takes the mark back.
 */
export function DoneSwitch({ done, onChange, title, testID, onBrand, compact }: DoneSwitchProps) {
  const theme = useTheme();
  const inset = compact ? COMPACT_INSET : INSET;
  const dark = useColorScheme() === 'dark';
  const [width, setWidth] = useState(0);
  const run = Math.max(0, (width - inset * 2) / 2);
  // 0 = Da fare, 1 = Fatto; follows the finger while dragging.
  const pos = useSharedValue(done ? 1 : 0);
  // What the gesture handlers read while the finger is down: shared values, kept in step with the props below.
  const runSV = useSharedValue(0);
  const startSV = useSharedValue(0);
  const movedSV = useSharedValue(false);
  const doneSV = useSharedValue(done);

  useEffect(() => {
    runSV.set(run);
  }, [run, runSV]);
  useEffect(() => {
    doneSV.set(done);
    pos.set(withSpring(done ? 1 : 0, SPRING));
  }, [done, doneSV, pos]);

  const commit = (next: boolean) => {
    pos.set(withSpring(next ? 1 : 0, SPRING));
    if (next !== doneSV.get()) {
      if (next) hapticSuccess();
      else hapticTap();
      onChange(next);
    }
  };

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 4,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          startSV.set(doneSV.get() ? 1 : 0);
          movedSV.set(false);
        },
        onPanResponderMove: (_, g) => {
          const r = runSV.get();
          if (r <= 0) return;
          if (Math.abs(g.dx) > 4) movedSV.set(true);
          const next = Math.min(1, Math.max(0, startSV.get() + g.dx / r));
          if (pos.get() < 0.5 !== next < 0.5) hapticSelection();
          pos.set(next);
        },
        onPanResponderRelease: (e, g) => {
          if (!movedSV.get()) {
            // A tap: the side touched decides.
            commit(e.nativeEvent.locationX > runSV.get() + inset);
            return;
          }
          const r = runSV.get() || 1;
          const p = Math.min(1, Math.max(0, startSV.get() + g.dx / r));
          // A flick counts even short of half-way.
          commit(g.vx > 0.4 ? true : g.vx < -0.4 ? false : p >= 0.5);
        },
        onPanResponderTerminate: () => {
          pos.set(withSpring(doneSV.get() ? 1 : 0, SPRING));
        },
      }),
    // commit/onChange are read at call time; the shared values are stable handles.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onChange, inset]
  );

  const iconSize = compact ? 12 : 16;
  const labelStyle = compact ? styles.labelCompact : styles.label;

  const thumbBase = onBrand ? '#FFFFFF' : dark ? theme.backgroundSelected : '#FFFFFF';
  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pos.value * run }],
    backgroundColor: interpolateColor(pos.value, [0.35, 0.65], [thumbBase, GREEN]),
  }));
  const leftStyle = useAnimatedStyle(() => ({ opacity: 1 - pos.value * 0.55 }));
  const rightStyle = useAnimatedStyle(() => ({ opacity: pos.value > 0.5 ? 0 : 0.45 + pos.value * 0.55 }));
  const rightOnGreen = useAnimatedStyle(() => ({ opacity: pos.value > 0.5 ? 1 : 0 }));

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  return (
    <View
      onLayout={onLayout}
      testID={testID}
      accessible
      accessibilityRole="switch"
      accessibilityLabel={`${title}: allenamento fatto`}
      accessibilityState={{ checked: done }}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={() => commit(!done)}
      style={[
        styles.track,
        { backgroundColor: onBrand ? 'rgba(0,0,0,0.26)' : theme.backgroundElement },
        onBrand && { marginTop: 0, height: 46, borderRadius: 23 },
        compact && styles.trackCompact,
      ]}
      {...pan.panHandlers}>
      {width > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.thumb,
            onBrand && { height: 38, borderRadius: 19 },
            compact && styles.thumbCompact,
            { width: run, boxShadow: compact ? '0px 1px 4px rgba(0,0,0,0.10)' : '0px 3px 10px rgba(0,0,0,0.10)' }, Platform.OS === 'web' ? ({ cursor: 'grab' } as object) : null, thumbStyle]}
        />
      ) : null}
      <View pointerEvents="none" style={styles.side}>
        <Animated.View style={[styles.sideInner, leftStyle]}>
          {compact ? null : <Icon name="dumbbellFill" size={18} color={onBrand ? '#111111' : theme.text} />}
          <ThemedText style={[labelStyle, onBrand && { color: '#111111' }]}>Da fare</ThemedText>
        </Animated.View>
      </View>
      <View pointerEvents="none" style={styles.side}>
        <Animated.View style={[styles.sideInner, rightStyle]}>
          <Icon name="check" size={iconSize} strokeWidth={2.6} color={onBrand ? '#FFFFFF' : theme.textSecondary} />
          <ThemedText style={[labelStyle, onBrand && { color: '#FFFFFF' }]} themeColor="textSecondary">
            Fatto
          </ThemedText>
        </Animated.View>
        {/* White on the green thumb once it sits there. */}
        <Animated.View style={[styles.sideInner, StyleSheet.absoluteFill, rightOnGreen]}>
          <Icon name="check" size={iconSize} strokeWidth={2.6} color="#FFFFFF" />
          <ThemedText style={[labelStyle, { color: '#FFFFFF' }]}>Fatto</ThemedText>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    marginTop: 14,
    height: HEIGHT,
    borderRadius: HEIGHT / 2,
    padding: INSET,
    flexDirection: 'row',
    ...(Platform.OS === 'web' ? ({ touchAction: 'pan-y', userSelect: 'none' } as object) : null),
  },
  thumb: {
    position: 'absolute',
    top: INSET,
    left: INSET,
    height: HEIGHT - INSET * 2,
    borderRadius: (HEIGHT - INSET * 2) / 2,
  },
  side: { flex: 1 },
  sideInner: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  label: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  trackCompact: { marginTop: 0, width: 132, height: COMPACT_HEIGHT, borderRadius: COMPACT_HEIGHT / 2, padding: COMPACT_INSET },
  thumbCompact: {
    top: COMPACT_INSET,
    left: COMPACT_INSET,
    height: COMPACT_HEIGHT - COMPACT_INSET * 2,
    borderRadius: (COMPACT_HEIGHT - COMPACT_INSET * 2) / 2,
  },
  labelCompact: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
});
