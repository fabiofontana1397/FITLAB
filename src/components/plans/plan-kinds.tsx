import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { GlassSurface } from '@/components/glass/glass-surface';
import { MealRecipeSheet } from '@/components/nutrition/meal-recipe-sheet';
import { ExerciseSummaryCard, MealCard } from '@/components/plans/plan-day-cards';
import { PlanView, type MonthSummaryItem } from '@/components/plans/plan-view';
import { ThemedText } from '@/components/themed-text';
import { FlatCard } from '@/components/ui/flat-card';
import { Icon } from '@/components/ui/icon';
import { InsightCard } from '@/components/ui/insight-card';
import { Radius, Spacing } from '@/constants/theme';
import { useHealthEnergy } from '@/hooks/use-health-energy';
import { useTheme } from '@/hooks/use-theme';
import { useUserContext } from '@/hooks/use-user-context';
import { CountUpText } from '@/components/energy-guide/count-up-text';
import { bmr } from '@/domain/energy';
import { dietMonthAheadObjective, dietMonthObjective } from '@/lib/planning/diet-objective';
import { currentMonthIndex } from '@/lib/planning/plan-progress';
import type { Goal } from '@/lib/mock/types';
import {
  DIET_GOAL_COPY,
  DIET_GOAL_TEXT,
  DIET_PHASE_DETAIL,
  DIET_STRATEGY,
  GOAL_NAME,
  TRAINING_GOAL_COPY,
  TRAINING_GOAL_TEXT,
  TRAINING_PHASE_DETAIL,
} from '@/lib/planning/plan-copy';
import { exportDietPlanPdf, exportTrainingPlanPdf, type TrainingPlanPdfRow } from '@/lib/planning/pdf-export';
import { inMealOrder } from '@/lib/planning/meal-slots';
import type { DietDayPlan, DietMonthPlan, DietPlan, PlanMeal, TrainingPlan } from '@/lib/planning/types';
import { isoMondayIndex } from '@/lib/mock/dates';
import { findQuestion, labelFor } from '@/lib/questionnaire/schema';
import { useOnboardingStore } from '@/store/onboarding-store';
import { usePlanStore } from '@/store/plan-store';
import { latestWeightForExercise, useTrainingProgressStore } from '@/store/training-progress-store';
import { useUserStore } from '@/store/user-store';
import { appLocale } from '@/lib/i18n/locale';
import { tr } from '@/lib/i18n';

type PlanActions = {
  /** The ended month still waiting for its check-in, or null when none is due. */
  checkinPendingMonth: number | null;
  onCheckin: () => void;
};

const restLabel = (sec: number) => (sec < 60 ? `${sec}s` : `${Math.round(sec / 60)} min`);

/** The Piani page for the training program. */
export function TrainingPlanView({ plan, goal, checkinPendingMonth, onCheckin }: PlanActions & { plan: TrainingPlan; goal: Goal }) {
  const theme = useTheme();
  const answers = useOnboardingStore((s) => s.answers);
  const userName = useUserStore((s) => s.name);
  const progressSets = useTrainingProgressStore((s) => s.sets);
  const monthOf = (monthIndex: number) => plan.months.find((m) => m.monthIndex === monthIndex) ?? plan.months[0];

  const exportPdf = async (monthIndex: number) => {
    const month = monthOf(monthIndex);
    const rows: TrainingPlanPdfRow[] = month.weeklySplit.flatMap((day): TrainingPlanPdfRow[] => {
      if (day.type === 'workout') {
        return (day.exercises ?? []).map((ex) => {
          const logged = latestWeightForExercise(progressSets, ex.id);
          const carico = logged != null ? `Ultimo carico: ${logged}kg` : ex.suggestedKg != null ? `Consigliato: ${ex.suggestedKg}kg` : '—';
          return { weekday: day.weekday, dayTitle: day.title, name: ex.name, sets: ex.sets, reps: ex.reps, rest: restLabel(ex.restSec), tempo: ex.tempo, carico };
        });
      }
      if (day.type === 'cardio') {
        return [{ weekday: day.weekday, dayTitle: day.title, name: day.note ?? 'Corsa', sets: null, reps: null, rest: null, tempo: null, carico: null }];
      }
      return [];
    });
    await exportTrainingPlanPdf({
      userName,
      goalNote: `Obiettivo: ${labelFor(findQuestion('goal'), answers.goal) ?? ''}`,
      totalMonths: plan.durationMonths,
      monthIndex,
      monthTitle: month.title,
      monthFocus: month.focusNote,
      rows,
    });
  };

  return (
    <PlanView
      kind="training"
      plan={plan}
      title={plan.source === 'custom' ? (plan.ownBuilt ? 'Il tuo programma' : 'La tua scheda') : GOAL_NAME[goal]}
      description={plan.source === 'custom' ? `${plan.ownBuilt ? 'Il programma che hai creato' : 'La scheda che hai caricato'}: l’app la segue così com’è e adatta dieta e calorie ai tuoi allenamenti.` : TRAINING_GOAL_COPY[goal].why}
      objective={TRAINING_GOAL_TEXT[goal]}
      phaseDetail={TRAINING_PHASE_DETAIL}
      monthStats={(monthIndex) => {
        const split = monthOf(monthIndex).weeklySplit;
        const workouts = split.filter((d) => d.type === 'workout');
        const runs = split.filter((d) => d.type === 'cardio').length;
        const exercises = workouts.length > 0 ? Math.round(workouts.reduce((sum, d) => sum + (d.exercises?.length ?? 0), 0) / workouts.length) : 0;
        return [
          { icon: 'barbell', label: 'Sedute/sett.', value: workouts.length + runs },
          { icon: 'categoryAll', label: 'Esercizi/seduta', value: exercises },
          { icon: 'moon', label: 'Giorni di riposo', value: split.filter((d) => d.type === 'rest').length },
        ];
      }}
      renderDay={(monthIndex, weekday) => {
        const day = monthOf(monthIndex).weeklySplit.find((d) => d.weekday === weekday);
        if (day?.type === 'workout') {
          const exercises = day.exercises ?? [];
          return (
            <>
              <ThemedText style={styles.dayTitle}>{day.title}</ThemedText>
              {day.focus ? (
                <ThemedText type="caption" themeColor="textSecondary">
                  {day.focus}
                  {day.estimatedMinutes ? ` · circa ${day.estimatedMinutes} min` : ''}
                </ThemedText>
              ) : null}
              {exercises.map((ex, i) => (
                <View key={ex.id} style={styles.exerciseBlock}>
                  {ex.blockName && ex.blockName !== exercises[i - 1]?.blockName ? (
                    <ThemedText type="label" themeColor="textSecondary" style={styles.blockLabel}>
                      {ex.blockName}
                    </ThemedText>
                  ) : null}
                  <ExerciseSummaryCard
                    item={{
                      key: ex.id,
                      exerciseId: ex.id,
                      name: ex.name,
                      subtitle: `${ex.sets}×${ex.reps}${ex.rir != null ? ` · RIR ${ex.rir}` : ''} · recupero ${restLabel(ex.restSec)}${ex.technique ? ` · ${ex.technique.label}` : ''}`,
                      sets: ex.sets,
                      reps: ex.reps,
                      tempo: ex.tempo,
                      restLabel: restLabel(ex.restSec),
                      programming: {
                        rir: ex.rir,
                        muscles: ex.primaryMuscle,
                        progression: ex.progression,
                        technique: ex.technique,
                        loadNote: ex.loadNote,
                        reason: ex.orderingReason,
                        cues: ex.cues,
                      },
                    }}
                  />
                </View>
              ))}
            </>
          );
        }
        if (day?.type === 'cardio')
          return <ExerciseSummaryCard item={{ key: day.weekday, name: day.title, subtitle: day.run ? `${day.note ?? ''}\n${day.run.structure}\nIntensità: ${day.run.intensity}` : (day.note ?? '') }} />;
        if (day?.type === 'rest') {
          return (
            <FlatCard radius={24} style={styles.restCard}>
              <View style={styles.restIcon}>
                <Icon name="sleep" size={26} color={theme.text} />
              </View>
              <ThemedText style={styles.dayTitle}>Giorno di riposo</ThemedText>
              <ThemedText type="caption" themeColor="textSecondary" style={styles.center}>
                Il recupero fa parte del piano: dormi bene e resta idratato.
              </ThemedText>
            </FlatCard>
          );
        }
        return null;
      }}
      exportPdf={exportPdf}
      notice={
        plan.rationale && plan.source !== 'custom' ? (
          <View style={{ gap: Spacing.three }}>
            <GlassSurface level="card" radius={Radius.large} style={styles.notice}>
              <ThemedText style={styles.dayTitle}>Perché questa scheda</ThemedText>
              <ThemedText type="caption" themeColor="textSecondary">
                {[plan.rationale.level, plan.rationale.model, plan.rationale.split].filter(Boolean).join(' · ')}
              </ThemedText>
              {plan.rationale.reasons.map((r) => (
                <ThemedText key={r} type="caption">
                  {r}
                </ThemedText>
              ))}
              {plan.rationale.notices.map((n) => (
                <ThemedText key={n} type="caption" style={{ color: theme.danger }}>
                  {n}
                </ThemedText>
              ))}
            </GlassSurface>
            {plan.needsManualReview ? (
              <GlassSurface level="card" radius={Radius.large} style={[styles.notice, { borderColor: theme.danger, borderWidth: 1 }]}>
                <ThemedText style={[styles.dayTitle, { color: theme.danger }]}>Revisione consigliata</ThemedText>
                <ThemedText type="caption" themeColor="textSecondary">
                  Per alcuni gruppi muscolari non c&apos;è un esercizio compatibile con dolori, infortuni o attrezzatura che hai indicato. Parlane con un professionista, o rifai il questionario indicando l&apos;attrezzatura o i vincoli in modo più preciso.
                </ThemedText>
              </GlassSurface>
            ) : null}
          </View>
        ) : plan.needsManualReview ? (
          <GlassSurface level="card" radius={Radius.large} style={[styles.notice, { borderColor: theme.danger, borderWidth: 1 }]}>
            <ThemedText style={[styles.dayTitle, { color: theme.danger }]}>Revisione consigliata</ThemedText>
            <ThemedText type="caption" themeColor="textSecondary">
              Per alcuni giorni non abbiamo trovato un esercizio compatibile con i vincoli che hai indicato (dolori/infortuni/attrezzatura). Ti abbiamo proposto un esercizio a corpo libero sicuro come placeholder:
              parlane con un professionista prima di seguirlo, o rifai il questionario indicando l&apos;attrezzatura o i vincoli in modo più preciso.
            </ThemedText>
          </GlassSurface>
        ) : null
      }
      checkinPendingMonth={checkinPendingMonth}
      onCheckin={onCheckin}
      custom={plan.source === 'custom' ? { onUpdate: () => router.push(plan.ownBuilt ? '/own-workout' : '/custom-workout'), own: plan.ownBuilt } : undefined}
    />
  );
}

/** The Piani page for the nutrition plan. */
export function DietPlanView({
  plan,
  goal,
  checkinPendingMonth,
  onCheckin,
  openMeal,
}: PlanActions & { plan: DietPlan; goal: Goal; /** A meal whose recipe opens as soon as the page shows (Home's "Vedi ricetta"); `n` changes on every request. */ openMeal?: { slotId: string; date: string; n: number } | null }) {
  // The requested meal of the day asked (its weekday in the month being lived), shown in its recipe popup.
  const [recipeMeal, setRecipeMeal] = useState<PlanMeal | null>(null);
  useEffect(() => {
    if (!openMeal) return;
    const month = plan.months.find((m) => m.monthIndex === currentMonthIndex(plan)) ?? plan.months[0];
    const found = month?.weeklySplit[isoMondayIndex(openMeal.date)]?.meals.find((m) => m.slotId === openMeal.slotId);
    if (!found) return;
    // After the tab switch has settled, like every popup.
    const t = setTimeout(() => setRecipeMeal(found), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openMeal?.n]);
  const userName = useUserStore((s) => s.name);
  const ctx = useUserContext();
  const { calibration } = useHealthEnergy();
  const monthOf = (monthIndex: number) => plan.months.find((m) => m.monthIndex === monthIndex) ?? plan.months[0];
  // The measured resting energy once the phone has 3 days of it, the Mifflin–St Jeor estimate until then.
  const basal = Math.round(calibration?.restingKcal ?? bmr(ctx));
  const trainingPlan = usePlanStore((s) => s.trainingPlan);
  const trainingWeekOf = (monthIndex: number) => (trainingPlan?.months.find((m) => m.monthIndex === monthIndex) ?? trainingPlan?.months[0])?.weeklySplit ?? null;
  /** The month's objective from its own numbers (balance, protein g/kg, carbs on/off), so it never disagrees with them. */
  // A month still to come shows no numbers: its calories and macros are only set by the check-in before it.
  const isAhead = (monthIndex: number) => plan.source !== 'custom' && monthIndex > currentMonthIndex(plan);
  const objectiveOf = (monthIndex: number) =>
    isAhead(monthIndex) ? dietMonthAheadObjective(goal) : dietMonthObjective(monthOf(monthIndex), ctx, trainingWeekOf(monthIndex));

  /** The month at a glance: basal metabolism, then the daily calories — split into training and rest days when they differ. */
  const monthSummary = (monthIndex: number): MonthSummaryItem[] => {
    if (isAhead(monthIndex)) return [];
    const m = monthOf(monthIndex);
    const avg = (days: typeof m.weeklySplit) => Math.round(days.reduce((sum, d) => sum + (d.calorieTarget ?? m.calorieTarget), 0) / days.length);
    const on = m.weeklySplit.filter((d) => d.isTrainingDay);
    const off = m.weeklySplit.filter((d) => !d.isTrainingDay);
    // Days of the same kind can differ (each session burns its own): then the figure is their average, and says so.
    const varies = (days: typeof m.weeklySplit) => new Set(days.map((d) => Math.round(d.calorieTarget ?? m.calorieTarget))).size > 1;
    const items: MonthSummaryItem[] = [
      {
        label: 'BMC',
        value: basal,
        caption: 'kcal / giorno',
        title: 'BMC',
        info: 'le calorie che bruci a riposo, solo per le funzioni vitali.',
      },
    ];
    if (on.length > 0 && off.length > 0 && avg(on) !== avg(off)) {
      items.push({
        label: 'Giorni on',
        value: avg(on),
        caption: `${varies(on) ? 'media' : 'kcal'} · ${on.length} gg/sett.`,
        title: 'Giorni on',
        info: 'le calorie da assumere nei giorni in cui ti alleni.',
      });
      items.push({
        label: 'Giorni off',
        value: avg(off),
        caption: `${varies(off) ? 'media' : 'kcal'} · ${off.length} gg/sett.`,
        title: 'Giorni off',
        info: 'le calorie da assumere nei giorni di riposo.',
      });
    } else {
      items.push({
        label: 'Da assumere',
        value: Math.round(m.calorieTarget),
        caption: varies(m.weeklySplit) ? 'kcal · media' : 'kcal / giorno',
        title: 'Calorie da assumere',
        info: 'le calorie da assumere ogni giorno di questo mese.',
      });
    }
    return items;
  };

  const exportPdf = async (monthIndex: number) => {
    const month = monthOf(monthIndex);
    await exportDietPlanPdf({
      userName,
      goalNote: `Obiettivo: ${labelFor(findQuestion('goal'), plan.goal) ?? plan.goal}`,
      totalMonths: plan.durationMonths,
      monthTitle: month.title,
      monthFocus: objectiveOf(monthIndex),
      calorieTarget: month.calorieTarget,
      macroTargetsG: month.macroTargetsG,
      weeklySplit: month.weeklySplit,
    });
  };

  return (
    <>
    <PlanView
      kind="diet"
      plan={plan}
      title={plan.source === 'custom' ? 'La tua dieta' : DIET_STRATEGY[goal]}
      description={plan.source === 'custom' ? 'La dieta che hai caricato: l’app la segue così com’è, senza modificarla.' : DIET_GOAL_COPY[goal].why}
      objective={DIET_GOAL_TEXT[goal]}
      phaseDetail={DIET_PHASE_DETAIL}
      monthSummary={monthSummary}
      monthObjective={objectiveOf}
      renderDay={(monthIndex, weekday) => {
        const day = monthOf(monthIndex).weeklySplit.find((d) => d.weekday === weekday);
        if (!day) return null;
        return (
          <>
            <DietDaySummary day={day} month={monthOf(monthIndex)} />
            {inMealOrder(day.meals).map((meal) => (
              <MealCard
                key={meal.slotId}
                meal={meal}
                onSubstitute={
                  plan.source === 'custom'
                    ? undefined
                    : (itemIndex, foodId) => {
                        const res = usePlanStore.getState().applySubstitution(useOnboardingStore.getState().answers, {
                          monthIndex,
                          dayIndex: monthOf(monthIndex).weeklySplit.indexOf(day),
                          slotId: meal.slotId,
                          itemIndex,
                          substituteFoodId: foodId,
                        });
                        if (!res.ok) Alert.alert(tr('Sostituzione non applicata'), res.reason);
                      }
                }
              />
            ))}
          </>
        );
      }}
      exportPdf={exportPdf}
      footer={
        // The app's own advice (swaps, free meals) belongs to its plan, not to a diet written by someone else.
        plan.source === 'custom' ? undefined : (
        <View style={{ gap: Spacing.two }}>
          <ThemedText style={styles.sectionTitle}>Consigli</ThemedText>
          <InsightCard
            icon="refresh"
            tone="neutral"
            headline="Sostituzioni tra proteine e grassi"
            body="Le fonti proteiche (pollo, tacchino, pesce, uova, legumi) e i grassi (olio EVO, frutta secca, avocado) sono intercambiabili a parità di grammi indicati, se preferisci variare rispetto a quanto proposto."
          />
          <InsightCard
            icon="bolt"
            tone="neutral"
            headline="Se sgarri o salti un pasto"
            body="Niente digiuni compensativi: alleggerisci leggermente il pasto successivo o la giornata dopo, mantenendo la regolarità dei pasti."
          />
          <InsightCard
            icon="alert"
            tone="warning"
            headline="Cosa evitare"
            body="Digiuni prolungati per compensare uno sgarro, bevande zuccherate quotidiane e fritture frequenti: rallentano i risultati più di un pasto occasionale fuori piano."
          />
        </View>
        )
      }
      checkinPendingMonth={checkinPendingMonth}
      onCheckin={onCheckin}
      custom={plan.source === 'custom' ? { onUpdate: () => router.push('/custom-diet') } : undefined}
    />
    <MealRecipeSheet meal={recipeMeal} onClose={() => setRecipeMeal(null)} />
    </>
  );
}

/**
 * The chosen weekday at a glance, right under the week selector: its calories and its macros as one bar split by
 * each macro's share, with dot, name and grams under it (as in Il tuo piano). The same day target Home and Nutrizione read.
 */
function DietDaySummary({ day, month }: { day: DietDayPlan; month: DietMonthPlan }) {
  const theme = useTheme();
  const kcal = Math.round(day.calorieTarget ?? month.calorieTarget);
  const g = day.macroTargetsG ?? month.macroTargetsG;
  const macros = [
    { label: 'Proteine', short: 'P', grams: Math.round(g.protein), kcal: g.protein * 4, color: theme.accent },
    { label: 'Carboidrati', short: 'C', grams: Math.round(g.carbs), kcal: g.carbs * 4, color: theme.brandGreen },
    { label: 'Grassi', short: 'G', grams: Math.round(g.fats), kcal: g.fats * 9, color: theme.brandYellow },
  ];
  return (
    <FlatCard radius={Radius.large} style={styles.daySummary}>
      <View style={styles.dayRow}>
        <View style={styles.dayKcalRow} accessibilityLabel={`${kcal} kcal da assumere`}>
          <CountUpText value={kcal} play format={(n) => Math.round(n).toLocaleString(appLocale())} style={styles.dayKcal} />
          <ThemedText style={styles.dayKcalUnit} themeColor="textSecondary">
            kcal
          </ThemedText>
        </View>
        <View style={styles.macroRow} accessibilityLabel={macros.map((m) => `${m.label} ${m.grams} grammi`).join(', ')}>
          {macros.map((m) => (
            <View key={m.label} style={styles.macroItem}>
              <View style={[styles.macroDot, { backgroundColor: m.color }]} />
              <ThemedText style={styles.macroLabel} themeColor="textSecondary">
                {m.short}
              </ThemedText>
              <ThemedText style={styles.macroValue}>{`${m.grams}g`}</ThemedText>
            </View>
          ))}
        </View>
      </View>
      <View style={styles.splitBar}>
        {macros.map((m) => (
          <View key={m.label} style={{ flex: Math.max(m.kcal, 1), backgroundColor: m.color }} />
        ))}
      </View>
    </FlatCard>
  );
}

const styles = StyleSheet.create({
  daySummary: { paddingHorizontal: 14, paddingVertical: 10, gap: 8 },
  dayRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  dayKcalRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  dayKcal: { fontSize: 20, lineHeight: 24, fontWeight: '600', letterSpacing: -0.4, fontVariant: ['tabular-nums'] },
  dayKcalUnit: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  macroRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  macroItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  macroDot: { width: 6, height: 6, borderRadius: 3 },
  macroLabel: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  macroValue: { fontSize: 13, lineHeight: 17, fontWeight: '600', fontVariant: ['tabular-nums'] },
  splitBar: { flexDirection: 'row', height: 3, borderRadius: 1.5, overflow: 'hidden', gap: 2 },
  dayTitle: { fontSize: 15, lineHeight: 19, fontWeight: '700' },
  exerciseBlock: { gap: Spacing.two },
  blockLabel: { marginTop: Spacing.two },
  sectionTitle: { fontSize: 20, lineHeight: 25, fontWeight: '700', letterSpacing: -0.3 },
  notice: { padding: Spacing.four, gap: Spacing.two },
  restCard: { alignItems: 'center', gap: Spacing.two, padding: Spacing.five },
  restIcon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
});
