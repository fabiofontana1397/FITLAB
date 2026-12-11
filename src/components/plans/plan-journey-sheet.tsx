import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { Accordion } from '@/components/motion/accordion';

import { ThemedText } from '@/components/themed-text';
import { AppText } from '@/components/ui/app-text';
import { Icon, type IconName } from '@/components/ui/icon';
import { SheetScreen } from '@/components/ui/sheet-screen';
import { useTheme } from '@/hooks/use-theme';
import { hapticSelection } from '@/lib/haptics';
import { planMonthName } from '@/lib/planning/targets-plan';
import { appLocale } from '@/lib/i18n/locale';

const DOT = 26;
const RING = DOT + 8;
/** The same iOS-like curve as the Accordion: quick start, soft landing. */
const EASE = Easing.bezier(0.32, 0.72, 0, 1);
const STAGGER_MS = 45;
const AnimatedAppText = Animated.createAnimatedComponent(AppText);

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
 * "Il tuo piano" from the bottom: the macro plan's name and aim, then the months one under the other. Tapping a month opens it
 * in place, locked months included, so the whole path is known in advance: its name, title, aim and key figures.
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

  return (
    <SheetScreen title="Il tuo piano" onClose={onClose}>
      {(close) => (
        <View style={styles.page}>
          <Animated.View entering={FadeInDown.duration(360)} style={styles.hero}>
            <ThemedText style={styles.planName}>{title}</ThemedText>
          </Animated.View>

          {/* The months one under the other: a dot per month on a line drawn in ink up to today. The chosen month opens
              under its title with its aim and key figures. */}
          <View>
            {months.map((m, i) => {
              const mOpen = isUnlocked(m.monthIndex);
              const done = m.monthIndex < currentMonth && mOpen;
              const running = m.monthIndex === currentMonth && mOpen;
              const chosen = m.monthIndex === shown;
              const last = i === months.length - 1;
              const name = planMonthName(generatedAt, m.monthIndex);
              // Every month's detail is laid out (closed), so opening one only animates its height.
              const figures = figuresOf ? figuresOf(m.monthIndex) : [];
              const day = running ? `${currentProgress.dayInMonth}/30` : null;
              const lineInk = m.monthIndex < currentMonth;
              return (
                <Animated.View
                  key={m.monthIndex}
                  entering={FadeInDown.delay(120 + i * STAGGER_MS).springify().damping(16)}
                  style={styles.row}
                >
                  <View style={styles.rail}>
                    <View style={styles.ring}>
                      <ChosenRing chosen={chosen} color={theme.text} />
                      <View style={[styles.dot, { backgroundColor: done || running ? theme.text : theme.backgroundElement }]}>
                        {done ? (
                          <Icon name="check" size={12} strokeWidth={2.6} color={theme.background} />
                        ) : (
                          <ThemedText style={[styles.dotNumber, { color: running ? theme.background : mOpen ? theme.text : theme.textTertiary }]}>{m.monthIndex}</ThemedText>
                        )}
                      </View>
                    </View>
                    {!last ? <View style={[styles.link, { backgroundColor: lineInk ? theme.text : theme.backgroundElement }]} /> : null}
                  </View>

                  <Pressable
                    onPress={() => {
                      hapticSelection();
                      setShown(m.monthIndex);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: chosen, expanded: chosen }}
                    accessibilityLabel={`${name}, Mese ${m.monthIndex}, ${m.title}${mOpen ? '' : ', bloccato'}`}
                    style={[styles.body, last && styles.bodyLast]}
                  >
                    <View style={styles.statusRow}>
                      {!mOpen ? <Icon name="lock" size={12} color={theme.textTertiary} /> : null}
                      <ThemedText style={styles.eyebrow} themeColor="textSecondary" numberOfLines={1}>
                        {name.toUpperCase()}
                      </ThemedText>
                    </View>
                    <MonthTitle chosen={chosen} color={chosen || mOpen ? theme.text : theme.textSecondary}>
                      {m.title}
                    </MonthTitle>

                    <Accordion open={chosen} style={styles.detail}>
                        <ThemedText style={styles.monthAim} themeColor="textSecondary" numberOfLines={3}>
                          {objectiveOf(m.monthIndex)}
                        </ThemedText>

                        {figures.length || day ? (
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
                        ) : null}

                        {mOpen && m.monthIndex !== selectedMonth ? (
                          <Pressable
                            onPress={() => {
                              hapticSelection();
                              onSelect(m.monthIndex);
                              close();
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={`Apri il Mese ${m.monthIndex}`}
                            hitSlop={10}
                            style={({ pressed }) => [styles.cta, { opacity: pressed ? 0.5 : 1 }]}
                          >
                            <ThemedText style={styles.ctaLabel}>Apri</ThemedText>
                            <Icon name="chevronRight" size={14} color={theme.text} />
                          </Pressable>
                        ) : null}
                    </Accordion>
                  </Pressable>
                </Animated.View>
              );
            })}
          </View>
        </View>
      )}
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  page: { gap: 24, paddingBottom: 24 },
  hero: { gap: 4 },
  planName: { fontSize: 20, lineHeight: 25, fontWeight: '700', letterSpacing: -0.4 },
  row: { flexDirection: 'row', gap: 16 },
  rail: { width: RING, alignItems: 'center' },
  ring: { padding: 3.5, borderRadius: RING / 2 },
  ringLine: { borderRadius: RING / 2, borderWidth: 1.5 },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, alignItems: 'center', justifyContent: 'center' },
  dotNumber: { fontSize: 12, lineHeight: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  link: { flex: 1, width: 1, borderRadius: 0.5, marginVertical: 4, minHeight: 14 },
  body: { flex: 1, paddingTop: 1, paddingBottom: 26, gap: 4 },
  bodyLast: { paddingBottom: 0 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 14 },
  eyebrow: { fontSize: 11, lineHeight: 14, fontWeight: '600', letterSpacing: 0.8 },
  detail: { gap: 6, marginTop: 2 },
  monthAim: { fontSize: 14, lineHeight: 20 },
  figures: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 6 },
  figure: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  figureText: { fontSize: 13, lineHeight: 17 },
  figureValue: { fontSize: 15, lineHeight: 19, fontWeight: '700', fontVariant: ['tabular-nums'] },
  day: { marginLeft: 'auto', fontVariant: ['tabular-nums'] },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start', marginTop: 8 },
  ctaLabel: { fontSize: 14, lineHeight: 18, fontWeight: '600' },
});

/** The ring around the chosen month's dot: it fades and settles in, and out, instead of popping. */
function ChosenRing({ chosen, color }: { chosen: boolean; color: string }) {
  const reduceMotion = useReducedMotion();
  const p = useSharedValue(chosen ? 1 : 0);
  useEffect(() => {
    p.set(reduceMotion ? (chosen ? 1 : 0) : withTiming(chosen ? 1 : 0, { duration: 320, easing: EASE }));
  }, [chosen, reduceMotion, p]);
  const style = useAnimatedStyle(() => ({ opacity: p.get(), transform: [{ scale: 0.82 + p.get() * 0.18 }] }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.ringLine, { borderColor: color }, style]} />;
}

/** The month's name grows when chosen and shrinks back when another is, in step with its detail opening. */
function MonthTitle({ chosen, color, children }: { chosen: boolean; color: string; children: React.ReactNode }) {
  const reduceMotion = useReducedMotion();
  const p = useSharedValue(chosen ? 1 : 0);
  useEffect(() => {
    p.set(reduceMotion ? (chosen ? 1 : 0) : withTiming(chosen ? 1 : 0, { duration: 420, easing: EASE }));
  }, [chosen, reduceMotion, p]);
  const style = useAnimatedStyle(() => ({
    fontSize: 16 + p.get() * 4,
    lineHeight: 21 + p.get() * 4,
    letterSpacing: -0.2 - p.get() * 0.2,
  }));
  return <AnimatedAppText style={[{ color, fontWeight: chosen ? '700' : '600' }, style]}>{children}</AnimatedAppText>;
}
