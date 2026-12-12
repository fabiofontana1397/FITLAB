import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { gradientStyle } from '@/components/orra/orra';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { hapticSuccess, hapticTap } from '@/lib/haptics';

const HEIGHT = 34;
const INSET = 3;
const SPRING = { damping: 16, stiffness: 190, mass: 0.9 };

/**
 * Home's workout square: "Da fare | Fatto" in the space of the square's pill. On "Da fare" it stays grey with a white
 * thumb; on "Fatto" the whole pill turns the Assunte card's green gradient. A tap on a side picks it.
 */
export function SquareDoneSwitch({ done, onChange, title, disabled }: { done: boolean; onChange: (done: boolean) => void; title: string; disabled?: boolean }) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const run = Math.max(0, (width - INSET * 2) / 2);
  const pos = useSharedValue(done ? 1 : 0);

  useEffect(() => {
    pos.set(withSpring(done ? 1 : 0, SPRING));
  }, [done, pos]);

  const pick = (next: boolean) => {
    if (disabled || next === done) return;
    if (next) hapticSuccess();
    else hapticTap();
    onChange(next);
  };

  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: pos.get() * run }] }));
  const thumbBg = theme.background === '#000000' ? '#3A3A3C' : '#FFFFFF';

  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="switch"
      accessibilityLabel={`${title}: allenamento fatto`}
      accessibilityState={{ checked: done, disabled }}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={() => pick(!done)}
      style={[styles.track, { backgroundColor: theme.backgroundElement }, disabled && { opacity: 0.5 }]}>
      {done ? <Animated.View entering={FadeIn.duration(220)} exiting={FadeOut.duration(160)} style={[StyleSheet.absoluteFill, gradientStyle('eat')]} /> : null}
      {width > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.thumb, { width: run, backgroundColor: done ? 'rgba(255,255,255,0.26)' : thumbBg }, thumbStyle]}
        />
      ) : null}
      <Pressable onPress={() => pick(false)} style={styles.side} hitSlop={4}>
        <ThemedText style={[styles.label, { color: done ? 'rgba(255,255,255,0.75)' : theme.text }]} numberOfLines={1}>
          Da fare
        </ThemedText>
      </Pressable>
      <Pressable onPress={() => pick(true)} style={styles.side} hitSlop={4}>
        <ThemedText style={[styles.label, { color: done ? '#FFFFFF' : theme.textSecondary, fontWeight: done ? '700' : '600' }]} numberOfLines={1}>
          Fatto
        </ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { marginTop: 8, height: HEIGHT, borderRadius: HEIGHT / 2, padding: INSET, flexDirection: 'row', overflow: 'hidden' },
  thumb: { position: 'absolute', top: INSET, left: INSET, height: HEIGHT - INSET * 2, borderRadius: (HEIGHT - INSET * 2) / 2 },
  side: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
});
