import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { ZoomIn, useReducedMotion } from 'react-native-reanimated';

import { useRevealShown } from '@/components/motion/reveal';
import { useOpenCountUp } from '@/hooks/use-open-count-up';
import { OrraPanel } from '@/components/orra/orra';
import { ThemedText } from '@/components/themed-text';
import { AppText } from '@/components/ui/app-text';
import { Icon } from '@/components/ui/icon';
import { MONO_FONT_FAMILY } from '@/constants/fonts';
import { useTheme } from '@/hooks/use-theme';
import { addDaysISO } from '@/lib/mock/dates';

export type ConsistencyState = 'active' | 'idle' | 'open' | 'future';

/** Monday first: every row carries its day's initial. */
const ROW_LABELS = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];
const GAP = 3;
const MAX_CELL = 18;
const LABEL_W = 12;
const MONTH_ROW = 14;

function mondayOf(date: string) {
  const dow = (new Date(`${date}T12:00:00`).getDay() + 6) % 7;
  return addDaysISO(date, -dow);
}

/**
 * design-new (orra): consistency on the same light panel as "Obiettivo settimanale" and as tall as it (the Home passes
 * its height). The month's percentage with the change against last month, then the last weeks as a grid of squares,
 * one column per week (Monday on top), the current week on the right, filling the width: orange when something was
 * done for the plan, white when not, today ringed while still open. No legend: the room goes to the squares. The squares size themselves to the room left.
 */
export function ConsistencyCard({
  today,
  dayState,
  percent,
  deltaPoints,
  height,
}: {
  today: string;
  dayState: (date: string) => ConsistencyState;
  percent: number;
  /** Points against last month; null when last month has nothing to compare. */
  deltaPoints: number | null;
  /** The height of the weekly goal box, so the two match. */
  height?: number;
}) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  // Everything plays when the box is seen: scrolled to, or the page opened with it on screen.
  const { shown: inView, round } = useRevealShown();
  const shown = useOpenCountUp(percent, inView, 150, 1200);
  const [area, setArea] = useState<{ w: number; h: number } | null>(null);
  const up = deltaPoints != null && deltaPoints >= 0;

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height: h } = e.nativeEvent.layout;
    if (!area || Math.abs(area.w - width) > 1 || Math.abs(area.h - h) > 1) setArea({ w: width, h });
  };

  let cell = 0;
  let cols = 0;
  if (area) {
    cell = Math.min(MAX_CELL, Math.floor((area.h - MONTH_ROW - GAP * 6) / 7));
    cols = Math.max(1, Math.floor((area.w - LABEL_W - GAP + GAP) / (cell + GAP)));
  }
  const lastMonday = mondayOf(today);
  const weeks = Array.from({ length: cols }, (_, i) => addDaysISO(lastMonday, -7 * (cols - 1 - i)));
  const monthShort = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('it-IT', { month: 'short' }).replace('.', '');

  return (
    <OrraPanel
      title="Costanza"
      right={<ThemedText style={styles.range} themeColor="textSecondary">{cols ? `Ultime ${cols} settimane` : ' '}</ThemedText>}
      style={[styles.panel, height ? { height } : null]}>
      <View style={styles.figureRow}>
        <View style={styles.figureLeft}>
          <Icon name="refresh" size={22} color={theme.accent} />
          <ThemedText style={styles.figure}>{Math.round(shown)}</ThemedText>
          <ThemedText style={styles.percent} themeColor="textSecondary">%</ThemedText>
        </View>
        {deltaPoints != null ? (
          <View style={[styles.chip, { backgroundColor: up ? 'rgba(62,148,112,0.14)' : theme.backgroundElement }]}>
            <Icon name={up ? 'chevronUp' : 'chevronDown'} size={12} color={up ? theme.success : theme.textSecondary} />
            <ThemedText style={[styles.chipText, { color: up ? theme.success : theme.textSecondary }]}>{Math.abs(deltaPoints)}% vs mese scorso</ThemedText>
          </View>
        ) : null}
      </View>

      <View style={styles.gridArea} onLayout={onLayout}>
        {area && cell > 0 && round > 0 ? (
          <View key={round} style={styles.gridRow}>
            <View style={{ width: LABEL_W, marginTop: MONTH_ROW, gap: GAP }}>
              {ROW_LABELS.map((l, r) => (
                <AppText key={r} style={[styles.rowLabel, { height: cell, lineHeight: cell, color: theme.textSecondary }]}>
                  {l}
                </AppText>
              ))}
            </View>
            <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'flex-end', gap: GAP }}>
              {weeks.map((monday, c) => {
                const prev = c > 0 ? weeks[c - 1] : null;
                const newMonth = prev ? monday.slice(0, 7) !== prev.slice(0, 7) : false;
                return (
                  <View key={monday} style={{ width: cell, gap: GAP }}>
                    <View style={{ height: MONTH_ROW - GAP, overflow: 'visible' }}>
                      {newMonth ? (
                        <AppText numberOfLines={1} style={[styles.month, { color: theme.textSecondary }]}>
                          {monthShort(monday)}
                        </AppText>
                      ) : null}
                    </View>
                    {Array.from({ length: 7 }, (_, r) => {
                      const date = addDaysISO(monday, r);
                      if (date > today) return <View key={date} style={{ width: cell, height: cell }} />;
                      const state = dayState(date);
                      const fill =
                        state === 'active'
                          ? { backgroundColor: theme.accent }
                          : state === 'open'
                            ? { borderWidth: 1.5, borderColor: theme.accent }
                            : { backgroundColor: theme.backgroundSelected };
                      return (
                        <Animated.View
                          key={date}
                          entering={reduceMotion ? undefined : ZoomIn.delay(120 + (c * 7 + r) * 4).springify().damping(16).stiffness(220)}
                          style={[{ width: cell, height: cell, borderRadius: Math.round(cell * 0.28) }, fill]}
                        />
                      );
                    })}
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}
      </View>

    </OrraPanel>
  );
}

const styles = StyleSheet.create({
  panel: { paddingHorizontal: 14, paddingVertical: 14, gap: 8 },
  range: { fontSize: 12, lineHeight: 16 },
  figureRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingHorizontal: 4 },
  figureLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  figure: { fontSize: 30, lineHeight: 34, fontWeight: '500', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  percent: { marginLeft: -4, marginTop: 6, fontSize: 15, lineHeight: 20 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 26, paddingHorizontal: 10, borderRadius: 13 },
  chipText: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  gridArea: { flex: 1, minHeight: 90, paddingHorizontal: 4 },
  gridRow: { flexDirection: 'row', gap: GAP },
  rowLabel: { fontFamily: MONO_FONT_FAMILY, fontSize: 9 },
  month: { position: 'absolute', left: 0, width: 40, fontFamily: MONO_FONT_FAMILY, fontSize: 9, lineHeight: 10, textTransform: 'lowercase' },
});
