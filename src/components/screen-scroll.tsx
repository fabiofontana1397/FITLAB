import { createContext } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Children, forwardRef, isValidElement, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions, type ScrollView, type ScrollViewProps, type ScrollViewInstance } from 'react-native';
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useModePageState } from '@/components/mode-pages';
import { useIsSelectedTab } from '@/hooks/use-is-selected-tab';
import { FadeLayer } from '@/components/motion/fade-chain';
import { Reveal, ScrollRevealContext } from '@/components/motion/reveal';
import { TimingScreen } from '@/constants/motion';
import { ScrollDefaults } from '@/constants/scroll';
import { BottomTabInset, Layout, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// Scroll distance over which the top-edge fade comes in.
const TOP_FADE_SCROLL = 24;
/** With a fixed `header`: the height of the fade under it. */
export const HEADER_FADE_HEIGHT = 18;
/** Gradient hero: extra height above the shrinking box, in its top colour, for pulling the page down past the top. */
const SLAB_EXTRA = 800;
/** Gradient hero: the last stretch of the shrink (px) over which the pinned strip's content fades in. */
const SHRINK_CONTENT_FADE = 44;
/**
 * Gradient hero on the web: the page paints the hero's gradient itself, inside the scrolled content. Safari scrolls
 * on its own thread and sends scroll events late, so a box that follows the scroll from JS lags a frame or more behind
 * the content and the green slides out of step with it. The pinned strip then sits still and only fades in.
 */
export const HERO_PAINTS_ITSELF = Platform.OS === 'web';
/** …and the list's own top padding in that mode (the header already ends with its margin). */
export const HEADER_LIST_TOP = 4;

function hexRgb(hex: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** The page's grey wash (the gradient behind a light screen) at `t` (0 top … 1 bottom) of the screen, as hex, so a fade drawn over it matches exactly. */
export function washColorAt(top: string, middle: string, bottom: string, t: number): string {
  const stops: [number, string][] = [[0, top], [0.45, middle], [1, bottom]];
  const x = Math.min(1, Math.max(0, t));
  for (let i = 1; i < stops.length; i++) {
    if (x <= stops[i][0]) {
      const a = hexRgb(stops[i - 1][1]);
      const b = hexRgb(stops[i][1]);
      if (!a || !b) return middle;
      const k = (x - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]);
      return `#${[0, 1, 2].map((c) => Math.round(a[c] + (b[c] - a[c]) * k).toString(16).padStart(2, '0')).join('')}`;
    }
  }
  return bottom;
}

export const ScreenScroll = forwardRef<ScrollViewInstance, ScreenScrollProps>(function ScreenScroll(
  { children, contentContainerStyle, reveal = false, header, topSurface, topSurfaceGradient, heroHeight, pinned, pinnedProgress, scrollOffset, onLayout, enterOnMount: enterOnMountProp, active: activeProp, ...rest },
  ref
) {
  // Behind a switch (ModePages) the page's state comes from there, so the page itself is never redrawn by a switch.
  const pageState = useModePageState();
  const enterOnMount = enterOnMountProp ?? pageState?.enterOnMount ?? false;
  const active = activeProp ?? pageState?.active ?? true;
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const isFocused = useIsSelectedTab();
  const isLight = theme.tabBarBlur === 'light';

  const scrollY = useSharedValue(0);
  const viewportHeight = useSharedValue(windowHeight);
  const mountedAt = useRef(0);
  const focusProgress = useSharedValue(enterOnMount && !reduceMotion ? 0 : 1);
  const hasBeenFocused = useRef(false);

  useEffect(() => {
    mountedAt.current = Date.now();
    // A page swapped in by a selector settles in like a tab coming back: the header stays still, the content fades up.
    if (enterOnMount && !reduceMotion) focusProgress.value = withTiming(1, TimingScreen);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A page kept mounted behind a switch (ModePages) coming back into view: the same settle as a page swapped in.
  const wasActive = useRef(active);
  useEffect(() => {
    if (active && !wasActive.current && !reduceMotion) {
      focusProgress.value = 0;
      focusProgress.value = withTiming(1, TimingScreen);
    }
    wasActive.current = active;
  }, [active, reduceMotion, focusProgress]);

  // Coming back to an already-open tab: a short settle of the whole page, so
  // switching tabs reads as a transition rather than a hard cut. The very
  // first focus is left to the per-section Reveals.
  useEffect(() => {
    if (!isFocused) return;
    if (hasBeenFocused.current && !reduceMotion) {
      focusProgress.value = 0;
      focusProgress.value = withTiming(1, TimingScreen);
    }
    hasBeenFocused.current = true;
  }, [isFocused, reduceMotion, focusProgress]);

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
    if (scrollOffset) scrollOffset.value = e.contentOffset.y;
  });

  // With a gradient hero (see `topSurfaceGradient`) the strip's progress comes from the box itself: its content
  // fades in over the last stretch of the shrink, once the hero's own content has gone, so the two never overlap.
  const noHeroHeight = useSharedValue(0);
  const heroH = heroHeight ?? noHeroHeight;
  const shrink = Boolean(topSurfaceGradient && heroHeight && pinned && header);
  const pinnedHeight = useSharedValue(120);
  const shrinkP = useDerivedValue(() => {
    if (HERO_PAINTS_ITSELF) {
      // Web: the strip (box and content together) comes in on a short fade of its own once the hero's bottom reaches
      // it, instead of following the late scroll events frame by frame.
      const on = heroH.value > 0 && heroH.value - scrollY.value <= pinnedHeight.value + 0.5;
      return withTiming(on ? 1 : 0, { duration: 180 });
    }
    return heroH.value > 0 ? interpolate(heroH.value - scrollY.value, [pinnedHeight.value + SHRINK_CONTENT_FADE, pinnedHeight.value], [0, 1], 'clamp') : 0;
  });

  // The pinned strip under the header: shown by the screen's own 0→1 progress; it only takes touches once visible.
  const noPinnedProgress = useSharedValue(0);
  const pinnedP = shrink ? shrinkP : (pinnedProgress ?? noPinnedProgress);
  const [pinnedActive, setPinnedActive] = useState(false);
  useAnimatedReaction(
    () => pinnedP.value > 0.5,
    (active, previous) => {
      if (active !== previous) runOnJS(setPinnedActive)(active);
    }
  );
  // On a coloured top surface the strip is a solid slab that slides out from under the header (never a see-through
  // ghost), following the scroll frame by frame; only its content fades in, in the second half of the slide.
  const surfaceSlideStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -(1 - pinnedP.value) * (pinnedHeight.value + 24) }],
  }));
  const surfaceContentOpacity = useDerivedValue(() => (shrink ? pinnedP.value : interpolate(pinnedP.value, [0.45, 1], [0, 1], 'clamp')));
  const surfaceContentStyle = useAnimatedStyle(() => ({ opacity: surfaceContentOpacity.value }));

  // With a gradient hero the box itself shrinks instead: one slab under the header whose bottom edge follows the
  // hero's bottom as it scrolls up and stops at the pinned strip's height, with the whole gradient squeezed into it.
  // The copy behind the list paints the hero (the hero draws no background of its own); the copy in front takes
  // over at the very frame it stops shrinking, so the cards scrolling on pass under it. Same size, same gradient:
  // the switch is invisible.
  // Only transforms move per frame (no height, so no layout pass while scrolling): the slab is a fixed-size frame
  // with the rounded bottom, slid up so its bottom edge sits at the box's current height, and the gradient inside
  // is scaled vertically from that bottom edge. Above the gradient the frame carries the top colour, which is what
  // shows if the page is pulled down past the top.
  const slabTransform = (): { opacity?: number; transform: ({ translateY: number } | { scaleY: number })[] } => {
    'worklet';
    const H = heroH.value;
    if (H <= 0) return { transform: [{ translateY: -(SLAB_EXTRA + 2000) }] };
    const h = HERO_PAINTS_ITSELF ? pinnedHeight.value : Math.max(H - scrollY.value, pinnedHeight.value);
    return { transform: [{ translateY: h - (H + SLAB_EXTRA) }] };
  };
  const slabGradientStyle = useAnimatedStyle(() => {
    const H = heroH.value;
    // On the web the strip shows the hero's own bottom, unsqueezed: the same pixels the hero had there.
    if (HERO_PAINTS_ITSELF) return { height: H, transform: [{ translateY: 0 }, { scaleY: 1 }] };
    const h = H > 0 ? Math.max(H - scrollY.value, pinnedHeight.value) : 0;
    const k = H > 0 ? h / H : 1;
    return { height: H, transform: [{ translateY: (H * (1 - k)) / 2 }, { scaleY: k }] };
  });
  const slabFrameStyle = useAnimatedStyle(() => ({ height: heroH.value + SLAB_EXTRA, ...slabTransform() }));
  const frontSlabStyle = useAnimatedStyle(() => ({
    height: heroH.value + SLAB_EXTRA,
    ...slabTransform(),
    opacity: HERO_PAINTS_ITSELF ? shrinkP.value : heroH.value > 0 && heroH.value - scrollY.value <= pinnedHeight.value + 0.5 ? 1 : 0,
  }));
  // Stopping half-way through the shrink settles to the nearer end (full box or strip), like iOS's large titles.
  const [collapseAt, setCollapseAt] = useState(0);
  useAnimatedReaction(
    () => (shrink && heroH.value > 0 ? Math.round(heroH.value - pinnedHeight.value) : 0),
    (v, prev) => {
      if (v !== prev) runOnJS(setCollapseAt)(v);
    }
  );
  const pinnedStyle = useAnimatedStyle(() => ({
    opacity: pinnedP.value,
    transform: [{ translateY: reduceMotion ? 0 : (1 - pinnedP.value) * -10 }],
  }));

  // A short while after the scrolling stops the sections check themselves against where they really are, so one
  // that got out of step (a missed scroll event, an interrupted animation, a stale measure) is put right.
  const settle = useSharedValue(0);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bumpSettle = useCallback(() => {
    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => {
      settle.value = settle.value + 1;
    }, 220);
  }, [settle]);
  useEffect(() => () => {
    if (settleTimer.current) clearTimeout(settleTimer.current);
  }, []);
  useAnimatedReaction(
    () => scrollY.value,
    (y, previous) => {
      if (previous != null && y !== previous) runOnJS(bumpSettle)();
    }
  );

  const revealContext = useMemo(() => ({ scrollY, viewportHeight, mountedAt, settle }), [scrollY, viewportHeight, settle]);

  const focusOpacity = useDerivedValue(() => interpolate(focusProgress.value, [0, 1], [0.35, 1]));
  const focusStyle = useAnimatedStyle(() => ({
    opacity: focusOpacity.value,
    transform: [{ translateY: (1 - focusProgress.value) * 8 }],
  }));

  const topFadeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, TOP_FADE_SCROLL], [0, 1], 'clamp'),
  }));

  // `reveal` wraps each top-level section in its own Reveal so they enter one
  // after another. Only for screens laid out with `gap: 0` (spacing on the
  // sections themselves): a section that renders nothing still gets a wrapper,
  // which a non-zero gap would count as an extra row.
  const content = reveal
    ? Children.toArray(children).map((child, i) => (
        <Reveal key={isValidElement(child) && child.key != null ? child.key : i} index={i}>
          {child}
        </Reveal>
      ))
    : children;

  // The fade blends into the wash's own top colour, not a differently-tinted band.
  const topFadeColor = isLight ? theme.washTop : theme.background;

  // With a fixed header the list scrolls in the region below it and dissolves
  // under it: the fade sits at the region's top, in the wash's colour at that height.
  const [rootHeight, setRootHeight] = useState(0);
  const [regionTop, setRegionTop] = useState(0);
  const headerFadeColor = isLight && rootHeight > 0 ? washColorAt(theme.washTop, theme.background, theme.washBottom, regionTop / rootHeight) : theme.background;

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]} onLayout={header ? (e) => setRootHeight(e.nativeEvent.layout.height) : undefined}>
      {/* Soft top-to-bottom grey wash behind every light screen. */}
      {isLight ? (
        <LinearGradient
          colors={[theme.washTop, theme.background, theme.washBottom]}
          locations={[0, 0.45, 1]}
          style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}
        />
      ) : null}
      {header ? (
        <View style={[styles.fixedHeader, topSurface ? { backgroundColor: topSurface, zIndex: 2 } : null, { paddingTop: insets.top + Platform.select({ web: Spacing.five, default: Spacing.two }) }]}>
          <View style={styles.headerInner}>
            <HeaderScrollContext.Provider value={scrollY}>{header}</HeaderScrollContext.Provider>
          </View>
        </View>
      ) : null}
      <View style={[styles.region, topSurface ? styles.regionClipped : null]} onLayout={header ? (e) => setRegionTop(e.nativeEvent.layout.y) : undefined}>
      {shrink && topSurfaceGradient && !HERO_PAINTS_ITSELF ? (
        <Animated.View style={[styles.slab, { backgroundColor: topSurfaceGradient.colors[0], pointerEvents: 'none' }, slabFrameStyle]}>
          <Animated.View style={[styles.slabGradient, slabGradientStyle]}>
            <LinearGradient colors={topSurfaceGradient.colors} locations={topSurfaceGradient.locations} style={StyleSheet.absoluteFill} />
          </Animated.View>
        </Animated.View>
      ) : null}
      <ScrollRevealContext.Provider value={revealContext}>
        <Animated.ScrollView
          ref={ref}
          testID="screen-scroll"
          style={styles.scrollView}
          contentContainerStyle={{ flexGrow: 1, alignItems: 'center' }}
          {...ScrollDefaults}
          {...(shrink && collapseAt > 0 ? { snapToOffsets: [0, collapseAt], snapToEnd: false } : null)}
          {...rest}
          onScroll={onScroll}
          onLayout={(e) => {
            viewportHeight.value = e.nativeEvent.layout.height;
            onLayout?.(e);
          }}>
          <Animated.View
            style={[
              styles.inner,
              {
                paddingTop: header ? HEADER_LIST_TOP : insets.top + Platform.select({ web: Spacing.five, default: Spacing.two }),
                paddingBottom: BottomTabInset + Spacing.six,
              },
              contentContainerStyle,
              focusStyle,
            ]}>
            <FadeLayer opacity={focusOpacity}>{content}</FadeLayer>
          </Animated.View>
        </Animated.ScrollView>
      </ScrollRevealContext.Provider>
      {/* Content scrolling up dissolves under the fixed header (or, without
          one, under the status bar / top edge) instead of being sliced off
          by it; invisible while at the top. */}
      {header && !topSurface ? (
        <Animated.View testID="screen-top-fade" style={[styles.topFade, { height: HEADER_FADE_HEIGHT, pointerEvents: 'none' }, topFadeStyle]}>
          <LinearGradient colors={[headerFadeColor, `${headerFadeColor}00`]} style={StyleSheet.absoluteFill} />
        </Animated.View>
      ) : null}
      {shrink && topSurfaceGradient ? (
        <>
          <Animated.View style={[styles.slab, { backgroundColor: topSurfaceGradient.colors[0], pointerEvents: 'none' }, frontSlabStyle]}>
            <Animated.View style={[styles.slabGradient, slabGradientStyle]}>
              <LinearGradient colors={topSurfaceGradient.colors} locations={topSurfaceGradient.locations} style={StyleSheet.absoluteFill} />
            </Animated.View>
          </Animated.View>
          <Animated.View
            testID="screen-pinned"
            style={[styles.pinned, styles.pinnedInner, styles.pinnedInnerSurface, { pointerEvents: pinnedActive ? 'box-none' : 'none' }, surfaceContentStyle]}
            onLayout={(e) => {
              pinnedHeight.value = e.nativeEvent.layout.height;
            }}>
            <FadeLayer opacity={surfaceContentOpacity}>{pinned}</FadeLayer>
          </Animated.View>
        </>
      ) : null}
      {header && pinned && topSurface && !shrink ? (
        <Animated.View testID="screen-pinned" style={[styles.pinned, { pointerEvents: pinnedActive ? 'box-none' : 'none' }, surfaceSlideStyle]}>
          <View
            style={[styles.pinnedSurface, { backgroundColor: topSurface }]}
            onLayout={(e) => {
              pinnedHeight.value = e.nativeEvent.layout.height;
            }}>
            <Animated.View style={[styles.pinnedInner, styles.pinnedInnerSurface, surfaceContentStyle]}>
              <FadeLayer opacity={surfaceContentOpacity}>{pinned}</FadeLayer>
            </Animated.View>
          </View>
        </Animated.View>
      ) : null}
      {header && pinned && !topSurface ? (
        <Animated.View testID="screen-pinned" style={[styles.pinned, { pointerEvents: pinnedActive ? 'box-none' : 'none' }, pinnedStyle]}>
          <View style={{ backgroundColor: headerFadeColor }}>
            <View style={styles.pinnedInner}>
              <FadeLayer opacity={pinnedP}>{pinned}</FadeLayer>
            </View>
          </View>
          <LinearGradient colors={[headerFadeColor, `${headerFadeColor}00`]} style={{ height: HEADER_FADE_HEIGHT, pointerEvents: 'none' }} />
        </Animated.View>
      ) : null}
      </View>
      {header ? null : (
        <Animated.View style={[styles.topFade, { height: insets.top + 28, pointerEvents: 'none' }, topFadeStyle]}>
          <LinearGradient colors={[topFadeColor, `${topFadeColor}00`]} locations={[0.35, 1]} style={StyleSheet.absoluteFill} />
        </Animated.View>
      )}
    </View>
  );
});

type ScreenScrollProps = ScrollViewProps & {
  /** Pinned above the list, which scrolls (and fades out) under it: the page's top bar. */
  header?: ReactNode;
  /** Stagger the top-level sections in on first paint and reveal the ones
   * below the fold as they scroll into view (see the note on `content`). */
  reveal?: boolean;
  /** A solid colour behind the fixed header (status bar included), for a page whose first section is a full-width
   * hero of the same colour: the hero slides under the header seamlessly, and the pinned strip comes out of it in
   * that colour with rounded bottom corners. The page draws the hero itself. */
  topSurface?: string;
  /** With `topSurface`, `heroHeight` and `pinned`: the hero's background as a vertical gradient that the page no
   * longer draws itself. It shrinks with the scroll down to the pinned strip, squeezing the gradient, so the strip
   * reads as the same box getting smaller rather than a second one sliding out. */
  topSurfaceGradient?: { colors: readonly [string, string, ...string[]]; locations?: readonly [number, number, ...number[]] };
  /** The hero's height (first section, starting at the top of the list), measured by the page. */
  heroHeight?: SharedValue<number>;
  /** With a `header`: a strip pinned right under it (e.g. a compact summary of a box that has scrolled away),
   * shown as `pinnedProgress` goes 0→1. */
  pinned?: ReactNode;
  pinnedProgress?: SharedValue<number>;
  /** Mirrors the list's vertical scroll offset, for screens that react to it. */
  scrollOffset?: SharedValue<number>;
  /** The page replaces another one behind a selector (Scheda / Allenamento veloce…): its content fades up on mount. */
  enterOnMount?: boolean;
  /** False while the page is kept mounted but hidden behind a switch (ModePages): it settles in again when shown. */
  active?: boolean;
};

/** design-new: the page's scroll offset, handed to its fixed header so the big title folds away as the page scrolls. */
export const HeaderScrollContext = createContext<SharedValue<number> | null>(null);

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  fixedHeader: {
    alignItems: 'center',
  },
  headerInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    paddingHorizontal: Layout.screenGutter,
  },
  region: {
    flex: 1,
  },
  regionClipped: {
    overflow: 'hidden',
  },
  pinnedSurface: {
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  pinnedInnerSurface: {
    paddingTop: 2,
    paddingBottom: 14,
  },
  inner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    paddingHorizontal: Layout.screenGutter,
    gap: Layout.sectionGap,
  },
  slab: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  slabGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  pinned: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  pinnedInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Layout.screenGutter,
    paddingTop: HEADER_LIST_TOP,
  },
  topFade: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
});
