import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Platform, StyleSheet, useColorScheme as useSystemColorScheme, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import Animated, {
  cancelAnimation,
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { LaunchBackground } from '@/constants/page-background';

/**
 * The launch screen, continued in JS.
 *
 * iOS shows the native splash (white or black with the FitLab logo, following
 * the system appearance: see the expo-splash-screen plugin in app.json) while
 * the JS bundle loads. This overlay is drawn pixel-for-pixel on top of it —
 * same background, same logo, same width, centred — so hiding the native
 * splash as soon as the overlay is laid out is invisible. From then on the
 * logo is ours: it stays for the whole loading time (auth, stores, consent),
 * breathes gently if loading runs long, and when the app is ready it lifts
 * away while the app underneath settles into place (see `useLaunchReveal`).
 *
 * The background is the app's own page colour (PageBackground), so the native
 * splash, this overlay and the first screen share one colour and the lift is
 * the only thing that moves.
 *
 * Web (the Home Screen bookmark) works differently, for smoothness: there is
 * no UI thread there, so Reanimated would animate on the JS thread exactly
 * while the app is busiest (first render, store syncs) — that is what made the
 * opening stutter. On the web the logo is the static element in +html.tsx and
 * the whole opening is plain CSS (opacity and transform only, which the
 * browser runs on the compositor even while JS is busy); this component only
 * adds the class that starts it, and draws nothing itself.
 *
 * The overlay follows the *system* appearance, not the in-app one, because
 * that is what the native splash can follow; the app underneath already uses
 * the in-app theme, so a forced light/dark theme simply shows through as the
 * overlay fades.
 */

const LOGO_LIGHT = require('@/assets/images/splash-logo.png');
const LOGO_DARK = require('@/assets/images/splash-logo-dark.png');

/** Must match `imageWidth` of the expo-splash-screen plugin in app.json. */
export const LAUNCH_LOGO_WIDTH = 180;
/** Aspect ratio of assets/images/splash-logo*.png (the trimmed wordmark). */
const LOGO_ASPECT = 1000 / 167;

/** Never shorter than this: a logo that flashes for 80 ms reads as a glitch, not as a brand moment. */
const MIN_VISIBLE_MS = 450;
/** Start breathing only when loading is genuinely slow, so a normal launch stays perfectly still. */
const BREATHE_AFTER_MS = 1100;

const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);
const EASE_IN_OUT = Easing.bezier(0.45, 0, 0.55, 1);

type Props = {
  /** True once the first real screen can render (auth known, stores hydrated, consent known). */
  ready: boolean;
  /** Drives the app's own entrance (0 → 1) so it settles in under the lifting logo. */
  onReveal: () => void;
};

const IS_WEB = Platform.OS === 'web';

export function LaunchOverlay(props: Props) {
  return IS_WEB ? <WebLaunch ready={props.ready} /> : <NativeLaunch {...props} />;
}

/** Starts the CSS opening of the static #launch element (see +html.tsx) and removes it once it has faded. */
function WebLaunch({ ready }: { ready: boolean }) {
  useEffect(() => {
    if (!ready) return;
    const el = document.getElementById('launch');
    if (!el) return;
    // Measured from page load, not from this mount: the static logo has been on screen since the first frame.
    const wait = Math.max(0, MIN_VISIBLE_MS - performance.now());
    let raf = 0;
    const t = setTimeout(() => {
      // Two frames: let the first screen actually paint under the logo before it lifts.
      raf = requestAnimationFrame(() => {
        raf = requestAnimationFrame(() => {
          el.classList.add('out');
          const remove = () => el.remove();
          el.addEventListener('transitionend', (e) => e.target === el && remove());
          setTimeout(remove, 1500); // in case transitionend never fires (tab in background)
        });
      });
    }, wait);
    return () => {
      clearTimeout(t);
      cancelAnimationFrame(raf);
    };
  }, [ready]);
  return null;
}

function NativeLaunch({ ready, onReveal }: Props) {
  const scheme = useSystemColorScheme();
  const dark = scheme === 'dark';
  const reduceMotion = useReducedMotion();

  const [gone, setGone] = useState(false);
  const mountedAt = useRef(0);
  const revealing = useRef(false);

  const backdrop = useSharedValue(1);
  const logoOpacity = useSharedValue(1);
  const logoScale = useSharedValue(1);

  useEffect(() => {
    mountedAt.current = Date.now();
  }, []);

  // Slow launch: a barely-there breath so the screen never looks frozen.
  useEffect(() => {
    if (ready || reduceMotion) return;
    const t = setTimeout(() => {
      if (revealing.current) return;
      logoOpacity.set(withRepeat(
        withSequence(withTiming(0.55, { duration: 900, easing: EASE_IN_OUT }), withTiming(1, { duration: 900, easing: EASE_IN_OUT })),
        -1,
      ));
    }, BREATHE_AFTER_MS);
    return () => clearTimeout(t);
  }, [ready, reduceMotion, logoOpacity]);

  useEffect(() => {
    if (!ready || revealing.current) return;
    const wait = Math.max(0, MIN_VISIBLE_MS - (Date.now() - mountedAt.current));
    const t = setTimeout(() => {
      // Two frames: let the first screen actually paint under the overlay before it lifts.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          revealing.current = true;
          cancelAnimation(logoOpacity);
          onReveal();
          const finish = () => setGone(true);
          if (reduceMotion) {
            logoOpacity.set(withTiming(0, { duration: 200 }));
            backdrop.set(withTiming(0, { duration: 260 }, (done) => done && runOnJS(finish)()));
            return;
          }
          // The logo gathers itself (a hair smaller), then grows softly as it dissolves…
          logoScale.set(withSequence(
            withTiming(0.96, { duration: 160, easing: EASE_IN_OUT }),
            withTiming(1.12, { duration: 420, easing: EASE_OUT }),
          ));
          logoOpacity.set(withSequence(withTiming(1, { duration: 140 }), withTiming(0, { duration: 340, easing: EASE_OUT })));
          // …and the background clears a beat later, uncovering the app.
          backdrop.set(withDelay(220, withTiming(0, { duration: 480, easing: EASE_OUT }, (done) => done && runOnJS(finish)())));
        }),
      );
    }, wait);
    return () => clearTimeout(t);
  }, [ready, reduceMotion, onReveal, backdrop, logoOpacity, logoScale]);

  const backdropStyle = useAnimatedStyle(() => ({ opacity: backdrop.value }));
  const logoStyle = useAnimatedStyle(() => ({ opacity: logoOpacity.value, transform: [{ scale: logoScale.value }] }));

  if (gone) return null;

  return (
    <View
      pointerEvents={ready ? 'none' : 'auto'}
      style={StyleSheet.absoluteFill}
      // Our copy of the splash is on screen: the native one can go, nobody will see the swap.
      onLayout={() => SplashScreen.hide()}
      accessible
      accessibilityLabel="FitLab"
    >
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: dark ? LaunchBackground.dark : LaunchBackground.light }, backdropStyle]} />
      <View style={styles.center} pointerEvents="none">
        <Animated.View style={logoStyle}>
          <Image
            source={dark ? LOGO_DARK : LOGO_LIGHT}
            style={{ width: LAUNCH_LOGO_WIDTH, height: LAUNCH_LOGO_WIDTH / LOGO_ASPECT }}
            resizeMode="contain"
          />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
});

/**
 * The app's side of the reveal: a scale and opacity that start a touch small
 * and dim, and settle to rest as the launch overlay lifts away. Apply
 * `style` to the view that wraps the navigator, and pass `reveal` to the
 * overlay's `onReveal`.
 */
export function useLaunchReveal() {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(IS_WEB ? 1 : 0);

  const reveal = useCallback(() => {
    if (IS_WEB) return;
    progress.set(withDelay(reduceMotion ? 0 : 180, withTiming(1, { duration: reduceMotion ? 1 : 620, easing: EASE_OUT })));
  }, [reduceMotion, progress]);

  // Native only. On the web a transform on the root would make the whole app one huge layer to re-composite every
  // frame, and (even at scale 1) turn every position:fixed sheet into one positioned against the root instead of the
  // screen — so there the app simply sits still under the CSS opening.
  const style = useAnimatedStyle(() =>
    IS_WEB
      ? {}
      : {
          opacity: 0.6 + 0.4 * progress.value,
          transform: [{ scale: 0.965 + 0.035 * progress.value }],
        },
  );

  return { style, reveal };
}
