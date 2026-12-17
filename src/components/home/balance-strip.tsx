import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, type SharedValue } from 'react-native-reanimated';

import { goalStripColors } from '@/components/home/goal-strip-colors';
import type { GoalBandCopy } from '@/components/home/goal-band-copy';
import { MonoLabel } from '@/components/orra/orra';
import { ThemedText } from '@/components/themed-text';
import type { GoalBand } from '@/domain/calorie-balance';
import { useIsSelectedTab } from '@/hooks/use-is-selected-tab';
import { useTheme } from '@/hooks/use-theme';

const STRIPS = 25;
const GAP = 3;
const BASE_H = 30;
/** How much a strip grows at the top of the swell. */
const SWELL_H = 20;
/** How many strips either side the swell reaches. */
const REACH = 2.2;

/**
 * design-new: the day's calorie balance as one row of rounded upright strips — deep green on the goal, fading out to
 * orange at both ends; deficit on the left, surplus on the right. As on the old semi-ring, the strips are the marker:
 * every time Home comes into view a swell runs along the row, each strip growing as it passes, and the strip where the
 * day stands stays enlarged with the balance written small above it. The goal strip is not enlarged.
 */
export function BalanceStrip({
  title,
  band,
  copy,
  value,
  goalText,
  inactive,
  onPress,
  onGoalPress,
  accessibilityLabel,
  play,
  bare = false,
}: {
  title: string;
  band: GoalBand;
  copy: GoalBandCopy;
  value: string;
  goalText: string;
  inactive?: boolean;
  onPress?: () => void;
  onGoalPress?: () => void;
  accessibilityLabel: string;
  /** Drives the swell from outside (the guide's example page: it plays once the page is shown) instead of the tab focus. */
  play?: boolean;
  /** No panel of its own: for when it already sits inside a card. */
  bare?: boolean;
}) {
  const theme = useTheme();
  const selectedTab = useIsSelectedTab();
  const focused = play ?? selectedTab;
  const reduceMotion = useReducedMotion();
  const [rowW, setRowW] = useState(0);
  const colors = goalStripColors(STRIPS, band, theme, inactive);
  const tracked = !inactive && band.state !== 'missing';
  // Surplus (positive position) on the right, deficit on the left.
  const target = Math.round(((1 - band.position) / 2) * (STRIPS - 1)); // position + is deficit: deficit left, surplus right
  const start = target >= (STRIPS - 1) / 2 ? 0 : STRIPS - 1;

  const pos = useSharedValue(start);
  const strength = useSharedValue(tracked ? 1 : 0);
  const armed = useRef(false);
  useEffect(() => {
    strength.value = withSpring(tracked ? 1 : 0, { damping: 18, stiffness: 120 });
  }, [tracked, strength]);
  useEffect(() => {
    if (!focused || !tracked) {
      pos.value = start;
      armed.current = false;
      return;
    }
    if (reduceMotion) {
      pos.value = target;
      return;
    }
    if (!armed.current) {
      armed.current = true;
      pos.value = start;
      pos.value = withDelay(160, withSpring(target, { damping: 15, stiffness: 28, mass: 1 }));
      return;
    }
    pos.value = withSpring(target, { damping: 18, stiffness: 90 });
  }, [focused, tracked, target, start, reduceMotion, pos]);

  const stripW = rowW > 0 ? (rowW - GAP * (STRIPS - 1)) / STRIPS : 0;
  const valueStyle = useAnimatedStyle(() => ({
    opacity: strength.value,
    transform: [{ translateX: Math.min(Math.max(pos.value * (stripW + GAP) + stripW / 2 - 40, -12), rowW - 68) }],
  }));

  const chipColor = copy.tone === 'good' ? theme.success : copy.tone === 'mild' ? theme.warning : copy.tone === 'warn' ? theme.accent : theme.textTertiary;

  return (
    <View style={[styles.panel, bare ? styles.bare : { backgroundColor: theme.backgroundElevated }]}>
      <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : 'text'} accessibilityLabel={accessibilityLabel} style={styles.head}>
        <ThemedText style={styles.title} numberOfLines={1}>
          {title}
        </ThemedText>
        <View style={[styles.chip, { backgroundColor: theme.backgroundSelected }]}>
          <View style={[styles.chipDot, { backgroundColor: chipColor }]} />
          <MonoLabel style={{ fontSize: 9 }} color={theme.text}>
            {copy.badge}
          </MonoLabel>
        </View>
      </Pressable>

      <Pressable onPress={onPress} disabled={!onPress} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {/* The balance, small, riding above the enlarged strip. */}
        <View style={styles.valueLane}>
          {rowW > 0 ? (
            <Animated.View style={[styles.valueBox, valueStyle]}>
              <ThemedText style={styles.value} numberOfLines={1}>
                {value} kcal
              </ThemedText>
            </Animated.View>
          ) : null}
        </View>
        <View style={styles.strips} onLayout={(e) => setRowW(e.nativeEvent.layout.width)}>
          {colors.map((c, i) => (
            <Strip key={i} index={i} color={c} pos={pos} strength={strength} faded={!tracked} />
          ))}
        </View>
      </Pressable>

      <View style={styles.labels}>
        <MonoLabel style={{ fontSize: 9 }}>Deficit</MonoLabel>
        <Pressable onPress={onGoalPress} disabled={!onGoalPress} hitSlop={8} accessibilityRole={onGoalPress ? 'button' : 'text'} accessibilityLabel={`Obiettivo ${goalText}`}>
          <MonoLabel style={{ fontSize: 9 }} color={theme.text}>
            {`Obiettivo ${goalText}`}
          </MonoLabel>
        </Pressable>
        <MonoLabel style={{ fontSize: 9 }}>Surplus</MonoLabel>
      </View>
    </View>
  );
}

function Strip({ index, color, pos, strength, faded }: { index: number; color: string; pos: SharedValue<number>; strength: SharedValue<number>; faded: boolean }) {
  const style = useAnimatedStyle(() => {
    const d = Math.abs(index - pos.value) / REACH;
    // A smooth bump: full at the swell's centre, nothing beyond its reach.
    const bump = d >= 1 ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * d);
    return { height: BASE_H + SWELL_H * bump * strength.value };
  });
  return <Animated.View style={[styles.strip, { backgroundColor: color, opacity: faded ? 0.45 : 1 }, style]} />;
}

const styles = StyleSheet.create({
  panel: { borderRadius: 24, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 12, gap: 6 },
  bare: { paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flexShrink: 1, fontSize: 15, lineHeight: 19, fontWeight: '500' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 10, height: 26 },
  chipDot: { width: 6, height: 6, borderRadius: 3 },
  valueLane: { height: 16 },
  valueBox: { position: 'absolute', left: 0, top: 0, width: 80, alignItems: 'center' },
  value: { fontSize: 10, lineHeight: 14, fontWeight: '600' },
  strips: { flexDirection: 'row', alignItems: 'flex-end', gap: GAP, height: BASE_H + SWELL_H },
  strip: { flex: 1, borderRadius: 999 },
  labels: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
