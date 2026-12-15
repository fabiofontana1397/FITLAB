import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { GradientCard, OrraBadge, orraText } from '@/components/orra/orra';
import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { hapticSuccess, hapticTap } from '@/lib/haptics';

const TRACK_H = 44;
const INSET = 4;
const THUMB_H = TRACK_H - INSET * 2;
/** The thumb glides across: quick start, soft landing, no bounce. */
const GLIDE = { duration: 320, easing: Easing.bezier(0.32, 0.72, 0, 1) };
const COUNT_DELAY = 150;
const COUNT_MS = 1100;

export type OrraSessionCardProps = {
  heading: string;
  monthIndex: number;
  title: string;
  minutes: number;
  exerciseCount: number;
  /** Exercises done out of the session's, 0–1: the segments under the title. */
  progress: number;
  done: boolean;
  /** The kcal the session burns: they load in next to the title when it is marked "Fatto". */
  kcal: number;
  /** "Da fare | Fatto" (today and the past days). */
  onToggle?: (done: boolean) => void;
  /** Once done: a "Condividi" pill that opens the session's sticker for a story. */
  onShare?: () => void;
  /** A day still to come: "Anticipa" in place of the switch. */
  onSwap?: () => void;
};

/**
 * design-new (orra): the day's session on the orange card, kept compact. Its day and month, the name with the kcal
 * burned on its right once done, duration and exercises, the segments (one per exercise) and the "Da fare | Fatto"
 * switch beside them.
 *
 * On "Fatto" the white thumb glides across and the kcal fade in next to the name, counting up from 0; the name never
 * moves. A success haptic on the tap. "Da fare" takes it back. A session done already shows its kcal as they are.
 */
export function OrraSessionCard({ heading, monthIndex, title, minutes, exerciseCount, progress, done, kcal, onToggle, onSwap, onShare }: OrraSessionCardProps) {
  const reduceMotion = useReducedMotion();
  const [animate, setAnimate] = useState(false);
  const [trackW, setTrackW] = useState(0);
  const [shown, setShown] = useState(done ? kcal : 0);
  const thumb = useSharedValue(done ? 1 : 0);

  useEffect(() => {
    thumb.set(reduceMotion ? (done ? 1 : 0) : withTiming(done ? 1 : 0, GLIDE));
    if (!done || !animate || reduceMotion) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the figure follows the mark
      setShown(done ? kcal : 0);
      return;
    }
    setShown(0);
    let frame = 0;
    let start = 0;
    const tick = (now: number) => {
      if (!start) start = now;
      const t = Math.min(1, Math.max(0, (now - start - COUNT_DELAY) / COUNT_MS));
      setShown(Math.round(kcal * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [done, kcal, animate, reduceMotion, thumb]);

  const set = (next: boolean) => {
    if (next === done || !onToggle) return;
    setAnimate(true);
    if (next) hapticSuccess();
    else hapticTap();
    onToggle(next);
  };

  const run = Math.max(0, (trackW - INSET * 2) / 2);
  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: thumb.get() * run }] }));
  const todoDark = useAnimatedStyle(() => ({ opacity: 1 - thumb.get() }));
  const todoLight = useAnimatedStyle(() => ({ opacity: thumb.get() }));
  const doneDark = useAnimatedStyle(() => ({ opacity: thumb.get() }));
  const doneLight = useAnimatedStyle(() => ({ opacity: 1 - thumb.get() }));

  const filled = Math.round(Math.max(0, Math.min(1, progress)) * Math.max(1, exerciseCount));

  return (
    <GradientCard tone="burn" style={styles.card}>
      <View style={styles.top}>
        <ThemedText style={orraText.cardTitle}>{heading}</ThemedText>
        <OrraBadge label={`Mese ${monthIndex}`} />
      </View>

      {/* The name, and the kcal on its right once done: a fixed-height row, so nothing moves when they come in. */}
      <View style={styles.titleRow}>
        <ThemedText style={styles.title} numberOfLines={1} adjustsFontSizeToFit>
          {title}
        </ThemedText>
        {done && kcal > 0 ? (
          <Animated.View
            entering={animate && !reduceMotion ? FadeIn.duration(260) : undefined}
            exiting={reduceMotion ? undefined : FadeOut.duration(180)}
            style={styles.kcal}
            accessible
            accessibilityLabel={`${kcal} kcal bruciate`}>
            <Icon name="flame" size={15} color="#FFFFFF" />
            <ThemedText style={styles.kcalValue}>{shown}</ThemedText>
            <ThemedText style={styles.kcalUnit}>kcal</ThemedText>
          </Animated.View>
        ) : null}
      </View>

      <View style={styles.meta}>
        <View style={styles.metaItem}>
          <Icon name="clock" size={14} color="#FFFFFF" />
          <ThemedText style={orraText.cardSub}>{minutes} min</ThemedText>
        </View>
        <View style={styles.metaItem}>
          <Icon name="dumbbellFill" size={16} color="#FFFFFF" />
          <ThemedText style={orraText.cardSub}>
            {exerciseCount} {exerciseCount === 1 ? 'esercizio' : 'esercizi'}
          </ThemedText>
        </View>
        {done && onShare ? (
          <Animated.View entering={animate && !reduceMotion ? FadeIn.duration(260).delay(200) : undefined} exiting={reduceMotion ? undefined : FadeOut.duration(150)} style={styles.shareWrap}>
            <Pressable
              onPress={onShare}
              accessibilityRole="button"
              accessibilityLabel={`Condividi ${title} nelle storie`}
              style={({ pressed }) => [styles.share, { opacity: pressed ? 0.8 : 1 }]}>
              <Icon name="share" size={13} color="#111111" />
              <ThemedText style={styles.shareText}>Condividi</ThemedText>
            </Pressable>
          </Animated.View>
        ) : null}
      </View>

      <View style={styles.foot}>
        <View style={styles.segments}>
          {Array.from({ length: Math.max(1, exerciseCount) }, (_, i) => (
            <View key={i} style={[styles.segment, { backgroundColor: i < filled ? '#FFFFFF' : 'rgba(255,255,255,0.32)' }]} />
          ))}
        </View>
        {onToggle ? (
          <View style={styles.track} onLayout={(e: LayoutChangeEvent) => setTrackW(e.nativeEvent.layout.width)} accessibilityRole="radiogroup">
            {trackW > 0 ? <Animated.View pointerEvents="none" style={[styles.thumb, { width: run }, thumbStyle]} /> : null}
            <Pressable style={styles.side} onPress={() => set(false)} accessibilityRole="radio" accessibilityState={{ checked: !done }} accessibilityLabel={`${title}: da fare`}>
              <Animated.View style={[styles.sideLabel, todoDark]}>
                <ThemedText style={[styles.sideText, styles.onThumb]}>Da fare</ThemedText>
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
                <ThemedText style={[styles.sideText, styles.onThumb]}>Fatto</ThemedText>
              </Animated.View>
            </Pressable>
          </View>
        ) : onSwap && !done ? (
          <Pressable onPress={onSwap} accessibilityRole="button" accessibilityLabel={`Anticipa a oggi: ${title}`} style={({ pressed }) => [styles.swap, { opacity: pressed ? 0.85 : 1 }]}>
            <Icon name="swap" size={14} color="#111111" />
            <ThemedText style={styles.swapText}>Anticipa</ThemedText>
          </Pressable>
        ) : null}
      </View>
    </GradientCard>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 26, padding: 16 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  titleRow: { marginTop: 8, height: 46, flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flexShrink: 1, fontSize: 42, lineHeight: 46, fontWeight: '500', letterSpacing: -1.8, color: '#FFFFFF' },
  kcal: { marginLeft: 'auto', height: 30, paddingHorizontal: 11, borderRadius: 15, backgroundColor: 'rgba(0,0,0,0.2)', flexDirection: 'row', alignItems: 'center', gap: 5 },
  // Fixed width while it counts, so the pill doesn't jitter.
  kcalValue: { minWidth: 30, textAlign: 'right', fontSize: 15, lineHeight: 19, fontWeight: '600', color: '#FFFFFF', fontVariant: ['tabular-nums'] },
  kcalUnit: { fontSize: 12, lineHeight: 19, color: 'rgba(255,255,255,0.85)' },
  meta: { marginTop: 4, flexDirection: 'row', gap: 14 },
  // Over the row's right end, so the row (and the card) keeps its height when the pill comes in.
  shareWrap: { position: 'absolute', right: 0, top: -5 },
  share: { height: 28, paddingHorizontal: 11, borderRadius: 14, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', gap: 5 },
  shareText: { fontSize: 13, lineHeight: 17, fontWeight: '600', color: '#111111' },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  foot: { marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  segments: { flex: 1, flexDirection: 'row', gap: 4, height: 4 },
  segment: { flex: 1, height: 4, borderRadius: 2 },
  track: { width: 176, height: TRACK_H, borderRadius: TRACK_H / 2, padding: INSET, flexDirection: 'row', backgroundColor: 'rgba(40,8,0,0.30)' },
  thumb: { position: 'absolute', top: INSET, left: INSET, height: THUMB_H, borderRadius: THUMB_H / 2, backgroundColor: '#FFFFFF' },
  side: { flex: 1, height: THUMB_H, borderRadius: THUMB_H / 2 },
  sideLabel: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  sideText: { fontSize: 14, lineHeight: 18, fontWeight: '600' },
  onThumb: { color: '#111111' },
  offThumb: { color: 'rgba(255,255,255,0.88)' },
  swap: { height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  swapText: { fontSize: 14, fontWeight: '600', color: '#111111' },
});
