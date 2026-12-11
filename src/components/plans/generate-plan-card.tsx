import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { PressableScale } from '@/components/motion/pressable-scale';
import { ThemedText } from '@/components/themed-text';
import { BrandMark } from '@/components/ui/brand-mark';
import { FlatCard } from '@/components/ui/flat-card';
import { Icon, type IconName } from '@/components/ui/icon';
import { Brand, OnBrand } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { hapticTap } from '@/lib/haptics';

type Kind = 'diet' | 'training';

const COPY: Record<Kind, { title: string; body: string; button: string; points: { icon: IconName; text: string }[] }> = {
  diet: {
    title: 'Genera il tuo piano alimentare',
    body: 'Pasti, calorie e macro costruiti su di te, a partire da poche domande.',
    button: 'Genera il mio piano',
    points: [
      { icon: 'utensils', text: 'Su misura' },
      { icon: 'clock', text: '2 minuti' },
      { icon: 'refresh', text: 'Si adatta' },
    ],
  },
  training: {
    title: 'Genera il tuo piano di allenamento',
    body: 'Sedute, esercizi e serie costruiti su di te, a partire da poche domande.',
    button: 'Genera il mio piano',
    points: [
      { icon: 'dumbbellFill', text: 'Su misura' },
      { icon: 'clock', text: '2 minuti' },
      { icon: 'refresh', text: 'Si adatta' },
    ],
  },
};

/**
 * Piani with no plan of this kind: the invitation to have FitLab build one. The FitLab mark sits in a soft disc that
 * breathes; the button carries the mark too, with a light sweeping across it now and then. It opens the plan's intro,
 * then the questions.
 */
export function GeneratePlanCard({ kind }: { kind: Kind }) {
  const theme = useTheme();
  const copy = COPY[kind];
  const reduceMotion = useReducedMotion();
  const breathe = useSharedValue(0);
  const sweep = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    breathe.set(withRepeat(withSequence(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 1600, easing: Easing.inOut(Easing.sin) })), -1));
    sweep.set(withDelay(700, withRepeat(withSequence(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }), withTiming(1, { duration: 2400 }), withTiming(0, { duration: 0 })), -1)));
  }, [reduceMotion, breathe, sweep]);

  const discStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + breathe.get() * 0.06 }] }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: 0.12 + breathe.get() * 0.14, transform: [{ scale: 1.15 + breathe.get() * 0.2 }] }));
  const sweepStyle = useAnimatedStyle(() => ({
    opacity: sweep.get() > 0 && sweep.get() < 1 ? 1 : 0,
    transform: [{ translateX: -80 + sweep.get() * 420 }, { skewX: '-18deg' }],
  }));

  const open = () => {
    hapticTap();
    router.push({ pathname: '/plan-intro', params: { kind } });
  };

  return (
    <FlatCard radius={28} style={styles.card}>
      <View style={styles.markWrap}>
        <Animated.View pointerEvents="none" style={[styles.glow, { backgroundColor: theme.accent }, glowStyle]} />
        <Animated.View style={[styles.disc, { backgroundColor: theme.backgroundElement }, discStyle]}>
          <BrandMark height={30} />
        </Animated.View>
      </View>

      <View style={styles.text}>
        <ThemedText style={styles.title}>{copy.title}</ThemedText>
        <ThemedText style={styles.body} themeColor="textSecondary">
          {copy.body}
        </ThemedText>
      </View>

      <View style={styles.points}>
        {copy.points.map((p) => (
          <View key={p.text} style={[styles.point, { backgroundColor: theme.backgroundElement }]}>
            <Icon name={p.icon} size={14} color={theme.text} />
            <ThemedText style={styles.pointText}>{p.text}</ThemedText>
          </View>
        ))}
      </View>

      <PressableScale onPress={open} scaleTo={0.97} haptic="press" accessibilityRole="button" accessibilityLabel={copy.title} testID={`generate-${kind}-plan`}>
        <View style={styles.button}>
          <LinearGradient colors={Brand.accentGradientSoft} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <Animated.View pointerEvents="none" style={[styles.sweep, sweepStyle]}>
            <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.5)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
          </Animated.View>
          <BrandMark height={15} color={OnBrand.text} />
          <ThemedText style={[styles.buttonText, { color: OnBrand.text }]}>{copy.button}</ThemedText>
          <Icon name="chevronRight" size={16} color={OnBrand.text} />
        </View>
      </PressableScale>
    </FlatCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: 22, gap: 18, alignItems: 'center' },
  markWrap: { width: 84, height: 84, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  glow: { position: 'absolute', width: 84, height: 84, borderRadius: 42 },
  disc: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center' },
  text: { gap: 6, alignItems: 'center' },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '800', letterSpacing: -0.5, textAlign: 'center' },
  body: { fontSize: 15, lineHeight: 21, textAlign: 'center', maxWidth: 300 },
  points: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' },
  point: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 30, borderRadius: 15, paddingHorizontal: 12 },
  pointText: { fontSize: 13, lineHeight: 17, fontWeight: '600' },
  button: {
    alignSelf: 'stretch',
    minWidth: 280,
    height: 54,
    borderRadius: 27,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 22,
  },
  sweep: { position: 'absolute', top: 0, bottom: 0, left: 0, width: 70 },
  buttonText: { fontSize: 16, lineHeight: 20, fontWeight: '700' },
});
