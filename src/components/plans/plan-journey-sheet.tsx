import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeInLeft } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { SheetScreen } from '@/components/ui/sheet-screen';
import { useTheme } from '@/hooks/use-theme';
import { hapticSelection } from '@/lib/haptics';
import { planMonthName } from '@/lib/planning/targets-plan';

const STAGGER_MS = 110;
const NODE = 30;

type JourneyMonth = { monthIndex: number; title: string };

export type PlanJourneySheetProps = {
  visible: boolean;
  onClose: () => void;
  kind: 'training' | 'diet';
  /** The macro plan's name, what it is and what it aims at. */
  title: string;
  description: string;
  objective: string;
  generatedAt: string;
  months: JourneyMonth[];
  currentMonth: number;
  selectedMonth: number;
  /** How far the month being lived is (0 … 1) and which of its 30 days it is. */
  currentProgress: { dayInMonth: number; fraction: number };
  isUnlocked: (monthIndex: number) => boolean;
  objectiveOf: (monthIndex: number) => string;
  onSelect: (monthIndex: number) => void;
};

/**
 * "Il tuo piano" as a sheet from the bottom: the macro plan on top, then its whole story month by month on a rail that
 * fills up to today. Each month says what it aims at; the months still waiting for a check-in show it too, with
 * their path in view, marked as locked. The months come in one after the other, top to bottom. Tapping an open month shows it on the page.
 */
export function PlanJourneySheet({ visible, onClose, ...rest }: PlanJourneySheetProps) {
  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      {visible ? <JourneyBody onClose={onClose} {...rest} /> : null}
    </Modal>
  );
}

function JourneyBody({ onClose, kind, title, description, objective, generatedAt, months, currentMonth, selectedMonth, currentProgress, isUnlocked, objectiveOf, onSelect }: Omit<PlanJourneySheetProps, 'visible'>) {
  const theme = useTheme();
  const total = months.length;
  const doneCount = months.filter((m) => m.monthIndex < currentMonth).length;
  return (
    <SheetScreen title="Il tuo piano" eyebrow={kind === 'training' ? 'Allenamento, mese per mese' : 'Alimentazione, mese per mese'} onClose={onClose}>
      {(close) => (
        <View style={styles.page}>
          {/* The macro plan: its name, how far along it is, what it is and what it aims at. */}
          <Animated.View entering={FadeInDown.duration(380)} style={styles.hero}>
            <ThemedText style={styles.eyebrow} themeColor="textSecondary">{`${total} ${total === 1 ? 'MESE' : 'MESI'}  ·  ${doneCount} ${doneCount === 1 ? 'CONCLUSO' : 'CONCLUSI'}`}</ThemedText>
            <ThemedText style={styles.heroTitle}>{title}</ThemedText>
            <View style={styles.heroBar}>
              {months.map((m) => {
                const fill = m.monthIndex < currentMonth ? 1 : m.monthIndex === currentMonth ? Math.max(0.06, currentProgress.fraction) : 0;
                return (
                  <View key={m.monthIndex} style={[styles.heroSeg, { backgroundColor: theme.backgroundElement }]}>
                    <View style={[styles.heroFill, { width: `${fill * 100}%`, backgroundColor: theme.text }]} />
                  </View>
                );
              })}
            </View>
            <ThemedText style={styles.body} themeColor="textSecondary">
              {description}
            </ThemedText>
            <ThemedText style={styles.body}>
              <ThemedText style={[styles.body, styles.strong]}>Obiettivo · </ThemedText>
              {objective}
            </ThemedText>
          </Animated.View>

          <View style={[styles.rule, { backgroundColor: theme.border }]} />

          <ThemedText style={styles.section} accessibilityRole="header">
            Il percorso
          </ThemedText>

          <View>
            {months.map((m, i) => {
              const state = m.monthIndex < currentMonth ? 'done' : m.monthIndex === currentMonth ? 'running' : 'ahead';
              const open = isUnlocked(m.monthIndex);
              const last = i === months.length - 1;
              const name = planMonthName(generatedAt, m.monthIndex);
              const running = state === 'running' && open;
              const status = !open ? `si sblocca con il check-in del Mese ${m.monthIndex - 1}` : state === 'done' ? 'concluso' : running ? `in corso · giorno ${currentProgress.dayInMonth} di 30` : 'sbloccato';
              return (
                <View key={m.monthIndex} style={styles.item}>
                  {/* The rail: a node per month, joined by a line that is drawn in ink up to the month being lived. */}
                  <View style={styles.rail}>
                    <Animated.View
                      entering={FadeInLeft.delay(140 + i * STAGGER_MS).springify().damping(16)}
                      style={[styles.node, open ? { backgroundColor: theme.text } : { borderWidth: 1.5, borderColor: theme.border }]}
                    >
                      {!open ? (
                        <Icon name="lock" size={13} color={theme.textTertiary} />
                      ) : state === 'done' ? (
                        <Icon name="check" size={15} strokeWidth={2.4} color={theme.background} />
                      ) : (
                        <ThemedText style={[styles.nodeNumber, { color: theme.background }]}>{m.monthIndex}</ThemedText>
                      )}
                    </Animated.View>
                    {last ? null : <View style={[styles.line, { backgroundColor: m.monthIndex < currentMonth ? theme.text : theme.backgroundElement }]} />}
                  </View>

                  <Animated.View entering={FadeInDown.delay(180 + i * STAGGER_MS).springify().damping(18)} style={styles.textSlot}>
                    <Pressable
                      disabled={!open}
                      onPress={() => {
                        hapticSelection();
                        onSelect(m.monthIndex);
                        close();
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ disabled: !open, selected: m.monthIndex === selectedMonth }}
                      accessibilityLabel={`${name}, Mese ${m.monthIndex}, ${status}: ${m.title}. ${objectiveOf(m.monthIndex)}`}
                      style={({ pressed }) => [styles.entry, { opacity: pressed ? 0.6 : 1 }]}
                    >
                      <ThemedText style={styles.eyebrow} themeColor="textSecondary" numberOfLines={1}>
                        {`${name.toUpperCase()}  ·  MESE ${m.monthIndex}`}
                      </ThemedText>
                      <ThemedText style={[styles.entryTitle, !open && { color: theme.textSecondary }]}>{m.title}</ThemedText>
                      <ThemedText style={styles.entryBody} themeColor="textSecondary">
                        {objectiveOf(m.monthIndex)}
                      </ThemedText>
                      {running ? (
                        <View style={[styles.track, { backgroundColor: theme.backgroundElement }]}>
                          <View style={[styles.trackFill, { width: `${Math.max(0.04, currentProgress.fraction) * 100}%`, backgroundColor: theme.text }]} />
                        </View>
                      ) : null}
                      <View style={styles.statusRow}>
                        {!open ? <Icon name="lock" size={12} color={theme.textTertiary} /> : null}
                        <ThemedText style={styles.status} themeColor={open ? 'textSecondary' : 'textTertiary'}>
                          {status.charAt(0).toUpperCase() + status.slice(1)}
                        </ThemedText>
                      </View>
                    </Pressable>
                  </Animated.View>
                </View>
              );
            })}
          </View>
        </View>
      )}
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  page: { gap: 16, paddingBottom: 24 },
  hero: { gap: 10, paddingTop: 4 },
  eyebrow: { fontSize: 11, lineHeight: 14, fontWeight: '700', letterSpacing: 0.8 },
  heroTitle: { fontSize: 26, lineHeight: 31, fontWeight: '800', letterSpacing: -0.7 },
  heroBar: { flexDirection: 'row', gap: 4, marginVertical: 2 },
  heroSeg: { flex: 1, height: 5, borderRadius: 2.5, overflow: 'hidden' },
  heroFill: { height: '100%', borderRadius: 2.5 },
  body: { fontSize: 15, lineHeight: 21 },
  strong: { fontWeight: '700' },
  rule: { height: StyleSheet.hairlineWidth, marginVertical: 4 },
  section: { fontSize: 20, lineHeight: 25, fontWeight: '800', letterSpacing: -0.4 },
  item: { flexDirection: 'row', gap: 14 },
  rail: { width: NODE, alignItems: 'center' },
  node: { width: NODE, height: NODE, borderRadius: NODE / 2, alignItems: 'center', justifyContent: 'center' },
  nodeNumber: { fontSize: 14, lineHeight: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  line: { flex: 1, width: 2, borderRadius: 1, marginVertical: 6 },
  textSlot: { flex: 1, minWidth: 0, paddingBottom: 28 },
  entry: { gap: 5, paddingTop: 2 },
  entryTitle: { fontSize: 19, lineHeight: 24, fontWeight: '800', letterSpacing: -0.4 },
  entryBody: { fontSize: 14, lineHeight: 20 },
  track: { height: 4, borderRadius: 2, overflow: 'hidden', marginTop: 6 },
  trackFill: { height: '100%', borderRadius: 2 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  status: { fontSize: 12, lineHeight: 15, fontWeight: '600' },
});
