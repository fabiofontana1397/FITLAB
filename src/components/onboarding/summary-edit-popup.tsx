import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { GlassPopup } from '@/components/glass/glass-popup';
import { EquipmentPicker } from '@/components/onboarding/equipment-picker';
import { QuestionRenderer } from '@/components/onboarding/question-renderer';
import { WeekPlanner, weekPlanComplete } from '@/components/onboarding/week-planner';
import { YesNoText } from '@/components/onboarding/yes-no-text';
import { ThemedText } from '@/components/themed-text';
import { PrimaryButton } from '@/components/ui/primary-button';
import { Spacing } from '@/constants/theme';
import { buildUserContext } from '@/domain/user-context';
import { hapticSuccess } from '@/lib/haptics';
import { screenTitle } from '@/lib/questionnaire/presentation';
import type { Question } from '@/lib/questionnaire/schema';
import { isAnswered } from '@/lib/questionnaire/step-questions';
import type { AnswerValue } from '@/store/onboarding-store';

/** What a summary row edits: one question, or a yes/no question with the text that goes with "yes". */
export type SummaryEditTarget = { question: Question; textId?: string };

export type SummaryEditPopupProps = {
  target: SummaryEditTarget | null;
  answers: Record<string, AnswerValue>;
  onClose: () => void;
  /** The changed answers, applied all together. */
  onSave: (changes: Record<string, AnswerValue>) => void;
};

/**
 * Changing one answer of the summary in place: a popup from the bottom with the same widget as the question, on a
 * draft. Salva applies it and the person stays on the summary, without walking the questionnaire again.
 */
export function SummaryEditPopup({ target, answers, onClose, onSave }: SummaryEditPopupProps) {
  return (
    <GlassPopup visible={target != null} onClose={onClose} style={styles.card}>
      {target ? <EditBody key={target.question.id} target={target} answers={answers} onSave={onSave} /> : null}
    </GlassPopup>
  );
}

function EditBody({ target, answers, onSave }: { target: SummaryEditTarget; answers: Record<string, AnswerValue>; onSave: (changes: Record<string, AnswerValue>) => void }) {
  const { question, textId } = target;
  const [draft, setDraft] = useState<Record<string, AnswerValue>>(answers);
  const set = (id: string, value: AnswerValue) => setDraft((d) => ({ ...d, [id]: value }));
  const value = draft[question.id];

  const complete = textId
    ? value === 'no' || (value === 'yes' && String(draft[textId] ?? '').trim().length > 0)
    : question.type === 'weekPlan'
      ? weekPlanComplete(draft.weekPlan, draft.activitiesPracticed)
      : question.optional || isAnswered(question, value);
  // The same checks as the summary (e.g. a goal weight on the wrong side of today's), only for this answer.
  const issue = useMemo(() => {
    const fields = new Set([question.id, ...(textId ? [textId] : [])]);
    return buildUserContext(draft).issues.find((i) => i.severity === 'error' && fields.has(i.field)) ?? null;
  }, [draft, question.id, textId]);

  const save = () => {
    const ids = [question.id, ...(textId ? [textId] : []), ...(question.type === 'weekPlan' ? ['activitiesPracticed'] : [])];
    const changes: Record<string, AnswerValue> = {};
    for (const id of ids) if (draft[id] !== answers[id]) changes[id] = draft[id];
    hapticSuccess();
    onSave(changes);
  };

  return (
    <View style={styles.body}>
      <ThemedText style={styles.title}>{screenTitle(question).trim()}</ThemedText>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} bounces={false}>
        {textId ? (
          <YesNoText
            has={value}
            text={draft[textId]}
            onHas={(v) => set(question.id, v)}
            onText={(v) => set(textId, v)}
            placeholder={question.id === 'hasPain' ? 'Quali? Es. dolore alla spalla, niente squat' : 'Quali? Es. lattosio, frutta a guscio'}
            textLabel={question.id === 'hasPain' ? 'Quali dolori, infortuni o esercizi' : 'Quali allergie o intolleranze'}
          />
        ) : question.type === 'weekPlan' ? (
          <WeekPlanner value={draft.weekPlan} activities={draft.activitiesPracticed} answers={draft} onChange={(v) => set('weekPlan', v)} />
        ) : question.id === 'equipment' ? (
          <EquipmentPicker question={question} value={draft.equipment} onChange={(v) => set('equipment', v)} />
        ) : (
          <QuestionRenderer question={question} value={value} onChange={(v) => set(question.id, v)} answers={draft} />
        )}
      </ScrollView>
      {issue ? (
        <ThemedText type="caption" themeColor="textSecondary" style={styles.issue}>
          {issue.message}
        </ThemedText>
      ) : null}
      <PrimaryButton label="Salva" onPress={save} disabled={!complete || issue != null} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingTop: Spacing.five },
  body: { gap: Spacing.four, flexShrink: 1 },
  title: { textAlign: 'center', fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.2 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  scrollContent: { paddingVertical: Spacing.one },
  issue: { textAlign: 'center' },
});
