import { Pressable, StyleSheet, View } from 'react-native';

import { Accordion } from '@/components/motion/accordion';
import { PressableScale } from '@/components/motion/pressable-scale';
import { ThemedText } from '@/components/themed-text';
import { BurnedBadge } from '@/components/training/burned-badge';
import { DoneSwitch } from '@/components/training/done-switch';
import { SwipeToStart } from '@/components/training/swipe-to-start';
import { FlatCard } from '@/components/ui/flat-card';
import { Icon, type IconName } from '@/components/ui/icon';
import { OnBrand } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { PlanPhaseKind } from '@/lib/planning/types';

/** Perceived difficulty of a plan month, from its phase. */
export function difficultyLabel(phase: PlanPhaseKind | undefined): 'Bassa' | 'Media' | 'Alta' {
  if (phase === 'consolidamento') return 'Alta';
  if (phase === 'progressione') return 'Media';
  return 'Bassa';
}

/** The same difficulty, worded as a training level. */
export function levelLabel(phase: PlanPhaseKind | undefined): string {
  const d = difficultyLabel(phase);
  return d === 'Alta' ? 'Livello avanzato' : d === 'Media' ? 'Livello intermedio' : 'Livello base';
}

/** A thin line barbell with no tile behind it, used on the detail page header: black on light, white on dark. */
export function WorkoutBadge({ size = 60 }: { size?: number }) {
  const theme = useTheme();
  return (
    <View style={[styles.badge, { width: size, height: size }]}>
      <Icon name="barbellLine" size={size * 0.7} strokeWidth={1.5} color={theme.text} />
    </View>
  );
}

export type WorkoutSummaryCardProps = {
  title: string;
  minutes: number;
  kcal: number;
  /** A tap on the box: opens the session detail, or unfolds `children` when `expanded` is given. */
  onOpen: () => void;
  /** The exercises unfold under the box (chevron down) instead of opening the sheet. */
  expanded?: boolean;
  /** Under the title on Allenamento: duration and how many exercises, each with its icon. */
  meta?: { icon: IconName; label: string }[];
  /** What unfolds under the box while `expanded`: the session's exercises. */
  children?: React.ReactNode;
  /** Starts the live session (the "Scorri per iniziare" slider at the bottom). Set aside for now: Allenamento only
   * reminds the session and tracks whether it was done (onComplete); the session screen stays in the repo. */
  onStart?: () => void;
  /** Moves this session to today and today's here (the switch button on the days ahead). */
  onSwap?: () => void;
  /** A past day: 'done' gets a small quiet tick, 'missed' only a Recupera button. No coloured frame, no tag. */
  status?: 'done' | 'missed';
  /** Starts the session on the day it was missed ("Recupera"). Set aside with the live session (see onStart). */
  onRecover?: () => void;
  /** The "Da fare | Fatto" switch (today and the past days): marks the session done, or takes the mark back. */
  doneSwitch?: { done: boolean; onChange: (done: boolean) => void };
  /** "Scorri se l'hai fatto": the earlier swipe that marked it done (replaced by doneSwitch, kept for later). */
  onComplete?: () => void;
  /** Done: tapping the green tick marks the session as not done. */
  onUndo?: () => void;
  /** A session was started and left with the X: "Riprendi" reopens it where it stopped. */
  resume?: { elapsedLabel: string; onResume: () => void };
  /** Exercises done out of the session's, shown as a bar while the session is under way. */
  progress?: { done: number; total: number };
};

/** A day's session: its name and its duration + estimated kcal. The whole box opens the session's sheet with every
 * exercise; today's session (and a past one still to do) has the "Scorri se l'hai fatto" slider at the bottom, which
 * marks it done. */
export function WorkoutSummaryCard({ title, minutes, kcal, onOpen, onStart, onSwap, status, onRecover, doneSwitch, onComplete, onUndo, resume, progress, expanded, meta, children }: WorkoutSummaryCardProps) {
  const theme = useTheme();
  const missed = status === 'missed';
  const finished = status === 'done';
  return (
    <FlatCard
      radius={20}
      style={[styles.card, resume && { borderWidth: 1, borderColor: theme.accent }]}>
      <View>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={expanded === undefined ? `Dettagli: ${title}` : `${expanded ? 'Chiudi' : 'Mostra'} gli esercizi: ${title}`}
        accessibilityState={expanded === undefined ? undefined : { expanded }}
        style={StyleSheet.absoluteFill}
      />
      {/* With the switch the row is always as tall as the kcal pill, so the title stays still when the pill loads in. */}
      <View style={[styles.row, doneSwitch ? styles.rowSteady : null]} pointerEvents="box-none">
        <View style={styles.open} pointerEvents="none">
          <View style={styles.textCol}>
            <ThemedText style={styles.title} numberOfLines={1}>
              {title}
            </ThemedText>
            {expanded === undefined ? (
              <View style={styles.statsRow}>
                <View style={styles.stat}>
                  <Icon name="clock" size={15} color={theme.textTertiary} />
                  <ThemedText style={styles.statText}>{minutes} min</ThemedText>
                </View>
                <View style={styles.stat}>
                  <Icon name="flame" size={15} color={theme.accent} />
                  <ThemedText style={styles.statText}>{kcal} kcal</ThemedText>
                </View>
              </View>
            ) : null}
            {progress && progress.total > 0 && (resume || progress.done > 0) && !finished ? (
              <View style={styles.progressRow}>
                <View style={[styles.progressTrack, { backgroundColor: theme.backgroundElement }]}>
                  <View style={[styles.progressFill, { backgroundColor: theme.accent, width: `${Math.min(progress.done / progress.total, 1) * 100}%` }]} />
                </View>
                <ThemedText style={styles.statText} themeColor="textSecondary">
                  {progress.done}/{progress.total} esercizi
                </ThemedText>
              </View>
            ) : null}
          </View>
          {expanded !== undefined || onSwap || finished ? null : (
            <Icon name="chevronRight" size={18} color={theme.textTertiary} />
          )}
        </View>
        {onSwap ? (
          <PressableScale onPress={onSwap} haptic="press" accessibilityRole="button" accessibilityLabel={`Anticipa a oggi: ${title}`}>
            <View style={[styles.play, styles.swap, styles.trailingDisc, { backgroundColor: theme.backgroundElement }]}>
              <Icon name="swap" size={20} color={theme.text} />
            </View>
          </PressableScale>
        ) : finished && doneSwitch && kcal > 0 ? (
          // Done from the switch: the kcal it burned load in where the tick used to be.
          <BurnedBadge kcal={kcal} />
        ) : finished ? (
          // Done: a green disc with a white tick. No frame, no label. Tapped, it takes the mark back.
          <PressableScale
            onPress={onUndo}
            disabled={!onUndo}
            haptic="press"
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Fatto: ${title}. Tocca per segnarlo come non fatto`}>
            <View style={[styles.play, styles.swap, styles.doneDisc, { backgroundColor: theme.brandGreen }]}>
              <Icon name="check" size={17} strokeWidth={2.6} color="#FFFFFF" />
            </View>
          </PressableScale>
        ) : null}
      </View>
      {/* On Allenamento (the box unfolds): duration and exercises; the kcal load in once it is done. */}
      {meta?.length ? (
        <View style={styles.metaRow} pointerEvents="none">
          {meta.map((m) => (
            <View key={m.icon} style={styles.stat}>
              <Icon name={m.icon} size={14} color={theme.textSecondary} />
              <ThemedText style={styles.metaText} themeColor="textSecondary">
                {m.label}
              </ThemedText>
            </View>
          ))}
        </View>
      ) : null}
      {expanded !== undefined && children ? (
        <Accordion open={expanded} style={[styles.unfold, { borderTopColor: theme.border }]}>
          {children}
        </Accordion>
      ) : null}
      {doneSwitch ? <DoneSwitch done={doneSwitch.done} onChange={doneSwitch.onChange} title={title} testID="workout-done-switch" /> : null}
      {onComplete && !finished ? (
        <SwipeToStart
          onStart={onComplete}
          icon="check"
          label="Scorri se l’hai fatto"
          doneLabel="Allenamento fatto"
          accessibilityLabel={`Segna come fatto: ${title}`}
          accessibilityHint="Scorri verso destra per segnare l’allenamento come fatto"
          testID="workout-swipe-done"
        />
      ) : null}
      {onStart && !resume ? (
        <SwipeToStart onStart={onStart} accessibilityLabel={`Inizia allenamento: ${title}`} testID="workout-swipe-start" />
      ) : null}
      {resume ? (
        <PressableScale
          onPress={resume.onResume}
          haptic="press"
          scaleTo={0.97}
          accessibilityRole="button"
          accessibilityLabel={`Riprendi ${title}, ${resume.elapsedLabel} di allenamento`}
          style={[styles.recover, { backgroundColor: theme.accent }]}>
          <Icon name="play" size={13} color={OnBrand.text} />
          <ThemedText style={[styles.recoverLabel, { color: OnBrand.text }]}>Riprendi · {resume.elapsedLabel}</ThemedText>
        </PressableScale>
      ) : null}
      {missed && onRecover ? (
        <PressableScale
          onPress={onRecover}
          haptic="press"
          scaleTo={0.97}
          accessibilityRole="button"
          accessibilityLabel={`Recupera ${title}`}
          style={[styles.recover, { backgroundColor: theme.backgroundElement }]}>
          <Icon name="play" size={13} color={theme.text} />
          <ThemedText style={[styles.recoverLabel, { color: theme.text }]}>Recupera</ThemedText>
        </PressableScale>
      ) : null}
      </View>
    </FlatCard>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
  },
  unfold: {
    marginTop: 12,
    paddingTop: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  rowSteady: {
    minHeight: 34,
  },
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  play: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    // The triangle's weight sits to its left: nudge it so it reads as centred.
    paddingLeft: 3,
  },
  // The switch button is a soft orange disc, no ring, and centred as is.
  swap: { borderWidth: 0, paddingLeft: 0 },
  doneDisc: { width: 30, height: 30, borderRadius: 15 },
  trailingDisc: { width: 44, height: 44, borderRadius: 22 },
  open: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  statsRow: {
    marginTop: 6,
    flexDirection: 'row',
    gap: 14,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  recover: {
    marginTop: 12,
    height: 40,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  recoverLabel: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '700',
  },
  progressRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  progressTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: 6,
    borderRadius: 3,
  },
  metaRow: {
    marginTop: 6,
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 14,
    rowGap: 4,
  },
  metaText: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '500',
  },
  statText: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '500',
  },
});
