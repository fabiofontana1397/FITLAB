import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Icon, type IconName } from '@/components/ui/icon';
import { SheetScreen } from '@/components/ui/sheet-screen';
import { useTheme } from '@/hooks/use-theme';
import { hapticSelection } from '@/lib/haptics';
import { planMonthName } from '@/lib/planning/targets-plan';
import { appLocale } from '@/lib/i18n/locale';

const DOT = 26;
const DOT_GAP = 10;
const COL = DOT + 8 + DOT_GAP;
const STAGGER_MS = 45;

type JourneyMonth = { monthIndex: number; title: string };
/** One figure of a month (sessions a week, kcal a day…), drawn month by month. */
export type JourneyFigure = { value: number; icon?: IconName; label?: string };

export type PlanJourneySheetProps = {
  visible: boolean;
  onClose: () => void;
  /** The macro plan's name. */
  title: string;
  generatedAt: string;
  months: JourneyMonth[];
  currentMonth: number;
  selectedMonth: number;
  /** How far the month being lived is (0 … 1) and which of its 30 days it is. */
  currentProgress: { dayInMonth: number; fraction: number };
  isUnlocked: (monthIndex: number) => boolean;
  objectiveOf: (monthIndex: number) => string;
  /** The month's key figures: an icon or a short label, and the number. */
  figuresOf?: (monthIndex: number) => JourneyFigure[];
  onSelect: (monthIndex: number) => void;
};

/**
 * "Il tuo piano" from the bottom: the macro plan's name and aim, then a dot per month. Tapping a dot shows that month
 * under it, locked months included, so the whole path is known in advance: its name, title, aim and key figures.
 * An open month can be shown on the page.
 */
export function PlanJourneySheet({ visible, onClose, ...rest }: PlanJourneySheetProps) {
  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      {visible ? <JourneyBody onClose={onClose} {...rest} /> : null}
    </Modal>
  );
}

function JourneyBody({ onClose, title, generatedAt, months, currentMonth, selectedMonth, currentProgress, isUnlocked, objectiveOf, figuresOf, onSelect }: Omit<PlanJourneySheetProps, 'visible'>) {
  const theme = useTheme();
  const [shown, setShown] = useState(selectedMonth);
  const month = months.find((m) => m.monthIndex === shown) ?? months[0];
  const open = isUnlocked(month.monthIndex);
  const state = month.monthIndex < currentMonth ? 'done' : month.monthIndex === currentMonth ? 'running' : 'ahead';
  const name = planMonthName(generatedAt, month.monthIndex);
  const day = state === 'running' && open ? `${currentProgress.dayInMonth}/30` : null;

  const figures = figuresOf ? figuresOf(month.monthIndex) : [];

  return (
    <SheetScreen title="Il tuo piano" onClose={onClose}>
      {(close) => (
        <View style={styles.page}>
          <Animated.View entering={FadeInDown.duration(360)} style={styles.hero}>
            <ThemedText style={styles.planName}>{title}</ThemedText>
          </Animated.View>

          {/* A dot per month on a line drawn in ink up to today; the chosen one is ringed. */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dotsRow}>
            {months.map((m, i) => {
              const mOpen = isUnlocked(m.monthIndex);
              const done = m.monthIndex < currentMonth && mOpen;
              const running = m.monthIndex === currentMonth && mOpen;
              const chosen = m.monthIndex === shown;
              return (
                <Animated.View key={m.monthIndex} entering={FadeInDown.delay(120 + i * STAGGER_MS).springify().damping(16)} style={styles.dotCol}>
                  {i > 0 ? <View style={[styles.link, { backgroundColor: m.monthIndex <= currentMonth ? theme.text : theme.backgroundElement }]} /> : null}
                  <Pressable
                    onPress={() => {
                      hapticSelection();
                      setShown(m.monthIndex);
                    }}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityState={{ selected: chosen }}
                    accessibilityLabel={`${planMonthName(generatedAt, m.monthIndex)}, Mese ${m.monthIndex}${mOpen ? '' : ', bloccato'}`}
                    style={[styles.ring, { borderColor: chosen ? theme.text : 'transparent' }]}
                  >
                    <View style={[styles.dot, { backgroundColor: done || running ? theme.text : theme.backgroundElement }]}>
                      {done ? (
                        <Icon name="check" size={12} strokeWidth={2.6} color={theme.background} />
                      ) : (
                        <ThemedText style={[styles.dotNumber, { color: running ? theme.background : mOpen ? theme.text : theme.textTertiary }]}>{m.monthIndex}</ThemedText>
                      )}
                    </View>
                  </Pressable>
                </Animated.View>
              );
            })}
          </ScrollView>

          {/* The chosen month. */}
          <Animated.View key={month.monthIndex} entering={FadeIn.duration(260)} style={styles.month}>
            <View style={styles.statusRow}>
              {!open ? <Icon name="lock" size={12} color={theme.textTertiary} /> : null}
              <ThemedText style={styles.eyebrow} themeColor="textSecondary" numberOfLines={1}>
                {name.toUpperCase()}
              </ThemedText>
            </View>
            <ThemedText style={styles.monthTitle}>{month.title}</ThemedText>
            <ThemedText style={styles.monthAim} themeColor="textSecondary" numberOfLines={2}>
              {objectiveOf(month.monthIndex)}
            </ThemedText>

            <View style={styles.figures}>
              {figures.map((f, k) => (
                <View key={k} style={styles.figure}>
                  {f.icon ? <Icon name={f.icon} size={15} color={theme.textSecondary} /> : null}
                  {f.label ? (
                    <ThemedText style={styles.figureText} themeColor="textSecondary">
                      {f.label}
                    </ThemedText>
                  ) : null}
                  <ThemedText style={styles.figureValue}>{Math.round(f.value).toLocaleString(appLocale())}</ThemedText>
                </View>
              ))}
              {day ? (
                <ThemedText style={[styles.figureText, styles.day]} themeColor="textSecondary">
                  {day}
                </ThemedText>
              ) : null}
            </View>

            {open && month.monthIndex !== selectedMonth ? (
              <Pressable
                onPress={() => {
                  hapticSelection();
                  onSelect(month.monthIndex);
                  close();
                }}
                accessibilityRole="button"
                accessibilityLabel={`Apri il Mese ${month.monthIndex}`}
                hitSlop={10}
                style={({ pressed }) => [styles.cta, { opacity: pressed ? 0.5 : 1 }]}
              >
                <ThemedText style={styles.ctaLabel}>Apri</ThemedText>
                <Icon name="chevronRight" size={14} color={theme.text} />
              </Pressable>
            ) : null}
          </Animated.View>
        </View>
      )}
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  page: { gap: 20, paddingBottom: 24 },
  hero: { gap: 4 },
  planName: { fontSize: 20, lineHeight: 25, fontWeight: '700', letterSpacing: -0.4 },
  dotsRow: { paddingVertical: 2, paddingRight: 4 },
  dotCol: { alignItems: 'center', width: COL },
  link: { position: 'absolute', top: 2 + 2 + DOT / 2 - 0.5, right: COL / 2 + DOT / 2 + 4, width: COL - DOT - 8, height: 1, borderRadius: 0.5 },
  ring: { padding: 2, borderRadius: (DOT + 8) / 2, borderWidth: 1.5 },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, alignItems: 'center', justifyContent: 'center' },
  dotNumber: { fontSize: 12, lineHeight: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  month: { gap: 6 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  eyebrow: { fontSize: 11, lineHeight: 14, fontWeight: '600', letterSpacing: 0.8 },
  monthTitle: { fontSize: 20, lineHeight: 25, fontWeight: '700', letterSpacing: -0.4 },
  monthAim: { fontSize: 14, lineHeight: 20 },
  figures: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 6 },
  figure: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  figureText: { fontSize: 13, lineHeight: 17 },
  figureValue: { fontSize: 15, lineHeight: 19, fontWeight: '700', fontVariant: ['tabular-nums'] },
  day: { marginLeft: 'auto', fontVariant: ['tabular-nums'] },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start', marginTop: 8 },
  ctaLabel: { fontSize: 14, lineHeight: 18, fontWeight: '600' },
});
