import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { RevealTitle } from '@/components/onboarding/reveal-title';
import { ThemedText } from '@/components/themed-text';
import { BrandMark } from '@/components/ui/brand-mark';
import { FadeInView } from '@/components/ui/fade-in-view';
import { Icon } from '@/components/ui/icon';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const SIZE = 132;
const STROKE = 4;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;
/** How long the preparation takes on screen before the profile appears. */
export const PREPARING_MS = 3600;

function Step({ label, at }: { label: string; at: number }) {
  const theme = useTheme();
  const [done, setDone] = useState(false);
  const reduce = useReducedMotion();
  const p = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    const t = setTimeout(() => setDone(true), at + 520);
    if (!reduce) p.set(withDelay(at, withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) })));
    return () => clearTimeout(t);
  }, [at, p, reduce]);
  const style = useAnimatedStyle(() => ({ opacity: p.get(), transform: [{ translateY: (1 - p.get()) * 8 }] }));
  return (
    <Animated.View style={[styles.step, style]}>
      <View style={[styles.dot, { backgroundColor: done ? theme.text : 'transparent', borderColor: done ? theme.text : theme.textTertiary }]}>
        {done ? <Icon name="check" size={11} color={theme.background} /> : null}
      </View>
      <ThemedText type="default" themeColor={done ? undefined : 'textSecondary'}>
        {label}
      </ThemedText>
    </Animated.View>
  );
}

/**
 * Between the last answer and the profile summary: the FitLab mark inside a ring that fills, "Abbiamo finito", and the
 * steps ticking one after the other. Calls `onDone` when the ring is full.
 */
export function ProfilePreparing({ steps, onDone }: { steps: string[]; onDone: () => void }) {
  const theme = useTheme();
  const reduce = useReducedMotion();
  const ring = useSharedValue(0);
  const mark = useSharedValue(reduce ? 1 : 0);

  useEffect(() => {
    mark.set(reduce ? 1 : withSpring(1, { damping: 14, stiffness: 120 }));
    ring.set(withTiming(1, { duration: reduce ? 0 : PREPARING_MS - 300, easing: Easing.bezier(0.4, 0, 0.2, 1) }));
    const t = setTimeout(onDone, reduce ? 900 : PREPARING_MS);
    return () => clearTimeout(t);
    // once, on arrival
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: C * (1 - ring.get()) }));
  const markStyle = useAnimatedStyle(() => ({ opacity: mark.get(), transform: [{ scale: 0.7 + 0.3 * mark.get() }] }));
  const gap = (PREPARING_MS - 1400) / Math.max(1, steps.length);

  return (
    <View style={styles.root}>
      <View style={styles.ringWrap}>
        <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={theme.backgroundElement} strokeWidth={STROKE} fill="none" />
          <AnimatedCircle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            stroke={theme.text}
            strokeWidth={STROKE}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={[C, C]}
            animatedProps={ringProps}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
        </Svg>
        <Animated.View style={markStyle}>
          <BrandMark height={44} color={theme.text} />
        </Animated.View>
      </View>
      <View style={styles.copy}>
        <RevealTitle text="Abbiamo finito" style={styles.title} />
        <FadeInView delay={500}>
          <ThemedText type="default" themeColor="textSecondary" style={{ textAlign: 'center' }}>
            Sto preparando il tuo profilo
          </ThemedText>
        </FadeInView>
      </View>
      <View style={styles.steps}>
        {steps.map((s, i) => (
          <Step key={s} label={s} at={900 + i * gap} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: Spacing.five },
  ringWrap: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  copy: { gap: Spacing.one, alignItems: 'center' },
  title: { textAlign: 'center', fontSize: 28, lineHeight: 34, letterSpacing: 0 },
  steps: { gap: Spacing.three, alignSelf: 'stretch', paddingHorizontal: Spacing.five },
  step: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  dot: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
