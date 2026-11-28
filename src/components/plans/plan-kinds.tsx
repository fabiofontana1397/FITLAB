import { router } from 'expo-router';
import { Alert, StyleSheet, View } from 'react-native';

import { GlassSurface } from '@/components/glass/glass-surface';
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
import { bmr } from '@/domain/energy';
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
import type { DietPlan, TrainingPlan } from '@/lib/planning/types';
import { findQuestion, labelFor } from '@/lib/questionnaire/schema';
import { useOnboardingStore } from '@/store/onboarding-store';
import { usePlanStore } from '@/store/plan-store';
import { latestWeightForExercise, useTrainingProgressStore } from '@/store/training-progress-store';
import { useUserStore } from '@/store/user-store';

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
export function DietPlanView({ plan, goal, checkinPendingMonth, onCheckin }: PlanActions & { plan: DietPlan; goal: Goal }) {
  const userName = useUserStore((s) => s.name);
  const ctx = useUserContext();
  const { calibration } = useHealthEnergy();
  const monthOf = (monthIndex: number) => plan.months.find((m) => m.monthIndex === monthIndex) ?? plan.months[0];
  // The measured resting energy once the phone has 3 days of it, the Mifflin–St Jeor estimate until then.
  const basal = Math.round(calibration?.restingKcal ?? bmr(ctx));

  /** The month at a glance: basal metabolism, then the daily calories — split into training and rest days when they differ. */
  const monthSummary = (monthIndex: number): MonthSummaryItem[] => {
    const m = monthOf(monthIndex);
    const avg = (days: typeof m.weeklySplit) => Math.round(days.reduce((sum, d) => sum + (d.calorieTarget ?? m.calorieTarget), 0) / days.length);
    const on = m.weeklySplit.filter((d) => d.isTrainingDay);
    const off = m.weeklySplit.filter((d) => !d.isTrainingDay);
    const items: MonthSummaryItem[] = [
      {
        label: 'BMC',
        value: basal,
        caption: 'kcal / giorno',
        title: 'BMC · Metabolismo basale',
        info: 'Le calorie che il tuo corpo brucia a riposo, solo per le funzioni vitali. È la base da cui il piano calcola quanto mangiare.',
      },
    ];
    if (on.length > 0 && off.length > 0 && avg(on) !== avg(off)) {
      items.push({
        label: 'Giorni on',
        value: avg(on),
        caption: `kcal · ${on.length} gg/sett.`,
        title: 'Giorni on',
        info: 'Le calorie da assumere nei giorni in cui ti alleni: un po’ di più, per sostenere l’allenamento e il recupero.',
      });
      items.push({
        label: 'Giorni off',
        value: avg(off),
        caption: `kcal · ${off.length} gg/sett.`,
        title: 'Giorni off',
        info: 'Le calorie da assumere nei giorni di riposo: un po’ di meno, perché senza allenamento il corpo consuma meno energia.',
      });
    } else {
      items.push({
        label: 'Da assumere',
        value: Math.round(m.calorieTarget),
        caption: 'kcal / giorno',
        title: 'Calorie da assumere',
        info: 'Le calorie da assumere ogni giorno di questo mese, uguali nei giorni di allenamento e di riposo.',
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
      monthFocus: month.focusNote,
      calorieTarget: month.calorieTarget,
      macroTargetsG: month.macroTargetsG,
      weeklySplit: month.weeklySplit,
    });
  };

  return (
    <PlanView
      kind="diet"
      plan={plan}
      title={plan.source === 'custom' ? 'La tua dieta' : DIET_STRATEGY[goal]}
      description={plan.source === 'custom' ? 'La dieta che hai caricato: l’app la segue così com’è, senza modificarla.' : DIET_GOAL_COPY[goal].why}
      objective={DIET_GOAL_TEXT[goal]}
      phaseDetail={DIET_PHASE_DETAIL}
      monthSummary={monthSummary}
      monthStats={(monthIndex) => {
        const m = monthOf(monthIndex);
        return [
          { icon: 'flame', label: 'Calorie', value: Math.round(m.calorieTarget), unit: 'kcal' },
          { icon: 'protein', label: 'Proteine', value: Math.round(m.macroTargetsG.protein), unit: 'g' },
          { icon: 'carbs', label: 'Carboidrati', value: Math.round(m.macroTargetsG.carbs), unit: 'g' },
          { icon: 'fats', label: 'Grassi', value: Math.round(m.macroTargetsG.fats), unit: 'g' },
        ];
      }}
      renderDay={(monthIndex, weekday) => {
        const day = monthOf(monthIndex).weeklySplit.find((d) => d.weekday === weekday);
        if (!day) return null;
        return (
          <>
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
                        if (!res.ok) Alert.alert('Sostituzione non applicata', res.reason);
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
  );
}

const styles = StyleSheet.create({
  dayTitle: { fontSize: 15, lineHeight: 19, fontWeight: '700' },
  exerciseBlock: { gap: Spacing.two },
  blockLabel: { marginTop: Spacing.two },
  sectionTitle: { fontSize: 20, lineHeight: 25, fontWeight: '700', letterSpacing: -0.3 },
  notice: { padding: Spacing.four, gap: Spacing.two },
  restCard: { alignItems: 'center', gap: Spacing.two, padding: Spacing.five },
  restIcon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
});
