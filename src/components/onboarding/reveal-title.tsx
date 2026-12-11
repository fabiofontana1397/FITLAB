import { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { useTr } from '@/lib/i18n';

/** Delay between one word and the next: the dissolve travels left to right at this pace. */
const WORD_STAGGER_MS = 110;
/** How long each word takes to fade in; much longer than the stagger, so neighbouring words overlap and it reads as one sweep. */
const WORD_FADE_MS = 520;

/** When the title has finished appearing, for a title of `words` words: the rest of the screen starts from here. */
export function titleRevealMs(words: number) {
  return Math.max(0, words - 1) * WORD_STAGGER_MS + WORD_FADE_MS;
}

/**
 * A question title that appears left to right: each word dissolves in a beat after the one before it, overlapping, so
 * the title fills in like a soft sweep. Opacity and a few points of drift only, animated on the UI thread. With
 * Reduce Motion the title is simply there.
 */
export function RevealTitle({ text: source, style, align = 'center' }: { text: string; style?: StyleProp<TextStyle>; /** design-new: question titles sit on the left, as in the orra screens. */ align?: 'center' | 'left' }) {
  const reduceMotion = useReducedMotion();
  // translated as a whole sentence before it is split into words (each word is its own Text)
  const text = useTr()(source);
  const words = text.split(/\s+/).filter(Boolean);
  const progress = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) return;
    progress.set(0);
    progress.set(withTiming(1, { duration: titleRevealMs(words.length), easing: Easing.linear }));
  }, [text, reduceMotion, progress, words.length]);

  return (
    <View accessible accessibilityRole="header" accessibilityLabel={text} style={[styles.row, align === 'left' && { justifyContent: 'flex-start' }]}>
      {words.map((word, i) => (
        <Word key={`${i}-${word}`} index={i} count={words.length} progress={progress} style={style} muted={words.length > 1 && i === words.length - 1}>
          {i < words.length - 1 ? `${word} ` : word}
        </Word>
      ))}
    </View>
  );
}

function Word({
  index,
  count,
  progress,
  style,
  muted,
  children,
}: {
  muted?: boolean;
  index: number;
  count: number;
  progress: SharedValue<number>;
  style?: StyleProp<TextStyle>;
  children: string;
}) {
  // This word's own 0→1 window inside the title's overall timeline.
  const total = titleRevealMs(count);
  const start = (index * WORD_STAGGER_MS) / total;
  const span = WORD_FADE_MS / total;
  const animated = useAnimatedStyle(() => {
    const raw = Math.min(1, Math.max(0, (progress.value - start) / span));
    const t = 1 - (1 - raw) ** 3; // ease-out: quick to show, soft to settle
    return { opacity: t, transform: [{ translateX: (1 - t) * -6 }] };
  });
  return (
    <Animated.View style={animated} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {/* design-new (orra): the last word of the title in grey, like the page titles. */}
      <ThemedText type="display" style={style} themeColor={muted ? 'textSecondary' : undefined}>
        {children}
      </ThemedText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignSelf: 'stretch', width: '100%' },
});
