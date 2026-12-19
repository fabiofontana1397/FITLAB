import { Pressable, StyleSheet, View, useColorScheme } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { MonoLabel } from '@/components/orra/orra';
import { usePanelColor } from '@/hooks/use-panel-color';

import { ThemedText } from '@/components/themed-text';
import { Icon, type IconName } from '@/components/ui/icon';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { hapticSelection } from '@/lib/haptics';
import { practicedActivities } from '@/lib/questionnaire/schema';
import { parseWeekPlan, toggleWeekPlan, weekPlanHas, type WeekActivity } from '@/lib/questionnaire/week-plan';
import { longestStreak, recommendedSessions, RECOMMENDED_DAYS } from '@/lib/questionnaire/training-advice';

const DAYS = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];
const KIND: Record<WeekActivity, { label: string; icon: IconName }> = {
  gym: { label: 'Pesi', icon: 'barbellLine' },
  running: { label: 'Corsa', icon: 'running' },
  sport: { label: 'Sport', icon: 'sportBall' },
};

/**
 * Which chips the planner offers: weights and run, for the ones practised. Other sports are not planned: the person
 * logs them with "Aggiungi allenamento" when they happen.
 */
export function weekKinds(activities: unknown): WeekActivity[] {
  const list = practicedActivities(activities);
  const kinds: WeekActivity[] = [];
  if (list.includes('gym')) kinds.push('gym');
  if (list.includes('running')) kinds.push('running');
  return kinds;
}

/** Every activity practised has at least one day (weights and running need theirs to be planned). */
export function weekPlanComplete(raw: unknown, activities: unknown): boolean {
  const plan = parseWeekPlan(raw);
  if (!plan) return false;
  return weekKinds(activities).every((k) => plan[k].length > 0);
}

/**
 * The person's week, one row per day: tap what they do that day — weights, a run, another sport (several on the same
 * day are fine: a double session); nothing ticked is a rest day. The plan puts each session on these days and the
 * diet gives those days their own calories (user-context.ts → training-days.ts / training-planner.ts).
 */
export function WeekPlanner({ value, activities, answers, onChange }: { value: unknown; activities: unknown; answers?: Record<string, unknown>; onChange: (v: string[]) => void }) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const kinds = weekKinds(activities);
  const fill = dark ? theme.backgroundElement : '#FFFFFF';
  // The gym alone (the questionnaire's plan): each day is simply training or rest, with FitLab's advice on top.
  if (kinds.length === 1 && kinds[0] === 'gym') return <GymWeek value={value} answers={answers ?? {}} onChange={onChange} />;

  return (
    <View style={styles.list}>
      {DAYS.map((day, d) => {
        const any = kinds.some((k) => weekPlanHas(value, d, k));
        return (
          <View key={day} style={[styles.row, { backgroundColor: fill }]}>
            <View style={styles.dayCol}>
              <ThemedText type="smallBold">{day}</ThemedText>
              {any ? null : (
                <ThemedText type="caption" themeColor="textTertiary">
                  Riposo
                </ThemedText>
              )}
            </View>
            <View style={styles.chips}>
              {kinds.map((k) => {
                const on = weekPlanHas(value, d, k);
                return (
                  <Pressable
                    key={k}
                    onPress={() => {
                      hapticSelection();
                      onChange(toggleWeekPlan(value, d, k));
                    }}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={`${day}: ${KIND[k].label}`}
                    style={({ pressed }) => [
                      styles.chip,
                      { backgroundColor: on ? theme.text : dark ? theme.backgroundSelected : theme.backgroundElement, transform: [{ scale: pressed ? 0.95 : 1 }] },
                    ]}>
                    <Icon name={KIND[k].icon} size={15} color={on ? theme.background : theme.textSecondary} />
                    <ThemedText type="caption" style={{ color: on ? theme.background : theme.text, fontWeight: '600' }}>
                      {KIND[k].label}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.three, height: 56, borderRadius: Radius.large },
  dayCol: { width: 82, justifyContent: 'center' },
  chips: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', gap: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 32, paddingHorizontal: 10, borderRadius: Radius.pill },
  advice: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.large, marginBottom: 4 },
  adviceText: { fontSize: 14, lineHeight: 19, fontWeight: '500', color: '#FFFFFF' },
  adviceStatus: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
  adviceButton: { height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  adviceButtonText: { fontSize: 13, fontWeight: '700', color: '#111111' },
  gymRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.three, height: 50, borderRadius: Radius.large },
  state: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 32, paddingHorizontal: 12, borderRadius: Radius.pill },
});

const GOAL_PHRASE: Record<string, string> = {
  loseFat: 'perdere grasso',
  gainMuscle: 'aumentare la massa',
  gainStrength: 'avere più forza',
  improveEndurance: 'avere più resistenza',
  maintainImprove: 'mantenere la forma',
  generalHealth: 'la salute e il benessere',
};

/**
 * The week for a gym plan: seven rows, each day training or rest (a tap switches it). On top, FitLab's advice: how
 * many sessions a week suit the goal and the experience given, whether the days picked are in that range, and a
 * button that fills in a well spaced week of the advised number.
 */
function GymWeek({ value, answers, onChange }: { value: unknown; answers: Record<string, unknown>; onChange: (v: string[]) => void }) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const panel = usePanelColor();
  const fill = dark ? theme.backgroundElement : '#FFFFFF';
  const rec = recommendedSessions(answers.goal, answers.gymSkillLevel);
  const days = DAYS.map((_, d) => weekPlanHas(value, d, 'gym'));
  const count = days.filter(Boolean).length;
  const streak = longestStreak(days);
  const inRange = count >= rec.min && count <= rec.max && streak < 4;
  const status =
    count === 0
      ? 'Scegli i tuoi giorni'
      : count > rec.max
        ? 'Troppi: serve più recupero'
        : count < rec.min
          ? `Ne consigliamo almeno ${rec.min}`
          : streak >= 4
            ? 'Troppi giorni di fila: metti un riposo'
            : 'Nella fascia ideale';
  const goal = GOAL_PHRASE[String(answers.goal)] ?? 'il tuo obiettivo';

  const useAdvice = () => {
    hapticSelection();
    const others = (Array.isArray(value) ? (value as string[]) : []).filter((x) => typeof x === 'string' && !x.endsWith(':gym'));
    onChange([...others, ...RECOMMENDED_DAYS[rec.best].map((d) => `${d}:gym`)]);
  };

  return (
    <View style={styles.list}>
      <View style={[styles.advice, { backgroundColor: panel }]}>
        <View style={{ flex: 1, gap: 4 }}>
          <MonoLabel color="rgba(255,255,255,0.55)">Consiglio FitLab</MonoLabel>
          <ThemedText style={styles.adviceText}>
            {`Per ${goal} ti consigliamo ${rec.min === rec.max ? rec.min : `${rec.min}–${rec.max}`} allenamenti a settimana, con i riposi in mezzo.`}
          </ThemedText>
          <Animated.View key={status} entering={FadeIn.duration(200)}>
            <ThemedText style={[styles.adviceStatus, { color: inRange ? '#8EE0A8' : 'rgba(255,255,255,0.7)' }]}>
              {count > 0 ? `${count} ${count === 1 ? 'giorno' : 'giorni'} · ${status}` : status}
            </ThemedText>
          </Animated.View>
        </View>
        {count !== rec.best || !RECOMMENDED_DAYS[rec.best].every((d) => days[d]) ? (
          <Pressable onPress={useAdvice} accessibilityRole="button" accessibilityLabel={`Usa ${rec.best} giorni consigliati`} style={({ pressed }) => [styles.adviceButton, { opacity: pressed ? 0.85 : 1 }]}>
            <ThemedText style={styles.adviceButtonText}>{`Usa ${rec.best}`}</ThemedText>
          </Pressable>
        ) : null}
      </View>
      {DAYS.map((day, d) => {
        const on = days[d];
        return (
          <Pressable
            key={day}
            onPress={() => {
              hapticSelection();
              onChange(toggleWeekPlan(value, d, 'gym'));
            }}
            accessibilityRole="switch"
            accessibilityState={{ checked: on }}
            accessibilityLabel={`${day}: ${on ? 'allenamento' : 'riposo'}`}
            style={({ pressed }) => [styles.gymRow, { backgroundColor: fill, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
            <ThemedText type="smallBold" style={{ flex: 1 }}>
              {day}
            </ThemedText>
            <View style={[styles.state, { backgroundColor: on ? theme.text : dark ? theme.backgroundSelected : theme.backgroundElement }]}>
              <Icon name={on ? 'dumbbellFill' : 'moon'} size={on ? 16 : 13} color={on ? theme.background : theme.textSecondary} />
              <ThemedText type="caption" style={{ color: on ? theme.background : theme.textSecondary, fontWeight: '600' }}>
                {on ? 'Allenamento' : 'Riposo'}
              </ThemedText>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
