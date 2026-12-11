import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OnboardingFooter } from '@/components/onboarding/onboarding-footer';
import { RevealTitle, titleRevealMs } from '@/components/onboarding/reveal-title';
import { PressableScale } from '@/components/motion/pressable-scale';
import { ThemedText } from '@/components/themed-text';
import { BrandMark } from '@/components/ui/brand-mark';
import { Icon, type IconName } from '@/components/ui/icon';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { hapticSuccess, hapticTap } from '@/lib/haptics';

type Kind = 'diet' | 'training';

const COPY: Record<Kind, { title: string; body: string; steps: { icon: IconName; text: string }[] }> = {
  diet: {
    title: 'Costruiamo insieme il tuo piano alimentare',
    body: 'Qualche domanda su di te, sui tuoi gusti e sui tuoi pasti. Al resto pensa FitLab.',
    steps: [
      { icon: 'clock', text: 'Un paio di minuti di domande' },
      { icon: 'utensils', text: 'Pasti, calorie e macro su misura' },
      { icon: 'refresh', text: 'Si adatta a ogni check-in mensile' },
    ],
  },
  training: {
    title: 'Costruiamo insieme il tuo piano di allenamento',
    body: 'Qualche domanda su di te, sui tuoi giorni e sulla tua attrezzatura. Al resto pensa FitLab.',
    steps: [
      { icon: 'clock', text: 'Un paio di minuti di domande' },
      { icon: 'dumbbellFill', text: 'Sedute e serie su misura' },
      { icon: 'refresh', text: 'Si adatta a ogni check-in mensile' },
    ],
  },
};

const MARK = 56;
const HALO = 168;

/**
 * Before the plan's questions: a moment to say what is about to happen. The FitLab mark lands with a spring inside
 * soft rings that keep breathing out from it, the title comes in word by word, then three short lines on what the
 * questions lead to. "Iniziamo" opens the questions for that plan.
 */
export default function PlanIntroScreen() {
  const theme = useTheme();
  const { kind: kindParam } = useLocalSearchParams<{ kind?: string }>();
  const kind: Kind = kindParam === 'training' ? 'training' : 'diet';
  const copy = COPY[kind];
  const after = titleRevealMs(copy.title.split(' ').length) + 500;

  const start = () => {
    hapticSuccess();
    router.replace({ pathname: '/plan-questions', params: { add: kind } });
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.background }]} edges={['top', 'bottom']}>
      <View style={styles.top}>
        <PressableScale
          onPress={() => {
            hapticTap();
            router.back();
          }}
          accessibilityRole="button"
          accessibilityLabel="Chiudi"
          style={[styles.close, { backgroundColor: theme.backgroundElement }]}>
          <Icon name="close" size={18} color={theme.text} />
        </PressableScale>
      </View>

      <View style={styles.body}>
        <LivingMark />
        <RevealTitle text={copy.title} style={styles.title} />
        <Animated.View entering={FadeInDown.delay(after - 300).duration(500)}>
          <ThemedText style={styles.text} themeColor="textSecondary">
            {copy.body}
          </ThemedText>
        </Animated.View>
        <View style={styles.steps}>
          {copy.steps.map((s, i) => (
            <Animated.View key={s.text} entering={FadeInDown.delay(after + i * 140).springify().damping(16)} style={styles.step}>
              <View style={[styles.stepIcon, { backgroundColor: theme.backgroundElement }]}>
                <Icon name={s.icon} size={17} color={theme.text} />
              </View>
              <ThemedText style={styles.stepText}>{s.text}</ThemedText>
            </Animated.View>
          ))}
        </View>
      </View>

      <Animated.View entering={FadeInDown.delay(after + 500).duration(420)} style={styles.footer}>
        <OnboardingFooter label="Iniziamo" onPress={start} />
      </Animated.View>
    </SafeAreaView>
  );
}

/** The FitLab mark, alive: it lands with a spring, floats a little, and rings breathe out from it. */
function LivingMark() {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const land = useSharedValue(reduceMotion ? 1 : 0);
  const float = useSharedValue(0);
  const r1 = useSharedValue(0);
  const r2 = useSharedValue(0);
  const r3 = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    land.set(withDelay(120, withSpring(1, { damping: 11, stiffness: 140 })));
    float.set(withDelay(900, withRepeat(withSequence(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 1800, easing: Easing.inOut(Easing.sin) })), -1)));
    const ring = (v: SharedValue<number>, delay: number) =>
      v.set(withDelay(delay, withRepeat(withTiming(1, { duration: 2600, easing: Easing.out(Easing.cubic) }), -1)));
    ring(r1, 500);
    ring(r2, 1370);
    ring(r3, 2240);
  }, [reduceMotion, land, float, r1, r2, r3]);

  const markStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, land.get() * 1.4),
    transform: [{ translateY: -float.get() * 6 }, { scale: 0.6 + land.get() * 0.4 }, { rotate: `${(1 - land.get()) * -12}deg` }],
  }));
  const discStyle = useAnimatedStyle(() => ({ opacity: land.get(), transform: [{ scale: 0.7 + land.get() * 0.3 }] }));

  return (
    <View style={styles.halo} accessibilityRole="image" accessibilityLabel="FitLab">
      {reduceMotion ? null : [r1, r2, r3].map((v, i) => <Ring key={i} v={v} color={theme.text} />)}
      <Animated.View style={[styles.disc, { backgroundColor: theme.backgroundElement }, discStyle]} />
      <Animated.View style={markStyle}>
        <BrandMark height={MARK} />
      </Animated.View>
    </View>
  );
}

function Ring({ v, color }: { v: SharedValue<number>; color: string }) {
  const style = useAnimatedStyle(() => ({
    opacity: (1 - v.get()) * 0.22,
    transform: [{ scale: 0.55 + v.get() * 0.6 }],
  }));
  return <Animated.View pointerEvents="none" style={[styles.ring, { borderColor: color }, style]} />;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: { paddingHorizontal: Spacing.four, paddingTop: Spacing.two, alignItems: 'flex-start' },
  close: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, justifyContent: 'center', paddingHorizontal: Spacing.four + 4, gap: 14 },
  halo: { width: HALO, height: HALO, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 18 },
  disc: { position: 'absolute', width: 112, height: 112, borderRadius: 56 },
  ring: { position: 'absolute', width: HALO, height: HALO, borderRadius: HALO / 2, borderWidth: 1.5 },
  title: { fontSize: 30, lineHeight: 36, fontWeight: '800', letterSpacing: -0.8, textAlign: 'center' },
  text: { fontSize: 16, lineHeight: 23, textAlign: 'center' },
  steps: { marginTop: 14, gap: 12, alignSelf: 'center' },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  footer: { paddingHorizontal: Spacing.four, paddingBottom: Spacing.two },
  stepText: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
});
