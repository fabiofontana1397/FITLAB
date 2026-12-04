import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { BrandMark } from '@/components/ui/brand-mark';
import { useTheme } from '@/hooks/use-theme';

/**
 * The step from the questionnaire into the real app: the page clears to the background, the FitLab mark lands in the
 * middle while a thin ring draws around it and "Build your best" settles underneath; the app is swapped in behind it
 * (`onCovered`), then the mark rushes towards the viewer and the background dissolves, uncovering Home.
 *
 * Mounted once at the root (_layout.tsx), so it stays on screen across the navigation; started with `playWelcome`.
 */

let listener: ((onCovered: () => void) => void) | null = null;

/** Starts the transition; `onCovered` runs once the screen is fully covered (navigate there). */
export function playWelcome(onCovered: () => void) {
  if (listener) listener(onCovered);
  else onCovered();
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const RING = 148;
const STROKE = 2;
const R = (RING - STROKE) / 2;
const C = 2 * Math.PI * R;
const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);
const EASE_IN = Easing.bezier(0.55, 0, 0.75, 0.2);

/** Covered after this long (the app is swapped in underneath), revealed after REVEAL_AT. */
const COVERED_AT = 900;
const REVEAL_AT = 1750;

export function WelcomeTransition() {
  const theme = useTheme();
  const reduce = useReducedMotion();
  const [active, setActive] = useState(false);

  const backdrop = useSharedValue(0);
  const mark = useSharedValue(0);
  const zoom = useSharedValue(1);
  const ring = useSharedValue(0);
  const ringFade = useSharedValue(1);
  const tag = useSharedValue(0);

  useEffect(() => {
    listener = (onCovered) => {
      setActive(true);
      backdrop.set(0);
      mark.set(0);
      zoom.set(1);
      ring.set(0);
      ringFade.set(1);
      tag.set(0);
      const end = () => setActive(false);
      if (reduce) {
        backdrop.set(withTiming(1, { duration: 200 }));
        mark.set(withTiming(1, { duration: 200 }));
        setTimeout(onCovered, 260);
        setTimeout(() => {
          backdrop.set(withTiming(0, { duration: 300 }, (done) => done && runOnJS(end)()));
          mark.set(withTiming(0, { duration: 200 }));
        }, 900);
        return;
      }
      backdrop.set(withTiming(1, { duration: 280, easing: EASE_OUT }));
      mark.set(withDelay(160, withSpring(1, { damping: 14, stiffness: 130 })));
      ring.set(withDelay(260, withTiming(1, { duration: 900, easing: Easing.bezier(0.4, 0, 0.2, 1) })));
      tag.set(withDelay(620, withTiming(1, { duration: 420, easing: EASE_OUT })));
      setTimeout(onCovered, COVERED_AT);
      setTimeout(() => {
        // the reveal: ring and tagline go first, the mark rushes forward, the page dissolves behind it
        ringFade.set(withTiming(0, { duration: 180 }));
        tag.set(withTiming(0, { duration: 180 }));
        zoom.set(withSequence(withTiming(0.92, { duration: 150, easing: EASE_OUT }), withTiming(14, { duration: 520, easing: EASE_IN })));
        mark.set(withDelay(240, withTiming(0, { duration: 240 })));
        backdrop.set(withDelay(300, withTiming(0, { duration: 420, easing: EASE_OUT }, (done) => done && runOnJS(end)())));
      }, REVEAL_AT);
    };
    return () => {
      listener = null;
    };
  }, [reduce, backdrop, mark, zoom, ring, ringFade, tag]);

  const backdropStyle = useAnimatedStyle(() => ({ opacity: backdrop.get() }));
  const markStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, mark.get() * 1.3), transform: [{ scale: (0.72 + 0.28 * Math.min(1, mark.get())) * zoom.get() }] }));
  const ringStyle = useAnimatedStyle(() => ({ opacity: ringFade.get() * Math.min(1, mark.get() * 2) }));
  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: C * (1 - ring.get()) }));
  const tagStyle = useAnimatedStyle(() => ({ opacity: tag.get(), transform: [{ translateY: (1 - tag.get()) * 6 }] }));

  if (!active) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="auto" accessible accessibilityLabel="FitLab">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: theme.background }, backdropStyle]} />
      <View style={styles.center} pointerEvents="none">
        <View style={styles.stage}>
          <Animated.View style={[StyleSheet.absoluteFill, ringStyle]}>
            <Svg width={RING} height={RING}>
              <AnimatedCircle
                cx={RING / 2}
                cy={RING / 2}
                r={R}
                stroke={theme.text}
                strokeOpacity={0.9}
                strokeWidth={STROKE}
                fill="none"
                strokeLinecap="round"
                strokeDasharray={[C, C]}
                animatedProps={ringProps}
                transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
              />
            </Svg>
          </Animated.View>
          <Animated.View style={markStyle}>
            <BrandMark height={52} color={theme.text} />
          </Animated.View>
        </View>
        <Animated.View style={[styles.tagline, tagStyle]}>
          <ThemedText type="smallBold" themeColor="textSecondary" style={styles.tagText}>
            BUILD YOUR BEST
          </ThemedText>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  stage: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center' },
  tagline: { position: 'absolute', top: '50%', marginTop: RING / 2 + 22 },
  tagText: { letterSpacing: 3 },
});
