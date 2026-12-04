import { useEffect, type ReactNode } from 'react';
import { Platform, StyleSheet, View, useColorScheme } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { RevealTitle, titleRevealMs } from '@/components/onboarding/reveal-title';
import { ThemedText } from '@/components/themed-text';
import { FadeInView } from '@/components/ui/fade-in-view';
import { BrandMark } from '@/components/ui/brand-mark';
import { Icon } from '@/components/ui/icon';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);

// Illustration geometry (one 300×300 canvas, everything placed on it).
const SIZE = 320;
const TILE = 92;
const APP = { x: 14, y: 210 }; // FitLab tile, bottom-left
const HEALTH = { x: 214, y: 18 }; // health store tile, top-right
const CENTER = { x: 160, y: 160 };
// From each tile to the centre, with a rounded corner (drawn as a stroke that "grows").
const LINE_FROM_APP = `M ${APP.x + TILE + 8} ${APP.y + TILE / 2} H ${CENTER.x - 16} Q ${CENTER.x} ${APP.y + TILE / 2} ${CENTER.x} ${APP.y + TILE / 2 - 16} V ${CENTER.y + 26}`;
const LINE_FROM_HEALTH = `M ${HEALTH.x - 8} ${HEALTH.y + TILE / 2} H ${CENTER.x + 16} Q ${CENTER.x} ${HEALTH.y + TILE / 2} ${CENTER.x} ${HEALTH.y + TILE / 2 + 16} V ${CENTER.y - 26}`;
const LINE_LENGTH = 130;

const ease = Easing.bezier(0.22, 1, 0.36, 1);

/** What FitLab really reads from the health store (lib/health): no more, no less. */
const CHIPS: { label: string; left?: number; right?: number; top: number; delay: number }[] = [
  { label: 'Passi', left: 46, top: 52, delay: 0 },
  { label: 'Calorie attive', left: 12, top: 106, delay: 90 },
  { label: 'Calorie a riposo', right: 6, top: 196, delay: 180 },
];

function Tile({ x, y, delay, children }: { x: number; y: number; delay: number; children: ReactNode }) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const reduce = useReducedMotion();
  const p = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (!reduce) p.set(withDelay(delay, withSpring(1, { damping: 16, stiffness: 140 })));
  }, [delay, p, reduce]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, p.get() * 1.4), transform: [{ scale: 0.82 + 0.18 * p.get() }, { translateY: (1 - p.get()) * 10 }] }));
  return (
    <Animated.View
      style={[
        styles.tile,
        { left: x, top: y, backgroundColor: dark ? theme.backgroundElement : '#FFFFFF', shadowColor: '#000', shadowOpacity: dark ? 0 : 0.08 },
        style,
      ]}>
      {children}
    </Animated.View>
  );
}

function Chip({ label, left, right, top, delay, start }: { label: string; left?: number; right?: number; top: number; delay: number; start: number }) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const reduce = useReducedMotion();
  const p = useSharedValue(reduce ? 1 : 0);
  const float = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    p.set(withDelay(start + delay, withTiming(1, { duration: 520, easing: ease })));
    // a slow, small drift once in place, each chip out of phase with the others
    float.set(withDelay(start + delay + 520, withRepeat(withSequence(withTiming(1, { duration: 1800 + delay * 4, easing: Easing.inOut(Easing.sin) }), withTiming(-1, { duration: 1800 + delay * 4, easing: Easing.inOut(Easing.sin) })), -1, true)));
  }, [delay, float, p, reduce, start]);
  const style = useAnimatedStyle(() => ({ opacity: p.get(), transform: [{ translateY: (1 - p.get()) * 8 + float.get() * 3 }] }));
  return (
    <Animated.View style={[styles.chip, { left, right, top, backgroundColor: dark ? theme.backgroundElement : '#FFFFFF', shadowOpacity: dark ? 0 : 0.06 }, style]}>
      <ThemedText type="small" numberOfLines={1}>
        {label}
      </ThemedText>
    </Animated.View>
  );
}

function GrowingLine({ d, delay, color }: { d: string; delay: number; color: string }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (!reduce) p.set(withDelay(delay, withTiming(1, { duration: 620, easing: ease })));
  }, [delay, p, reduce]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: LINE_LENGTH * (1 - p.get()) }));
  return <AnimatedPath d={d} stroke={color} strokeWidth={2} fill="none" strokeLinecap="round" strokeDasharray={[LINE_LENGTH, LINE_LENGTH]} animatedProps={props} />;
}

function Check({ delay }: { delay: number }) {
  const theme = useTheme();
  const reduce = useReducedMotion();
  const p = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (!reduce) p.set(withDelay(delay, withSpring(1, { damping: 9, stiffness: 180 })));
  }, [delay, p, reduce]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, p.get() * 2), transform: [{ scale: p.get() }] }));
  return (
    <Animated.View style={[styles.check, { backgroundColor: theme.success }, style]}>
      <Icon name="check" size={20} color="#FFFFFF" />
    </Animated.View>
  );
}

/** The health store's tile: a heart, warm on iPhone (Apple Salute), blue on Android (Health Connect). */
function HealthHeart() {
  const ios = Platform.OS !== 'android';
  return (
    <Svg width={52} height={47} viewBox="0 0 24 22">
      <Defs>
        <LinearGradient id="hh" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={ios ? '#FF5F8F' : '#5B9BFF'} />
          <Stop offset="1" stopColor={ios ? '#FF3B30' : '#2F6BEB'} />
        </LinearGradient>
      </Defs>
      <Path fill="url(#hh)" d="M12 21.2C5.4 16.3 1.5 12.6 1.5 8.1 1.5 4.7 4.1 2.2 7.3 2.2c1.9 0 3.6.9 4.7 2.4 1.1-1.5 2.8-2.4 4.7-2.4 3.2 0 5.8 2.5 5.8 5.9 0 4.5-3.9 8.2-10.5 13.1z" />
    </Svg>
  );
}

/**
 * Onboarding screen before the steps question: FitLab and the phone's health store linking up — the two tiles land,
 * the lines draw towards each other, the check pops, then what is read floats around them. "Continua" asks for the
 * permission (onboarding.tsx); "Salta" in the header moves on without it.
 */
export function HealthConnectScreen() {
  const dark = useColorScheme() === 'dark';
  const android = Platform.OS === 'android';
  const title = android ? 'Collega Health Connect' : 'Collega Apple Salute';
  const subtitle = android
    ? 'Passi e calorie da Samsung Health, Google Fit o Fitbit, per un fabbisogno su misura.'
    : 'Passi e calorie bruciate da iPhone e Apple Watch, per un fabbisogno su misura.';
  const lineColor = dark ? '#5A5B63' : '#C9CACF';

  return (
    <View style={styles.root}>
      <View style={styles.stage}>
        <View style={[styles.halo, { backgroundColor: dark ? '#141417' : '#F1F1F3' }]} />
        <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
          <GrowingLine d={LINE_FROM_APP} delay={520} color={lineColor} />
          <GrowingLine d={LINE_FROM_HEALTH} delay={600} color={lineColor} />
        </Svg>
        <Tile x={APP.x} y={APP.y} delay={60}>
          <BrandMark height={36} />
        </Tile>
        <Tile x={HEALTH.x} y={HEALTH.y} delay={200}>
          <HealthHeart />
        </Tile>
        <Check delay={1180} />
        {CHIPS.map((c) => (
          <Chip key={c.label} {...c} start={1320} />
        ))}
      </View>

      <View style={styles.copy}>
        <RevealTitle text={title} style={styles.title} />
        <FadeInView delay={titleRevealMs(title.split(/\s+/).length) - 120}>
          <ThemedText type="default" themeColor="textSecondary" style={{ textAlign: 'center' }}>
            {subtitle}
          </ThemedText>
        </FadeInView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center', gap: Spacing.five },
  stage: { width: SIZE, height: SIZE, alignSelf: 'center' },
  halo: { position: 'absolute', left: 24, top: 24, width: SIZE - 48, height: SIZE - 48, borderRadius: (SIZE - 48) / 2 },
  tile: {
    position: 'absolute',
    width: TILE,
    height: TILE,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 18,
    elevation: 3,
  },
  chip: {
    position: 'absolute',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    elevation: 1,
  },
  check: { position: 'absolute', left: CENTER.x - 20, top: CENTER.y - 20, width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  copy: { gap: Spacing.two, paddingHorizontal: Spacing.two },
  title: { textAlign: 'center', fontSize: 28, lineHeight: 34, letterSpacing: 0 },
});
