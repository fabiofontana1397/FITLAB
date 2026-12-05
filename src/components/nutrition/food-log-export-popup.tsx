import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';

import { GlassPopup } from '@/components/glass/glass-popup';
import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { PrimaryButton } from '@/components/ui/primary-button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useTheme } from '@/hooks/use-theme';
import { hapticSelection, hapticSuccess } from '@/lib/haptics';
import { addDaysISO, daysAgoISO } from '@/lib/mock/dates';
import { buildFoodLogExport, dayShort, fmtInt } from '@/lib/nutrition/food-log-export';
import { exportFoodLogPdf } from '@/lib/nutrition/food-log-pdf';
import { useNutritionStore } from '@/store/nutrition-store';
import { useUserStore } from '@/store/user-store';
import { tr } from '@/lib/i18n';

type RangeKind = 'day' | 'week' | 'month' | 'custom';
/** A longer custom range is cut here: past ~3 months the PDF stops being something anyone reads. */
const MAX_DAYS = 92;

export type FoodLogExportPopupProps = {
  visible: boolean;
  onClose: () => void;
  /** The day open on Nutrizione: the ranges end on it. */
  selectedDate: string;
  /** The day's calorie goal, printed beside each day's total. */
  targetFor?: (date: string) => number | null;
};

/**
 * "Scarica i pasti": a sheet from the bottom with the range (the open day, the last 7 or 30 days, or a period chosen
 * day by day), a one-line preview of what will be in it, and the button that builds the PDF.
 */
export function FoodLogExportPopup({ visible, onClose, selectedDate, targetFor }: FoodLogExportPopupProps) {
  const theme = useTheme();
  const entries = useNutritionStore((s) => s.entries);
  const userName = useUserStore((s) => s.name);
  const today = daysAgoISO(0);

  const [kind, setKind] = useState<RangeKind>('day');
  const [customStart, setCustomStart] = useState(() => addDaysISO(selectedDate, -6));
  const [customEnd, setCustomEnd] = useState(selectedDate);
  const [exporting, setExporting] = useState(false);

  // Every opening starts from the day on screen (state adjusted while rendering, as React asks, not in an effect).
  const [openedFor, setOpenedFor] = useState<string | null>(null);
  const openKey = visible ? selectedDate : null;
  if (openKey !== openedFor) {
    setOpenedFor(openKey);
    if (openKey) {
      setCustomStart(addDaysISO(openKey, -6));
      setCustomEnd(openKey);
    }
  }

  const [start, end]: [string, string] =
    kind === 'day'
      ? [selectedDate, selectedDate]
      : kind === 'week'
        ? [addDaysISO(selectedDate, -6), selectedDate]
        : kind === 'month'
          ? [addDaysISO(selectedDate, -29), selectedDate]
          : [customStart, customEnd];

  const preview = buildFoodLogExport({ entries, startDate: start, endDate: end, userName, targetFor });

  const empty = preview.trackedDays === 0;

  const shift = (which: 'start' | 'end', delta: number) => {
    hapticSelection();
    if (which === 'start') {
      const next = addDaysISO(customStart, delta);
      if (next > customEnd || addDaysISO(next, MAX_DAYS - 1) < customEnd) return;
      setCustomStart(next);
    } else {
      const next = addDaysISO(customEnd, delta);
      if (next < customStart || next > today || addDaysISO(customStart, MAX_DAYS - 1) < next) return;
      setCustomEnd(next);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportFoodLogPdf(preview);
      hapticSuccess();
      onClose();
    } catch {
      Alert.alert(tr('Non riesco a generare il PDF'), tr('Riprova tra qualche istante.'));
    } finally {
      setExporting(false);
    }
  };

  const summary = empty
    ? 'Nessun pasto tracciato in questo periodo'
    : preview.days.length === 1
      ? `${fmtInt(preview.average.kcal)} kcal · ${preview.days[0].meals.length} ${preview.days[0].meals.length === 1 ? 'pasto' : 'pasti'}`
      : `${preview.trackedDays} di ${preview.days.length} giorni tracciati · media ${fmtInt(preview.average.kcal)} kcal`;

  return (
    <GlassPopup visible={visible} onClose={() => (exporting ? undefined : onClose())} style={styles.popup}>
      <View style={styles.head}>
        <ThemedText style={styles.title}>Scarica i pasti</ThemedText>
        <ThemedText style={styles.subtitle} themeColor="textSecondary">
          Alimenti, calorie e macro in un PDF.
        </ThemedText>
      </View>

      <SegmentedControl<RangeKind>
        options={[
          { value: 'day', label: selectedDate === today ? 'Oggi' : 'Giorno' },
          { value: 'week', label: '7 giorni' },
          { value: 'month', label: '30 giorni' },
          { value: 'custom', label: 'Periodo' },
        ]}
        value={kind}
        onChange={(v) => {
          hapticSelection();
          setKind(v);
        }}
      />

      {kind === 'custom' ? (
        <Animated.View entering={FadeIn.duration(220)} exiting={FadeOut.duration(160)} style={[styles.rangeBox, { backgroundColor: theme.backgroundElement }]}>
          <DateStepper label="Dal" date={customStart} onPrev={() => shift('start', -1)} onNext={() => shift('start', 1)} canNext={customStart < customEnd} />
          <View style={[styles.rule, { backgroundColor: theme.textTertiary }]} />
          <DateStepper label="Al" date={customEnd} onPrev={() => shift('end', -1)} onNext={() => shift('end', 1)} canPrev={customEnd > customStart} canNext={customEnd < today} />
        </Animated.View>
      ) : null}

      <Animated.View layout={LinearTransition.duration(220)} style={styles.previewRow}>
        <Icon name="calendar" size={14} color={theme.textSecondary} />
        <ThemedText style={styles.previewText} themeColor="textSecondary" numberOfLines={1}>
          {preview.rangeLabel}
        </ThemedText>
      </Animated.View>
      <Animated.View layout={LinearTransition.duration(220)}>
        <ThemedText style={styles.summary} themeColor={empty ? 'textTertiary' : 'text'}>
          {summary}
        </ThemedText>
      </Animated.View>

      <Animated.View layout={LinearTransition.duration(220)} style={styles.actions}>
        <PrimaryButton label={exporting ? 'Preparazione PDF…' : 'Scarica PDF'} icon="download" onPress={handleExport} disabled={exporting || empty} />
        {exporting ? <ActivityIndicator color={theme.accent} /> : null}
      </Animated.View>
    </GlassPopup>
  );
}

function DateStepper({
  label,
  date,
  onPrev,
  onNext,
  canPrev = true,
  canNext = true,
}: {
  label: string;
  date: string;
  onPrev: () => void;
  onNext: () => void;
  canPrev?: boolean;
  canNext?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={styles.stepper}>
      <ThemedText style={styles.stepperLabel} themeColor="textSecondary">
        {label}
      </ThemedText>
      <View style={styles.stepperControls}>
        <Pressable onPress={onPrev} disabled={!canPrev} hitSlop={10} accessibilityLabel={`${label}: giorno prima`} style={({ pressed }) => ({ opacity: !canPrev ? 0.25 : pressed ? 0.5 : 1 })}>
          <Icon name="arrowBack" size={18} color={theme.text} />
        </Pressable>
        <ThemedText style={styles.stepperDate}>{dayShort(date)}</ThemedText>
        <Pressable onPress={onNext} disabled={!canNext} hitSlop={10} accessibilityLabel={`${label}: giorno dopo`} style={({ pressed }) => ({ opacity: !canNext ? 0.25 : pressed ? 0.5 : 1 })}>
          <Icon name="chevronRight" size={18} color={theme.text} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  popup: { gap: 18, paddingTop: 28 },
  head: { gap: 4 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '700', letterSpacing: -0.5 },
  subtitle: { fontSize: 15, lineHeight: 20 },
  rangeBox: { borderRadius: 18, borderCurve: 'continuous', paddingHorizontal: 16 },
  rule: { height: StyleSheet.hairlineWidth, opacity: 0.4 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 50 },
  stepperLabel: { fontSize: 15, lineHeight: 20 },
  stepperControls: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  stepperDate: { fontSize: 15, lineHeight: 20, fontWeight: '600', minWidth: 96, textAlign: 'center', fontVariant: ['tabular-nums'] },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: -12 },
  previewText: { fontSize: 13, lineHeight: 18 },
  summary: { fontSize: 17, lineHeight: 22, fontWeight: '600', letterSpacing: -0.2 },
  actions: { gap: 10, marginTop: 'auto' },
});
