import { usePanelColor } from '@/hooks/use-panel-color';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  ZoomIn,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { PrimaryButton } from '@/components/ui/primary-button';
import { BrandMark } from '@/components/ui/brand-mark';
import { GradientCard, OrraBadge, ThinBar, orraText } from '@/components/orra/orra';
import { Orra } from '@/constants/theme';
import { TimingQuick } from '@/constants/motion';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { hapticSelection, hapticSuccess } from '@/lib/haptics';

/**
 * The steps `plan-store.generatePlans` actually performs, in order. The first
 * two have already run by the time this screen can appear (the summary screen
 * builds the user context and the initial targets from the same engine), the
 * third is the slow one — the AI strategy call — and the last two run on its
 * result. Nothing here is a decorative stage: when a step is shown as done,
 * it is done.
 */
const PHASES = [
  { id: 'answers', label: 'Analisi delle risposte', icon: 'checkCircle' as const },
  { id: 'energy', label: 'Calcolo di calorie e macro', icon: 'flame' as const },
  { id: 'strategy', label: 'Strategia del coach su misura', icon: 'sparkle' as const },
  { id: 'build', label: 'Costruzione di dieta e allenamento', icon: 'barbell' as const },
  { id: 'save', label: 'Salvataggio del piano', icon: 'download' as const },
];

/**
 * How the build is shown: each step has its share of the bar and a minimum time on screen, so the percentage starts
 * at 0 and climbs in one continuous, eased line — never a jump to a fixed number. The AI strategy step is the only
 * one that waits for the real work: until generatePlans returns, its bar keeps creeping towards (never reaching) its
 * end, so the screen is never frozen; once the plan is there it finishes and the last two steps run to 100%.
 */
const SHARES = [0.16, 0.2, 0.38, 0.16, 0.1];
const MIN_MS = [950, 1100, 1700, 1000, 800];
const GATE = 2;
/** How fast the strategy bar creeps while the AI call is still running (ms for ~63% of the remaining way). */
const CREEP_MS = 2600;
/** The creep never goes past this share of the strategy step: the last bit waits for the real plan. */
const CREEP_CAP = 0.9;

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

type Build = { phase: number; frac: number; total: number; finished: boolean };

/** The build's clock: requestAnimationFrame on the JS thread, one small state per frame. */
function useBuildProgress({ ready, failed, reduceMotion, onComplete }: { ready: boolean; failed: boolean; reduceMotion: boolean; onComplete?: () => void }): Build {
  const [build, setBuild] = useState<Build>({ phase: 0, frac: 0, total: 0, finished: false });
  const readyRef = useRef(ready);
  const failedRef = useRef(failed);
  const completeRef = useRef(onComplete);
  useEffect(() => {
    readyRef.current = ready;
    failedRef.current = failed;
    completeRef.current = onComplete;
  }, [ready, failed, onComplete]);

  useEffect(() => {
    let raf = 0;
    let done = false;
    let phase = 0;
    let phaseStart = performance.now();
    // in the gated step: when the plan arrived and how far the creep had got by then
    let readyAt: number | null = null;
    let readyFrom = 0;
    let creepFrac = 0;
    const speed = reduceMotion ? 0.35 : 1;

    const tick = (now: number) => {
      if (done) return;
      const elapsed = now - phaseStart;
      const dur = MIN_MS[phase] * speed;
      let frac: number;
      if (phase === GATE && (!readyRef.current || failedRef.current)) {
        // still waiting (or failed: the bar stays where it is)
        if (!failedRef.current) creepFrac = CREEP_CAP * (1 - Math.exp(-elapsed / (CREEP_MS * speed)));
        frac = creepFrac;
      } else if (phase === GATE) {
        if (readyAt == null) {
          readyAt = now;
          readyFrom = creepFrac;
        }
        // whatever is left of the step's minimum time, but at least a short, visible finish
        const left = Math.max(450 * speed, dur - (readyAt - phaseStart));
        frac = readyFrom + (1 - readyFrom) * easeInOut(clamp01((now - readyAt) / left));
      } else {
        frac = easeInOut(clamp01(elapsed / dur));
      }

      const before = SHARES.slice(0, phase).reduce((a, b) => a + b, 0);
      const total = before + SHARES[phase] * frac;

      if (frac >= 1) {
        if (phase === SHARES.length - 1) {
          done = true;
          setBuild({ phase, frac: 1, total: 1, finished: true });
          hapticSuccess();
          setTimeout(() => completeRef.current?.(), reduceMotion ? 150 : 650);
          return;
        }
        hapticSelection();
        phase += 1;
        phaseStart = now;
        readyAt = null;
        creepFrac = 0;
        setBuild({ phase, frac: 0, total, finished: false });
      } else {
        setBuild({ phase, frac, total, finished: false });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      done = true;
      cancelAnimationFrame(raf);
    };
  }, [reduceMotion]);

  return build;
}

export type PlanGenerationScreenProps = {
  isGenerating: boolean;
  /** generatePlans returned without producing the expected plan. */
  failed?: boolean;
  onRetry?: () => void;
  /** Lets the user into the app anyway; their answers are already saved. */
  onContinueAnyway?: () => void;
  /** The bar has reached 100% with the plan ready: time to go in. */
  onComplete?: () => void;
};

export function PlanGenerationScreen({ isGenerating, failed = false, onRetry, onContinueAnyway, onComplete }: PlanGenerationScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const build = useBuildProgress({ ready: !isGenerating, failed, reduceMotion, onComplete });
  // The failure shows once the bar has reached the step that failed, not before.
  const showFailed = failed && build.phase >= GATE;
  const doneCount = build.finished ? PHASES.length : build.phase;
  const pct = Math.round(build.total * 100);

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={[
        styles.root,
        { paddingTop: insets.top + Spacing.four, paddingBottom: insets.bottom + Spacing.four },
      ]}
      showsVerticalScrollIndicator={false}>
      {/* design-new (orra): the two-tone title, the orange card with how far the build is, and one row per step. */}
      <Animated.View entering={reduceMotion ? undefined : FadeInDown.duration(520).easing(Easing.out(Easing.cubic))}>
        <ThemedText style={styles.orraTitle}>
          {showFailed ? 'Piano non' : build.finished ? 'Il tuo piano' : 'Stiamo creando'}
          <ThemedText style={styles.orraTitle} themeColor="textSecondary">{showFailed ? ' completato' : build.finished ? ' è pronto' : ' il tuo piano'}</ThemedText>
        </ThemedText>
      </Animated.View>
      {showFailed ? (
        <Animated.View entering={FadeIn.duration(260)}>
          <ThemedText type="default" themeColor="textSecondary">
            Le tue risposte sono salvate: puoi riprovare subito oppure entrare e generare il piano più tardi dal tuo profilo.
          </ThemedText>
        </Animated.View>
      ) : null}

      <Animated.View entering={reduceMotion ? undefined : FadeInDown.delay(120).duration(560).easing(Easing.out(Easing.cubic))}>
        <GradientCard tone="burn" style={styles.orraCard}>
          <View style={styles.orraCardTop}>
            <View style={styles.orraCardBrand}>
              <BrandMark height={14} color="#FFFFFF" />
              <ThemedText style={orraText.cardTitle}>Piano FitLab</ThemedText>
            </View>
            <OrraBadge label={`${doneCount}/${PHASES.length} fasi`} />
          </View>
          <ThemedText style={styles.orraPct} accessibilityLabel={`${pct} per cento`}>
            {pct}
            <ThemedText style={styles.orraPctUnit}>%</ThemedText>
          </ThemedText>
          <SmoothDashes progress={build.total} segments={PHASES.length * 3} />
        </GradientCard>
      </Animated.View>

      <View style={styles.phases}>
        {PHASES.map((phase, index) => {
          const state: PhaseState =
            showFailed && index === GATE ? 'failed' : index < doneCount ? 'done' : index === build.phase && !showFailed ? 'active' : 'pending';
          return (
            <Animated.View
              key={phase.id}
              entering={reduceMotion ? undefined : FadeInDown.delay(220 + index * 70).duration(480).easing(Easing.out(Easing.cubic))}>
              <PhaseRow label={phase.label} icon={phase.icon} state={state} progress={state === 'done' ? 1 : state === 'pending' ? 0 : build.frac} />
            </Animated.View>
          );
        })}
      </View>

      {showFailed ? (
        <Animated.View entering={FadeIn.duration(260)} style={styles.actions}>
          {onRetry ? <PrimaryButton label="Riprova" icon="refresh" onPress={onRetry} /> : null}
          {onContinueAnyway ? <PrimaryButton label="Entra comunque" variant="ghost" onPress={onContinueAnyway} /> : null}
        </Animated.View>
      ) : null}
    </ScrollView>
  );
}

/** The card's segmented bar, filled continuously: the dash at the front fills part of its length as the build moves. */
function SmoothDashes({ progress, segments }: { progress: number; segments: number }) {
  const filled = clamp01(progress) * segments;
  return (
    <View style={styles.dashRow}>
      {Array.from({ length: segments }, (_, i) => {
        const f = clamp01(filled - i);
        return (
          <View key={i} style={styles.dash}>
            <View style={[styles.dashFill, { width: `${f * 100}%` }]} />
          </View>
        );
      })}
    </View>
  );
}

type PhaseState = 'done' | 'active' | 'pending' | 'failed';

function PhaseRow({ label, icon, state, progress }: { label: string; icon: 'checkCircle' | 'flame' | 'sparkle' | 'barbell' | 'download'; state: PhaseState; progress: number }) {
  const panel = usePanelColor();
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const spin = useSharedValue(0);

  useEffect(() => {
    if (state !== 'active' || reduceMotion) return;
    spin.value = 0;
    spin.value = withRepeat(withTiming(1, { duration: 1100, easing: Easing.linear }), -1, false);
  }, [state, reduceMotion, spin]);

  const opacity = useDerivedValue(
    () => (reduceMotion ? (state === 'pending' ? 0.4 : 1) : withTiming(state === 'pending' ? 0.4 : 1, TimingQuick)),
    [state, reduceMotion]
  );

  const rowStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const spinStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360}deg` }] }));

  const status = state === 'done' ? 'Completato' : state === 'active' ? 'In corso' : state === 'failed' ? 'Errore' : 'In attesa';
  const dot = state === 'active' ? Orra.dot : state === 'done' ? theme.text : state === 'failed' ? theme.danger : theme.textTertiary;
  return (
    <Animated.View style={[styles.phaseRow, { backgroundColor: theme.backgroundElement }, rowStyle]} accessibilityRole="text">
      <View style={[styles.phaseIcon, { backgroundColor: panel }]}>
        {state === 'active' ? (
          <Animated.View key="active" entering={reduceMotion ? undefined : FadeIn.duration(180)} style={spinStyle}>
            <Icon name="refresh" size={16} color="#FFFFFF" />
          </Animated.View>
        ) : state === 'done' ? (
          <Animated.View key="done" entering={reduceMotion ? undefined : ZoomIn.springify().damping(14).stiffness(220)}>
            <Icon name="check" size={16} color="#FFFFFF" />
          </Animated.View>
        ) : (
          <Icon name={state === 'failed' ? 'alert' : icon} size={16} color="#FFFFFF" />
        )}
      </View>
      <View style={{ flex: 1, gap: 6 }}>
        <View style={styles.phaseHead}>
          <ThemedText style={styles.phaseLabel} numberOfLines={1}>
            {label}
          </ThemedText>
          <Animated.View key={status} entering={reduceMotion ? undefined : FadeIn.duration(220)}>
            <ThemedText style={styles.phaseStatus} themeColor="textSecondary">
              <ThemedText style={[styles.phaseStatus, { color: dot }]}>● </ThemedText>
              {status}
            </ThemedText>
          </Animated.View>
        </View>
        <ThinBar progress={progress} />
      </View>
    </Animated.View>
  );
}

/** Accent dots orbiting the FITLAB spark while the plan is being built. */
function OrbitBadge({ failed }: { failed: boolean }) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const rotation = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion || failed) return;
    rotation.value = withRepeat(withTiming(1, { duration: 4200, easing: Easing.linear }), -1, false);
  }, [reduceMotion, failed, rotation]);

  const orbitStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.value * 360}deg` }] }));

  return (
    <View style={styles.badge}>
      {!failed ? (
        <Animated.View style={[StyleSheet.absoluteFill, orbitStyle]}>
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const angle = (i / 6) * Math.PI * 2;
            return (
              <View
                key={i}
                style={[
                  styles.orbitDot,
                  {
                    backgroundColor: theme.accent,
                    opacity: 0.25 + (i / 6) * 0.6,
                    transform: [{ translateX: Math.cos(angle) * 52 }, { translateY: Math.sin(angle) * 52 }],
                  },
                ]}
              />
            );
          })}
        </Animated.View>
      ) : null}
      <View style={styles.badgeDisc}>
        <Icon name={failed ? 'alert' : 'sparkleLine'} size={40} color={failed ? theme.danger : theme.text} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  orraTitle: { fontSize: 42, lineHeight: 44, fontWeight: '500', letterSpacing: -1.8 },
  orraCard: { gap: 10 },
  orraCardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  orraCardBrand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  orraPct: { fontSize: 64, lineHeight: 68, fontWeight: '500', letterSpacing: -2.5, color: '#FFFFFF' },
  orraPctUnit: { fontSize: 22, color: '#FFFFFF' },
  phaseHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  phaseLabel: { flexShrink: 1, fontSize: 14, lineHeight: 18, fontWeight: '600' },
  phaseStatus: { fontSize: 11, lineHeight: 14 },
  root: { flexGrow: 1, paddingHorizontal: 18, justifyContent: 'flex-start', gap: 16 },
  hero: { alignItems: 'center', gap: Spacing.three },
  heading: { gap: Spacing.two, alignItems: 'center' },
  centered: { textAlign: 'center' },
  subtitle: { maxWidth: 340 },
  badge: { width: 112, height: 112, alignItems: 'center', justifyContent: 'center' },
  badgeDisc: { width: 80, height: 80, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  orbitDot: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
    left: '50%',
    top: '50%',
    marginLeft: -5,
    marginTop: -5,
  },
  phases: { gap: 8, width: '100%' },
  dashRow: { flexDirection: 'row', gap: 4, height: 4 },
  dash: { flex: 1, borderRadius: 2, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.35)' },
  dashFill: { height: 4, borderRadius: 2, backgroundColor: '#FFFFFF' },
  track: { height: 6, borderRadius: Radius.pill, overflow: 'hidden' },
  trackFill: { height: '100%', borderRadius: Radius.pill },
  phaseRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 20 },
  phaseIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: Orra.panel, alignItems: 'center', justifyContent: 'center' },
  actions: { gap: Spacing.two, width: '100%', maxWidth: 420, alignSelf: 'center' },
});
