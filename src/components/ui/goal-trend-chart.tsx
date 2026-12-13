import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent, type ScrollViewInstance} from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { AppText as Text } from '@/components/ui/app-text';
import { HorizontalScrollDefaults } from '@/constants/scroll';
import { useTheme } from '@/hooks/use-theme';
import { addDaysISO, formatDayRange } from '@/lib/mock/dates';
import { hapticSelection } from '@/lib/haptics';
import { appLocale } from '@/lib/i18n/locale';

/** One axis slot (a day/week/month depending on the series).
 * `value` is null when nothing was logged for that slot: the line runs straight through it to the nearest real points
 * on either side. `date` is the slot's real calendar date, used for the period caption and the scrub tooltip. */
export type WeightPoint = {
  xLabel: string;
  value: number | null;
  date: string;
  /** When any point sets this, exactly the points with `tick: true` get an x-axis label (otherwise a few evenly spaced). */
  tick?: boolean;
};

export type GoalTrendChartProps = {
  points: WeightPoint[];
  /** Goal weight; null/undefined = the person has none: no reference line. */
  target?: number | null;
  /** Whether each point is a single day, a week (its Monday) or a whole month: changes the caption and popup wording. */
  dateGranularity: 'day' | 'week' | 'month';
  width?: number;
  height?: number;
  /** How many points fit the visible width; older ones are reached by scrolling left. */
  visibleCount?: number;
  color: string;
  targetColor: string;
  axisColor: string;
  gridColor: string;
};

const GUTTER_WIDTH = 34;
const INSET_X = 10;
const PADDING_TOP = 22;
const PADDING_BOTTOM = 24;
const Y_TICK_COUNT = 3;
const X_LABEL_COUNT = 5;
const CAPTION_HEIGHT = 18;
const TIP_WIDTH = 124;
const TIP_HEIGHT = 50;
/** Gap between the popup and the selected dot. */
const TIP_GAP = 14;
/** How far the popup may rise above the plot into the card's top padding. */
const TIP_OVERFLOW_TOP = 10;

type XY = { x: number; y: number; value: number; i: number };

/** Smooth line through the points (monotone cubic: it never overshoots above or below the real values). */
function smoothPath(pts: XY[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  const n = pts.length;
  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(pts[i + 1].x - pts[i].x);
    slope.push((pts[i + 1].y - pts[i].y) / (dx[i] || 1));
  }
  const m: number[] = [slope[0]];
  for (let i = 1; i < n - 1; i++) m.push(slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2);
  m.push(slope[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (slope[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / slope[i];
    const b = m[i + 1] / slope[i];
    const h = a * a + b * b;
    if (h > 9) {
      const t = 3 / Math.sqrt(h);
      m[i] = t * a * slope[i];
      m[i + 1] = t * b * slope[i];
    }
  }
  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < n - 1; i++) {
    const c1x = pts[i].x + dx[i] / 3;
    const c1y = pts[i].y + (m[i] * dx[i]) / 3;
    const c2x = pts[i + 1].x - dx[i] / 3;
    const c2y = pts[i + 1].y - (m[i + 1] * dx[i]) / 3;
    d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)} ${c2x.toFixed(2)} ${c2y.toFixed(2)} ${pts[i + 1].x.toFixed(2)} ${pts[i + 1].y.toFixed(2)}`;
  }
  return d;
}

/** `visibleCount` points fit the visible width; with more points the plot grows wider and scrolls sideways. */
function buildChart(points: WeightPoint[], target: number | null | undefined, plotWidth: number, height: number, visibleCount: number) {
  const values = points.map((p) => p.value).filter((v): v is number => v != null);
  if (points.length === 0 || plotWidth <= 0) return null;

  const rawValues = target != null ? [...values, target] : values.length > 0 ? values : [70];
  const rawMin = Math.min(...rawValues);
  const rawMax = Math.max(...rawValues);
  // Headroom so the line and the last value's label never touch the edges; with no data, a fixed envelope.
  const pad = values.length === 0 ? 3 : Math.max((rawMax - rawMin) * 0.18, 0.6);
  const min = rawMin - pad;
  const max = rawMax + pad;
  const range = max - min || 1;

  const innerWidth = plotWidth - INSET_X * 2;
  const scrolls = points.length > visibleCount;
  const spacing = points.length <= 1 ? 0 : scrolls ? innerWidth / (visibleCount - 1) : innerWidth / (points.length - 1);
  const contentWidth = scrolls ? INSET_X * 2 + (points.length - 1) * spacing : plotWidth;
  const plotHeight = height - PADDING_TOP - PADDING_BOTTOM;
  const toX = (i: number) => (points.length === 1 ? plotWidth / 2 : INSET_X + i * spacing);
  const toY = (v: number) => PADDING_TOP + plotHeight * (1 - (v - min) / range);

  const xy = points.map((p, i) => (p.value == null ? null : { x: toX(i), y: toY(p.value), value: p.value, i })).filter((p): p is XY => p != null);
  const line = smoothPath(xy);
  const baseY = height - PADDING_BOTTOM;
  const area = xy.length > 1 ? `${line} L ${xy[xy.length - 1].x.toFixed(2)} ${baseY} L ${xy[0].x.toFixed(2)} ${baseY} Z` : '';

  // Evenly spaced day labels, counted back from the latest point so it is always labelled.
  const windowCount = Math.min(points.length, visibleCount);
  const step = Math.max(1, Math.ceil((windowCount - 1) / (X_LABEL_COUNT - 1)));
  const xIdx: number[] = [];
  if (points.some((p) => p.tick != null)) {
    points.forEach((p, i) => {
      if (p.tick) xIdx.push(i);
    });
  } else {
    for (let i = points.length - 1; i >= 0; i -= step) xIdx.push(i);
    if (!scrolls && xIdx[xIdx.length - 1] !== 0) {
      if (xIdx[xIdx.length - 1] < step / 2) xIdx.pop();
      xIdx.push(0);
    }
  }
  const xTicks = xIdx.map((i) => ({ x: toX(i), label: points[i].xLabel }));
  const yTicks = Array.from({ length: Y_TICK_COUNT }, (_, i) => {
    const v = min + pad * 0.5 + ((range - pad) * i) / (Y_TICK_COUNT - 1);
    return { y: toY(v), label: v.toFixed(1).replace('.', ',') };
  });

  return { xy, line, area, baseY, toX, spacing, contentWidth, scrolls, targetY: target != null ? toY(target) : null, xTicks, yTicks };
}

/** "mar 27 ott" / "sett. 24 nov" / "nov 2026". */
function tipDate(iso: string, granularity: 'day' | 'week' | 'month') {
  const d = new Date(iso);
  if (granularity === 'month') return d.toLocaleDateString(appLocale(), { month: 'short', year: 'numeric' });
  if (granularity === 'week') return `sett. ${d.toLocaleDateString(appLocale(), { day: 'numeric', month: 'short' })}`;
  return d.toLocaleDateString(appLocale(), { weekday: 'short', day: 'numeric', month: 'short' });
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "Gennaio - Giugno 2026" / "Settembre 2026". */
function formatMonthRange(startISO: string, endISO: string) {
  const start = new Date(startISO);
  const end = new Date(endISO);
  const month = (d: Date) => capitalize(d.toLocaleDateString(appLocale(), { month: 'long' }));
  if (start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth()) return `${month(start)} ${start.getFullYear()}`;
  if (start.getFullYear() === end.getFullYear()) return `${month(start)} - ${month(end)} ${start.getFullYear()}`;
  return `${month(start)} ${start.getFullYear()} - ${month(end)} ${end.getFullYear()}`;
}

/** Weight trend in the Health/Stocks look: a smooth line over a soft gradient, three hairline dashed gridlines, a few day
 * labels, the goal as a dashed line with its pill, and the latest weigh-in highlighted with a halo and its value.
 * The last `visibleCount` points fill the card; older weigh-ins are reached by scrolling the plot to the left (it opens
 * on the most recent ones). A tap on the plot pins the nearest weigh-in's value in a popup, which stays until the same
 * point is tapped again. Labels are RN Text over the SVG (SVG text baselines differ between web, iOS and Android). */
export function GoalTrendChart({ points, target, dateGranularity, width, height = 200, visibleCount = 14, color, targetColor, axisColor, gridColor }: GoalTrendChartProps) {
  const theme = useTheme();
  const [measuredWidth, setMeasuredWidth] = useState(width ?? 0);
  const containerWidth = width ?? measuredWidth;
  const plotWidth = Math.max(containerWidth - GUTTER_WIDTH, 0);
  const windowSize = Math.max(visibleCount, 2);

  const chart = useMemo(() => buildChart(points, target, plotWidth, height, windowSize), [points, target, plotWidth, height, windowSize]);

  // Only a real change in width is committed, so sub-pixel onLayout jitter on web cannot loop.
  const lastWidth = useRef<number | null>(null);
  const onLayout = (e: LayoutChangeEvent) => {
    if (width != null) return;
    const w = e.nativeEvent.layout.width;
    if (lastWidth.current != null && Math.abs(w - lastWidth.current) < 1) return;
    lastWidth.current = w;
    setMeasuredWidth(w);
  };

  // Opens on the latest weigh-ins: scrolled to the far right once, and again whenever the series grows or the zoom
  // (how many points fit the width) changes.
  const scrollRef = useRef<ScrollViewInstance>(null);
  const shownKey = useRef('');
  const onContentSizeChange = () => {
    const key = `${points.length}:${windowSize}`;
    if (shownKey.current === key) return;
    shownKey.current = key;
    setVisibleRange(null);
    scrollRef.current?.scrollToEnd({ animated: false });
  };

  // Which points are on screen, for the period caption under the plot.
  const [visibleRange, setVisibleRange] = useState<[number, number] | null>(null);
  // Horizontal scroll offset: the popup lives outside the ScrollView (so it is never clipped) and follows the plot with it.
  const [scrollX, setScrollX] = useState(0);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offset = e.nativeEvent.contentOffset.x;
    setScrollX((prev) => (Math.abs(prev - offset) < 0.5 ? prev : offset));
    if (!chart || !chart.scrolls || chart.spacing <= 0) return;
    const from = Math.max(0, Math.ceil((offset - INSET_X) / chart.spacing - 0.01));
    const to = Math.min(points.length - 1, Math.floor((offset + plotWidth - INSET_X) / chart.spacing + 0.01));
    setVisibleRange((prev) => (prev && prev[0] === from && prev[1] === to ? prev : [from, to]));
  };

  // Tap to pin the nearest weigh-in; tapping it again hides the popup. A drag scrolls the plot and never selects.
  // Kept as the point's date, so a pinned popup survives new weigh-ins and vanishes if its own one is deleted.
  const [activeDate, setActiveDate] = useState<string | null>(null);
  const activeIdx = activeDate != null ? points.findIndex((p) => p.date === activeDate) : -1;
  const active = activeIdx >= 0 ? activeIdx : null;
  const onTap = (e: GestureResponderEvent) => {
    if (!chart || chart.xy.length === 0) return;
    const x = e.nativeEvent.locationX;
    let best = chart.xy[0];
    for (const p of chart.xy) if (Math.abs(p.x - x) < Math.abs(best.x - x)) best = p;
    hapticSelection();
    const date = points[best.i].date;
    setActiveDate((prev) => (prev === date ? null : date));
  };

  const fromIdx = chart?.scrolls ? (visibleRange?.[0] ?? Math.max(points.length - windowSize, 0)) : 0;
  const toIdx = chart?.scrolls ? (visibleRange?.[1] ?? points.length - 1) : points.length - 1;
  const first = points[fromIdx];
  const last = points[toIdx];
  const periodLabel = first && last ? (dateGranularity !== 'month' ? formatDayRange(first.date, dateGranularity === 'week' ? addDaysISO(last.date, 6) : last.date) : formatMonthRange(first.date, last.date)) : '';

  const lastPoint = chart?.xy[chart.xy.length - 1];
  const activePoint = active != null ? chart?.xy.find((p) => p.i === active) : undefined;
  const contentWidth = chart?.contentWidth ?? plotWidth;

  // Popup geometry, in the coordinates of the whole chart (gutter included): centred on the dot, clamped to the visible
  // width so it never gets cut at either edge; above the dot, or below it when there is no room on top.
  const tip = (() => {
    if (!chart || !activePoint) return null;
    const viewX = activePoint.x - (chart.scrolls ? scrollX : 0);
    if (viewX < -2 || viewX > plotWidth + 2) return null; // its weigh-in has been scrolled out of view
    const anchorX = GUTTER_WIDTH + viewX;
    const left = Math.min(Math.max(anchorX - TIP_WIDTH / 2, 0), containerWidth - TIP_WIDTH);
    const above = activePoint.y - TIP_GAP - TIP_HEIGHT;
    const top = above >= -TIP_OVERFLOW_TOP ? above : Math.min(activePoint.y + TIP_GAP, chart.baseY - TIP_HEIGHT);
    const prev = [...chart.xy].reverse().find((p) => p.i < activePoint.i);
    const delta = prev ? activePoint.value - prev.value : null;
    return { left, top, delta };
  })();

  // Glides from one weigh-in to the next, pops in with a soft spring when it first appears, and follows the scroll 1:1.
  const tipLeft = useSharedValue(0);
  const tipTop = useSharedValue(0);
  const tipIn = useSharedValue(0);
  const shownDate = useRef<string | null>(null);
  const tipKey = tip ? activeDate : null;
  useEffect(() => {
    if (!tip) {
      shownDate.current = null;
      tipIn.value = 0;
      return;
    }
    const switching = shownDate.current != null && shownDate.current !== tipKey;
    if (switching) {
      const cfg = { duration: 220, easing: Easing.out(Easing.cubic) };
      tipLeft.value = withTiming(tip.left, cfg);
      tipTop.value = withTiming(tip.top, cfg);
    } else {
      tipLeft.value = tip.left;
      tipTop.value = tip.top;
    }
    if (shownDate.current == null) {
      tipIn.value = 0;
      tipIn.value = withSpring(1, { damping: 18, stiffness: 260, mass: 0.7 });
    }
    shownDate.current = tipKey;
  }, [tip?.left, tip?.top, tipKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const tipStyle = useAnimatedStyle(() => ({
    opacity: tipIn.value,
    transform: [{ translateX: tipLeft.value }, { translateY: tipTop.value + (1 - tipIn.value) * 6 }, { scale: 0.92 + 0.08 * tipIn.value }],
  }));
  const labelFont = { fontSize: 11, lineHeight: 14, fontWeight: '500' as const, color: axisColor, fontVariant: ['tabular-nums' as const] };

  return (
    <View style={{ width: width ?? '100%', height: height + CAPTION_HEIGHT }} onLayout={onLayout}>
      {chart ? (
        <>
          <View style={{ flexDirection: 'row', height }}>
            <View style={{ width: GUTTER_WIDTH, height }}>
              {chart.yTicks.map((t, i) => (
                <Text key={i} style={[labelFont, { position: 'absolute', left: 0, width: GUTTER_WIDTH - 8, top: t.y - 7, textAlign: 'right' }]}>
                  {t.label}
                </Text>
              ))}
            </View>

            <View style={{ width: plotWidth, height }}>
              <ScrollView
                ref={scrollRef}
                {...HorizontalScrollDefaults}
                scrollEnabled={chart.scrolls}
                onContentSizeChange={onContentSizeChange}
                onScroll={onScroll}
                scrollEventThrottle={16}
                style={{ width: plotWidth, height }}
                contentContainerStyle={{ width: contentWidth, height }}>
                <View style={{ width: contentWidth, height }}>
                  <Svg width={contentWidth} height={height} pointerEvents="none">
                    <Defs>
                      <LinearGradient id="gtcFill" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0" stopColor={color} stopOpacity={0.32} />
                        <Stop offset="0.6" stopColor={color} stopOpacity={0.08} />
                        <Stop offset="1" stopColor={color} stopOpacity={0} />
                      </LinearGradient>
                      <LinearGradient id="gtcStroke" x1="0" y1="0" x2="1" y2="0">
                        <Stop offset="0" stopColor={color} stopOpacity={0.45} />
                        <Stop offset="1" stopColor={color} stopOpacity={1} />
                      </LinearGradient>
                      <LinearGradient id="gtcGuide" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0" stopColor={color} stopOpacity={0.7} />
                        <Stop offset="1" stopColor={color} stopOpacity={0} />
                      </LinearGradient>
                    </Defs>

                    {chart.yTicks.map((t, i) => (
                      <Line key={i} x1={0} y1={t.y} x2={contentWidth} y2={t.y} stroke={gridColor} strokeWidth={1} strokeDasharray="1 5" strokeLinecap="round" />
                    ))}

                    {chart.targetY != null ? (
                      <Line x1={0} y1={chart.targetY} x2={contentWidth} y2={chart.targetY} stroke={targetColor} strokeOpacity={0.8} strokeWidth={1.25} strokeDasharray="5 5" strokeLinecap="round" />
                    ) : null}

                    {chart.area ? <Path d={chart.area} fill="url(#gtcFill)" /> : null}
                    {chart.line ? <Path d={chart.line} stroke="url(#gtcStroke)" strokeWidth={2.75} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}

                    {lastPoint && lastPoint.i !== activePoint?.i ? (
                      <>
                        <Circle cx={lastPoint.x} cy={lastPoint.y} r={11} fill={color} fillOpacity={0.14} />
                        <Circle cx={lastPoint.x} cy={lastPoint.y} r={6.5} fill={color} fillOpacity={0.28} />
                        <Circle cx={lastPoint.x} cy={lastPoint.y} r={4} fill={color} />
                      </>
                    ) : null}

                    {activePoint ? (
                      <>
                        <Line x1={activePoint.x} y1={activePoint.y} x2={activePoint.x} y2={chart.baseY} stroke="url(#gtcGuide)" strokeWidth={1.5} strokeLinecap="round" />
                        <Circle cx={activePoint.x} cy={activePoint.y} r={12} fill={color} fillOpacity={0.16} />
                        <Circle cx={activePoint.x} cy={activePoint.y} r={6} fill={theme.text} />
                        <Circle cx={activePoint.x} cy={activePoint.y} r={3.5} fill={color} />
                      </>
                    ) : null}
                  </Svg>

                  {chart.xTicks.map((t, i) => (
                    <Text key={i} pointerEvents="none" style={[labelFont, { position: 'absolute', left: t.x - 20, width: 40, top: chart.baseY + 8, textAlign: 'center' }]}>
                      {t.label}
                    </Text>
                  ))}

                  {/* The latest weigh-in's value, above its dot (hidden while it is the pinned point). */}
                  {lastPoint && active == null ? (
                    <Text
                      pointerEvents="none"
                      style={{
                        position: 'absolute',
                        left: Math.min(lastPoint.x - 30, contentWidth - 60),
                        width: 60,
                        top: lastPoint.y - 26,
                        textAlign: lastPoint.x > contentWidth - 30 ? 'right' : 'center',
                        fontSize: 12,
                        lineHeight: 15,
                        fontWeight: '700',
                        color,
                        fontVariant: ['tabular-nums'],
                      }}>
                      {lastPoint.value.toFixed(1).replace('.', ',')}
                    </Text>
                  ) : null}

                  {/* Transparent tap layer over the whole plot: a plain View, so locationX is always in plot coordinates.
                   * Pressable cancels the tap as soon as the finger starts scrolling. */}
                  <Pressable
                    onPress={onTap}
                    style={{ position: 'absolute', left: 0, top: 0, width: contentWidth, height }}
                    accessibilityRole="button"
                    accessibilityLabel={lastPoint ? `Andamento peso, ultimo valore ${lastPoint.value.toFixed(1).replace('.', ',')} kg` : 'Andamento peso'}
                  />

                </View>
              </ScrollView>

              {/* The goal pill stays pinned to the left edge while the plot scrolls under it. */}
              {chart.targetY != null && target != null ? (
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    left: 2,
                    top: Math.max(chart.targetY - 10, 0),
                    height: 20,
                    paddingHorizontal: 8,
                    borderRadius: 10,
                    justifyContent: 'center',
                    backgroundColor: theme.backgroundElement,
                    borderWidth: 1,
                    borderColor: targetColor + '55',
                  }}>
                  <Text style={{ fontSize: 11, lineHeight: 14, fontWeight: '700', color: targetColor }}>
                    Obiettivo {String(target).replace('.', ',')} kg
                  </Text>
                </View>
              ) : null}
            </View>
          </View>

          {/* Pinned weigh-in: an inverted capsule (white on dark, black on light) outside the scroll area. */}
          {tip && activePoint ? (
            <Animated.View
              pointerEvents="none"
              style={[
                {
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  width: TIP_WIDTH,
                  height: TIP_HEIGHT,
                  borderRadius: TIP_HEIGHT / 2,
                  backgroundColor: theme.text,
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0px 8px 24px rgba(0,0,0,0.22)',
                  zIndex: 10,
                },
                tipStyle,
              ]}>
              <Text style={{ fontVariant: ['tabular-nums'], color: theme.background }}>
                <Text style={{ fontSize: 17, lineHeight: 21, fontWeight: '700', letterSpacing: -0.3, color: theme.background }}>
                  {activePoint.value.toFixed(1).replace('.', ',')}
                </Text>
                <Text style={{ fontSize: 12, lineHeight: 21, fontWeight: '600', color: theme.background, opacity: 0.6 }}> kg</Text>
                {tip.delta != null && Math.abs(tip.delta) >= 0.05 ? (
                  <Text style={{ fontSize: 12, lineHeight: 21, fontWeight: '600', color: theme.background, opacity: 0.6 }}>
                    {'  '}
                    {tip.delta > 0 ? '+' : '−'}
                    {Math.abs(tip.delta).toFixed(1).replace('.', ',')}
                  </Text>
                ) : null}
              </Text>
              <Text style={{ fontSize: 11, lineHeight: 14, fontWeight: '500', color: theme.background, opacity: 0.55 }}>
                {capitalize(tipDate(points[activePoint.i].date, dateGranularity))}
              </Text>
            </Animated.View>
          ) : null}

          <Text style={{ textAlign: 'center', fontSize: 12, lineHeight: CAPTION_HEIGHT, fontWeight: '500', color: axisColor }}>{periodLabel}</Text>
        </>
      ) : null}
    </View>
  );
}
