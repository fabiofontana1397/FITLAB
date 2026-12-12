import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';

import { MonoLabel } from '@/components/orra/orra';
import { ThemedText } from '@/components/themed-text';
import type { WeightPoint } from '@/components/ui/goal-trend-chart';
import { useTheme } from '@/hooks/use-theme';
import { hapticSelection } from '@/lib/haptics';
import { appLocale } from '@/lib/i18n/locale';
import { monthShortLabel } from '@/lib/mock/dates';

const BAR_W = 34;
const GAP = 10;
const TRACK_H = 130;

type Unit = 'day' | 'week' | 'month';

const kg = (v: number) => v.toFixed(1).replace('.', ',');

function shortLabel(date: string, unit: Unit): string {
  if (unit === 'month') return monthShortLabel(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1);
  return new Date(date).toLocaleDateString(appLocale(), { day: 'numeric', month: 'short' }).replace('.', '');
}

function longLabel(date: string, unit: Unit): string {
  const d = new Date(date);
  if (unit === 'month') {
    const s = d.toLocaleDateString(appLocale(), { month: 'long', year: 'numeric' });
    return `Media di ${s}`;
  }
  if (unit === 'week') return `Media della settimana del ${d.toLocaleDateString(appLocale(), { day: 'numeric', month: 'long' })}`;
  const s = d.toLocaleDateString(appLocale(), { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * The weight as capsule bars, one per weigh-in (Mese), per week (3M, 6M) or per month (Anno), each with its value on
 * top. The row starts at the latest and scrolls back to the very first weigh-in. Tapping a bar selects it: it turns
 * ink, and the readout above says its weight, its date and the change from the bar before. The latest is selected
 * when the chart opens or the zoom changes.
 */
export function WeightBars({ points, unit }: { points: WeightPoint[]; unit: Unit }) {
  const theme = useTheme();
  const scroll = useRef<ScrollView>(null);
  const real = points.filter((p): p is WeightPoint & { value: number } => p.value != null);
  const [selected, setSelected] = useState(real.length - 1);
  const [frameW, setFrameW] = useState(0);

  // A new zoom (or a new weigh-in) starts again from the latest bar.
  const key = `${unit}-${real.length}-${real[real.length - 1]?.date ?? ''}`;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset the selection with the series
    setSelected(real.length - 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (real.length === 0) {
    return (
      <ThemedText style={styles.empty} themeColor="textTertiary">
        Nessun peso registrato: tocca + per aggiungerlo.
      </ThemedText>
    );
  }

  const values = real.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const sel = real[Math.min(selected, real.length - 1)];
  const prev = selected > 0 ? real[selected - 1] : null;
  const delta = prev ? sel.value - prev.value : null;
  const contentW = real.length * BAR_W + (real.length - 1) * GAP;
  const scrolls = frameW > 0 && contentW > frameW;
  const idle = theme.background === '#000000' ? '#48484A' : '#C7C7CC';

  return (
    <View style={styles.wrap}>
      {/* The bar picked: its weight, its date, and how it moved from the one before. */}
      <Animated.View key={`${unit}-${sel.date}`} entering={FadeIn.duration(200)} style={styles.readout}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={styles.readoutRow}>
            <ThemedText style={styles.readoutValue}>{kg(sel.value)}</ThemedText>
            <ThemedText style={styles.readoutUnit} themeColor="textSecondary">
              kg
            </ThemedText>
          </View>
          <ThemedText style={styles.readoutDate} themeColor="textSecondary" numberOfLines={1}>
            {longLabel(sel.date, unit)}
          </ThemedText>
        </View>
        {delta != null ? (
          <View style={[styles.delta, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText style={styles.deltaText}>{`${delta > 0 ? '+' : delta < 0 ? '−' : ''}${kg(Math.abs(delta))} kg`}</ThemedText>
            <MonoLabel style={{ fontSize: 8 }}>{unit === 'month' ? 'vs mese prima' : unit === 'week' ? 'vs sett. prima' : 'vs pesata prima'}</MonoLabel>
          </View>
        ) : null}
      </Animated.View>

      <View onLayout={(e) => setFrameW(e.nativeEvent.layout.width)}>
        <ScrollView
          key={key}
          ref={scroll}
          horizontal
          showsHorizontalScrollIndicator={false}
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
          contentContainerStyle={[styles.row, !scrolls && { flexGrow: 1, justifyContent: 'flex-end' }]}
        >
          {real.map((p, i) => (
            <Bar
              key={p.date}
              index={real.length - 1 - i}
              value={p.value}
              label={shortLabel(p.date, unit)}
              height={max > min ? 0.28 + ((p.value - min) / (max - min)) * 0.72 : 0.6}
              selected={i === selected}
              idle={idle}
              onPress={() => {
                if (i === selected) return;
                hapticSelection();
                setSelected(i);
              }}
            />
          ))}
        </ScrollView>
      </View>
      {scrolls ? (
        <MonoLabel style={styles.hint} color={theme.textTertiary}>
          ← Scorri per le registrazioni precedenti
        </MonoLabel>
      ) : null}
    </View>
  );
}

function Bar({ index, value, label, height, selected, idle, onPress }: { index: number; value: number; label: string; height: number; selected: boolean; idle: string; onPress: () => void }) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const grow = useSharedValue(reduceMotion ? 1 : 0);
  const on = useSharedValue(selected ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) return;
    // The latest bars grow first, one after the other.
    grow.set(withDelay(Math.min(index, 8) * 45, withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) })));
  }, [index, reduceMotion, grow]);
  useEffect(() => {
    on.set(reduceMotion ? (selected ? 1 : 0) : withSpring(selected ? 1 : 0, { damping: 14, stiffness: 220 }));
  }, [selected, reduceMotion, on]);

  const fillStyle = useAnimatedStyle(() => ({ height: TRACK_H * height * grow.get() }));
  const liftStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + on.get() * 0.06 }] }));

  return (
    <Pressable onPress={onPress} hitSlop={4} accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={`${label}: ${kg(value)} kg`} style={styles.col}>
      <ThemedText style={[styles.value, { color: selected ? theme.text : theme.textSecondary, fontWeight: selected ? '700' : '500' }]} numberOfLines={1}>
        {kg(value)}
      </ThemedText>
      <Animated.View style={[styles.track, { backgroundColor: theme.backgroundElement }, liftStyle]}>
        <Animated.View style={[styles.fill, { backgroundColor: selected ? theme.text : idle }, fillStyle]} />
      </Animated.View>
      <MonoLabel style={{ fontSize: 8 }} color={selected ? theme.text : theme.textSecondary} numberOfLines={1}>
        {label}
      </MonoLabel>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  empty: { textAlign: 'center', paddingVertical: 40, fontSize: 13 },
  readout: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  readoutRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  readoutValue: { fontSize: 24, lineHeight: 28, fontWeight: '600', letterSpacing: -0.6, fontVariant: ['tabular-nums'] },
  readoutUnit: { fontSize: 13, lineHeight: 17 },
  readoutDate: { fontSize: 12, lineHeight: 16 },
  delta: { borderRadius: 14, paddingVertical: 6, paddingHorizontal: 10, alignItems: 'flex-end', gap: 1 },
  deltaText: { fontSize: 14, lineHeight: 18, fontWeight: '600', fontVariant: ['tabular-nums'] },
  row: { gap: GAP, alignItems: 'flex-end' },
  col: { width: BAR_W, alignItems: 'center', gap: 6 },
  value: { fontSize: 10, lineHeight: 13, fontVariant: ['tabular-nums'] },
  track: { width: BAR_W, height: TRACK_H, borderRadius: 999, justifyContent: 'flex-end', overflow: 'hidden' },
  fill: { width: '100%', borderRadius: 999 },
  hint: { fontSize: 8, textAlign: 'center' },
});
