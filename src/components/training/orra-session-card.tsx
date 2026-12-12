import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedProps,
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
import Svg, { Circle } from 'react-native-svg';

import { GradientCard, OrraBadge, orraText } from '@/components/orra/orra';
import { Accordion } from '@/components/motion/accordion';
import { ThemedText } from '@/components/themed-text';
import { AppText } from '@/components/ui/app-text';
import { Icon } from '@/components/ui/icon';
import { MONO_FONT_FAMILY } from '@/constants/fonts';
import { hapticPress, hapticSuccess, hapticTap } from '@/lib/haptics';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const TRACK_H = 62;
const INSET = 5;
const THUMB_H = TRACK_H - INSET * 2;
/** The thumb lands with a small overshoot, like an iOS switch. */
const THUMB_SPRING = { damping: 15, stiffness: 180, mass: 0.9 };
/** The kcal count: starts once the box has begun to open, slows down towards the end. */
const COUNT_DELAY = 380;
const COUNT_MS = 1500;
const RING_R = 20;
const RING_C = 2 * Math.PI * RING_R;
const SPARKS = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);

export type OrraSessionCardProps = {
  heading: string;
  monthIndex: number;
  title: string;
  minutes: number;
  exerciseCount: number;
  /** Exercises done out of the session's, 0–1: the segments under the title. */
  progress: number;
  done: boolean;
  /** The kcal the session burns: they load in when it is marked "Fatto". */
  kcal: number;
  /** "Da fare | Fatto" (today and the past days). */
  onToggle?: (done: boolean) => void;
  /** A day still to come: "Anticipa a oggi" in place of the switch. */
  onSwap?: () => void;
};

/**
 * design-new (orra): the day's session on the orange card. Its day and month, the name, duration and exercises, the
 * segments (one per exercise) and a full-width "Da fare | Fatto" switch.
 *
 * On "Fatto": the white thumb slides across with a spring, two rings spread from the button, a light sweeps over the
 * card and the segments light up one after the other. A box opens under the title (the title never moves) with the
 * kcal burned, counting up from 0 while a ring closes around the flame; when the count lands, the figure pops and a
 * few sparks fly off the flame. A success haptic on the tap, a firmer one when the count lands. "Da fare" takes it all
 * back. A session already done when the page opens shows its kcal straight away; under Reduce Motion nothing moves.
 */
export function OrraSessionCard({ heading, monthIndex, title, minutes, exerciseCount, progress, done, kcal, onToggle, onSwap }: OrraSessionCardProps) {
  const reduceMotion = useReducedMotion();
  // Only a change made here plays the celebration; a session done already just shows its figure.
  const [celebrate, setCelebrate] = useState(false);
  const [cardW, setCardW] = useState(0);
  const [trackW, setTrackW] = useState(0);
  const [shown, setShown] = useState(done ? kcal : 0);
  const [popNonce, setPopNonce] = useState(0);

  const thumb = useSharedValue(done ? 1 : 0);
  const ring = useSharedValue(done ? 1 : 0);
  const sweep = useSharedValue(0);
  const ripple = useSharedValue(0);

  useEffect(() => {
    thumb.set(reduceMotion ? (done ? 1 : 0) : withSpring(done ? 1 : 0, THUMB_SPRING));
    if (!done) {
      ring.set(withTiming(0, { duration: reduceMotion ? 0 : 260 }));
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the figure goes back to 0 with the mark
      setShown(0);
      return;
    }
    if (!celebrate || reduceMotion) {
      ring.set(1);
      setShown(kcal);
      return;
    }
    // The celebration.
    sweep.set(0);
    sweep.set(withDelay(150, withTiming(1, { duration: 1100, easing: Easing.bezier(0.3, 0.7, 0.2, 1) })));
    ripple.set(0);
    ripple.set(withTiming(1, { duration: 800, easing: Easing.bezier(0.2, 0.7, 0.3, 1) }));
    ring.set(0);
    ring.set(withDelay(COUNT_DELAY, withTiming(1, { duration: COUNT_MS, easing: Easing.out(Easing.exp) })));
    setShown(0);
    let frame = 0;
    let start = 0;
    const tick = (now: number) => {
      if (!start) start = now;
      const t = Math.min(1, Math.max(0, (now - start - COUNT_DELAY) / COUNT_MS));
      const eased = t === 1 ? 1 : 1 - 2 ** (-10 * t);
      setShown(Math.round(kcal * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
      else {
        hapticPress();
        setPopNonce((n) => n + 1);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [done, kcal, celebrate, reduceMotion, thumb, ring, sweep, ripple]);

  const set = (next: boolean) => {
    if (next === done || !onToggle) return;
    setCelebrate(next);
    if (next) hapticSuccess();
    else hapticTap();
    onToggle(next);
  };

  const run = Math.max(0, (trackW - INSET * 2) / 2);
  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: thumb.get() * run }] }));
  // The dark label on the white thumb, the white one off it: each side cross-fades as the thumb passes.
  const todoDark = useAnimatedStyle(() => ({ opacity: 1 - thumb.get() }));
  const todoLight = useAnimatedStyle(() => ({ opacity: thumb.get() }));
  const doneDark = useAnimatedStyle(() => ({ opacity: thumb.get() }));
  const doneLight = useAnimatedStyle(() => ({ opacity: 1 - thumb.get() }));

  const sweepStyle = useAnimatedStyle(() => ({
    opacity: sweep.get() > 0 && sweep.get() < 1 ? 1 : 0,
    transform: [{ translateX: interpolate(sweep.get(), [0, 1], [-cardW * 0.8, cardW * 1.3]) }, { skewX: '-12deg' }],
  }));
  const rippleA = useAnimatedStyle(() => ({ opacity: (1 - ripple.get()) * 0.9, transform: [{ scale: 0.4 + ripple.get() * 4.6 }] }));
  const rippleB = useAnimatedStyle(() => {
    const p = Math.max(0, (ripple.get() - 0.15) / 0.85);
    return { opacity: ripple.get() < 0.15 ? 0 : (1 - p) * 0.7, transform: [{ scale: 0.4 + p * 4.6 }] };
  });

  const switchable = !!onToggle;

  return (
    <GradientCard tone="burn" style={styles.card}>
      <View onLayout={(e: LayoutChangeEvent) => setCardW(e.nativeEvent.layout.width)} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Animated.View style={[styles.sweep, { width: Math.max(120, cardW * 0.55) }, sweepStyle]}>
          <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.38)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
        </Animated.View>
      </View>

      <View style={styles.top}>
        <ThemedText style={[orraText.cardTitle, styles.heading]}>{heading}</ThemedText>
        <OrraBadge label={`Mese ${monthIndex}`} />
      </View>
      <ThemedText style={styles.title} numberOfLines={1} adjustsFontSizeToFit>
        {title}
      </ThemedText>
      <View style={styles.meta}>
        <View style={styles.metaItem}>
          <Icon name="clock" size={15} color="#FFFFFF" />
          <ThemedText style={styles.metaText}>{minutes} min</ThemedText>
        </View>
        <View style={styles.metaItem}>
          <Icon name="dumbbellFill" size={17} color="#FFFFFF" />
          <ThemedText style={styles.metaText}>
            {exerciseCount} {exerciseCount === 1 ? 'esercizio' : 'esercizi'}
          </ThemedText>
        </View>
      </View>

      <Accordion open={done && kcal > 0}>
        <View style={styles.burn} accessible accessibilityLabel={`${kcal} kcal bruciate in questa seduta`}>
          <View style={styles.ringBox}>
            <Svg width={44} height={44} viewBox="0 0 44 44" style={styles.ringSvg}>
              <Circle cx={22} cy={22} r={RING_R} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth={2.5} />
              <RingArc progress={ring} />
            </Svg>
            <Flame pop={popNonce} />
            {popNonce > 0 && !reduceMotion ? SPARKS.map((a) => <Spark key={`${popNonce}-${a}`} angle={a} />) : null}
          </View>
          <View style={styles.burnText}>
            <View style={styles.burnFigureRow}>
              <PopFigure value={shown} pop={popNonce} />
              <ThemedText style={styles.burnUnit}>kcal</ThemedText>
            </View>
            <AppText style={styles.burnLabel}>BRUCIATE IN QUESTA SEDUTA</AppText>
          </View>
        </View>
      </Accordion>

      <View style={styles.segments}>
        {Array.from({ length: Math.max(1, exerciseCount) }, (_, i) => (
          <Segment key={i} index={i} on={i < Math.round(Math.max(0, Math.min(1, progress)) * Math.max(1, exerciseCount))} animate={celebrate && !reduceMotion} />
        ))}
      </View>

      {switchable ? (
        <View
          style={styles.track}
          onLayout={(e: LayoutChangeEvent) => setTrackW(e.nativeEvent.layout.width)}
          accessibilityRole="radiogroup">
          {trackW > 0 ? <Animated.View pointerEvents="none" style={[styles.thumb, { width: run }, thumbStyle]} /> : null}
          <View pointerEvents="none" style={styles.rippleHost}>
            <Animated.View style={[styles.ripple, rippleA]} />
            <Animated.View style={[styles.ripple, rippleB]} />
          </View>
          <Pressable style={styles.side} onPress={() => set(false)} accessibilityRole="radio" accessibilityState={{ checked: !done }} accessibilityLabel={`${title}: da fare`}>
            <Animated.View style={[styles.sideLabel, todoDark]}>
              <ThemedText style={[styles.sideText, { color: '#111111' }]}>Da fare</ThemedText>
            </Animated.View>
            <Animated.View style={[styles.sideLabel, StyleSheet.absoluteFill, todoLight]}>
              <ThemedText style={[styles.sideText, styles.offThumb]}>Da fare</ThemedText>
            </Animated.View>
          </Pressable>
          <Pressable style={styles.side} onPress={() => set(true)} accessibilityRole="radio" accessibilityState={{ checked: done }} accessibilityLabel={`${title}: fatto`}>
            <Animated.View style={[styles.sideLabel, doneLight]}>
              <ThemedText style={[styles.sideText, styles.offThumb]}>Fatto</ThemedText>
            </Animated.View>
            <Animated.View style={[styles.sideLabel, StyleSheet.absoluteFill, doneDark]}>
              <ThemedText style={[styles.sideText, { color: '#111111' }]}>Fatto</ThemedText>
            </Animated.View>
          </Pressable>
        </View>
      ) : onSwap && !done ? (
        <Pressable onPress={onSwap} accessibilityRole="button" accessibilityLabel={`Anticipa a oggi: ${title}`} style={({ pressed }) => [styles.swap, { opacity: pressed ? 0.85 : 1 }]}>
          <Icon name="swap" size={16} color="#111111" />
          <ThemedText style={styles.swapText}>Anticipa a oggi</ThemedText>
        </Pressable>
      ) : null}
    </GradientCard>
  );
}

function RingArc({ progress }: { progress: SharedValue<number> }) {
  const props = useAnimatedProps(() => ({ strokeDashoffset: RING_C * (1 - progress.get()) }));
  return <AnimatedCircle cx={22} cy={22} r={RING_R} fill="none" stroke="#FFFFFF" strokeWidth={2.5} strokeLinecap="round" strokeDasharray={`${RING_C} ${RING_C}`} animatedProps={props} />;
}

/** The flame: a spring flare when the count lands, then a slow breathing flicker. */
function Flame({ pop }: { pop: number }) {
  const reduceMotion = useReducedMotion();
  const s = useSharedValue(1);
  useEffect(() => {
    if (!pop || reduceMotion) return;
    s.set(withSequence(withSpring(1.3, { damping: 6, stiffness: 260 }), withSpring(1, { damping: 10, stiffness: 200 }), withRepeat(withSequence(withTiming(1.08, { duration: 800 }), withTiming(1, { duration: 800 })), -1)));
  }, [pop, reduceMotion, s]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.get() }] }));
  return (
    <Animated.View style={[styles.flame, style]}>
      <Icon name="flame" size={19} color="#FFFFFF" />
    </Animated.View>
  );
}

function Spark({ angle }: { angle: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withTiming(1, { duration: 750, easing: Easing.bezier(0.2, 0.7, 0.3, 1) }));
  }, [p]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - p.get(),
    transform: [{ translateX: Math.cos(angle) * 30 * p.get() }, { translateY: Math.sin(angle) * 30 * p.get() }, { scale: 1 - p.get() * 0.7 }],
  }));
  return <Animated.View pointerEvents="none" style={[styles.spark, style]} />;
}

function PopFigure({ value, pop }: { value: number; pop: number }) {
  const s = useSharedValue(1);
  useEffect(() => {
    if (!pop) return;
    s.set(withSequence(withTiming(1.09, { duration: 180, easing: Easing.out(Easing.quad) }), withSpring(1, { damping: 8, stiffness: 220 })));
  }, [pop, s]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.get() }] }));
  return (
    <Animated.View style={[styles.figureBox, style]}>
      <ThemedText style={styles.burnFigure}>{value}</ThemedText>
    </Animated.View>
  );
}

/** One exercise's segment: lights up in turn (70 ms apart) with a small vertical pop when the session is done here. */
function Segment({ index, on, animate }: { index: number; on: boolean; animate: boolean }) {
  const lit = useSharedValue(on ? 1 : 0);
  const pop = useSharedValue(1);
  useEffect(() => {
    if (!animate) {
      lit.set(withTiming(on ? 1 : 0, { duration: 200 }));
      return;
    }
    const delay = 100 + index * 70;
    lit.set(withDelay(delay, withTiming(on ? 1 : 0, { duration: 260 })));
    if (on) pop.set(withDelay(delay, withSequence(withTiming(2.2, { duration: 160 }), withSpring(1, { damping: 9, stiffness: 240 }))));
  }, [on, animate, index, lit, pop]);
  const style = useAnimatedStyle(() => ({ opacity: 0.32 + lit.get() * 0.68, transform: [{ scaleY: pop.get() }] }));
  return <Animated.View style={[styles.segment, style]} />;
}

const styles = StyleSheet.create({
  card: { borderRadius: 30, paddingTop: 20, paddingHorizontal: 18, paddingBottom: 18 },
  sweep: { position: 'absolute', top: -20, bottom: -20, left: 0 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 2 },
  heading: { fontSize: 15, lineHeight: 20, fontWeight: '500' },
  title: { marginTop: 12, paddingHorizontal: 2, fontSize: 60, lineHeight: 64, fontWeight: '600', letterSpacing: -3, color: '#FFFFFF' },
  meta: { marginTop: 6, paddingHorizontal: 2, flexDirection: 'row', gap: 16 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { fontSize: 14, lineHeight: 18, color: 'rgba(255,255,255,0.95)' },
  burn: { marginTop: 18, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.18)', flexDirection: 'row', alignItems: 'center', gap: 14 },
  ringBox: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  ringSvg: { position: 'absolute', top: 0, left: 0, transform: [{ rotate: '-90deg' }] },
  flame: { alignItems: 'center', justifyContent: 'center' },
  spark: { position: 'absolute', left: 19.5, top: 19.5, width: 5, height: 5, borderRadius: 2.5, backgroundColor: '#FFFFFF' },
  burnText: { gap: 2 },
  burnFigureRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  figureBox: { transformOrigin: 'left bottom' },
  // Fixed width while it counts, so "kcal" doesn't jitter.
  burnFigure: { minWidth: 74, fontSize: 40, lineHeight: 44, fontWeight: '600', letterSpacing: -1.6, color: '#FFFFFF', fontVariant: ['tabular-nums'] },
  burnUnit: { fontSize: 15, lineHeight: 26, fontWeight: '500', color: 'rgba(255,255,255,0.85)' },
  burnLabel: { fontFamily: MONO_FONT_FAMILY, fontSize: 9.5, letterSpacing: 1.3, color: 'rgba(255,255,255,0.85)' },
  segments: { marginTop: 20, paddingHorizontal: 2, flexDirection: 'row', gap: 6, height: 4 },
  segment: { flex: 1, height: 4, borderRadius: 2, backgroundColor: '#FFFFFF' },
  track: { marginTop: 14, height: TRACK_H, borderRadius: TRACK_H / 2, padding: INSET, flexDirection: 'row', backgroundColor: 'rgba(40,8,0,0.30)' },
  thumb: { position: 'absolute', top: INSET, left: INSET, height: THUMB_H, borderRadius: THUMB_H / 2, backgroundColor: '#FFFFFF', boxShadow: '0px 6px 18px rgba(60,10,0,0.25)' },
  rippleHost: { position: 'absolute', top: 0, bottom: 0, left: '50%', right: 0, alignItems: 'center', justifyContent: 'center' },
  ripple: { position: 'absolute', width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: 'rgba(255,255,255,0.9)', opacity: 0 },
  side: { flex: 1, height: THUMB_H, borderRadius: THUMB_H / 2 },
  sideLabel: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  sideText: { fontSize: 18, lineHeight: 22, fontWeight: '600', letterSpacing: -0.2 },
  offThumb: { color: 'rgba(255,255,255,0.88)' },
  swap: { marginTop: 14, height: 56, borderRadius: 28, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  swapText: { fontSize: 17, fontWeight: '600', color: '#111111' },
});
