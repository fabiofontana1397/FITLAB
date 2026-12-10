import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, ZoomIn, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { useCountUp } from '@/components/energy-guide/use-play-value';
import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { useTheme } from '@/hooks/use-theme';

/**
 * A session marked done: the kcal it burned, loading in. The pill springs in, the flame flares and flickers twice,
 * and the figure counts up from 0 with an ease-out, landing on "−243 kcal". Under Reduce Motion it is simply shown.
 */
export function BurnedBadge({ kcal }: { kcal: number }) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const shown = useCountUp(kcal, true, 180);
  const flame = useSharedValue(reduceMotion ? 1 : 0.3);
  const glow = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    flame.set(withSequence(withSpring(1.35, { damping: 6, stiffness: 260 }), withSpring(1, { damping: 10, stiffness: 200 }), withRepeat(withSequence(withTiming(1.12, { duration: 260 }), withTiming(1, { duration: 260 })), 2)));
    glow.set(withSequence(withTiming(1, { duration: 260, easing: Easing.out(Easing.quad) }), withDelay(500, withTiming(0, { duration: 700 }))));
  }, [reduceMotion, flame, glow]);

  const flameStyle = useAnimatedStyle(() => ({ transform: [{ scale: flame.get() }] }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.get() * 0.55, transform: [{ scale: 0.8 + glow.get() * 0.6 }] }));

  return (
    <Animated.View
      entering={reduceMotion ? undefined : ZoomIn.springify().damping(13).stiffness(180)}
      accessible
      accessibilityLabel={`Fatto: ${kcal} kcal bruciate`}
      style={[styles.pill, { backgroundColor: theme.backgroundElement }]}>
      <View style={styles.flameBox}>
        <Animated.View pointerEvents="none" style={[styles.glow, { backgroundColor: theme.accent }, glowStyle]} />
        <Animated.View style={flameStyle}>
          <Icon name="flame" size={16} color={theme.accent} />
        </Animated.View>
      </View>
      <ThemedText style={styles.value}>−{Math.round(shown)}</ThemedText>
      <ThemedText style={styles.unit} themeColor="textSecondary">
        kcal
      </ThemedText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pill: {
    height: 34,
    borderRadius: 17,
    paddingLeft: 8,
    paddingRight: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  flameBox: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', width: 20, height: 20, borderRadius: 10 },
  // Fixed width for the figure, so the pill doesn't jitter while it counts.
  value: { minWidth: 34, textAlign: 'right', fontSize: 15, lineHeight: 20, fontWeight: '700', fontVariant: ['tabular-nums'] },
  unit: { fontSize: 12, lineHeight: 20, fontWeight: '600' },
});
