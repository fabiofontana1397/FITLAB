import { usePanelColor } from '@/hooks/use-panel-color';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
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
import { DashedBar, GradientCard, OrraBadge, ThinBar, orraText } from '@/components/orra/orra';
import { Orra } from '@/constants/theme';
import { TimingQuick } from '@/constants/motion';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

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

/** How many phases are complete: 2 while the AI call is in flight, all of
 * them once generatePlans has returned with a plan. Never interpolated. */
const PHASES_DONE_WHILE_GENERATING = 2;

export type PlanGenerationScreenProps = {
  isGenerating: boolean;
  /** generatePlans returned without producing the expected plan. */
  failed?: boolean;
  onRetry?: () => void;
  /** Lets the user into the app anyway; their answers are already saved. */
  onContinueAnyway?: () => void;
};

export function PlanGenerationScreen({ isGenerating, failed = false, onRetry, onContinueAnyway }: PlanGenerationScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  // A failed run stops where the AI strategy call did: the two phases that
  // genuinely completed before it stay complete, the rest never ran.
  const done = isGenerating || failed ? PHASES_DONE_WHILE_GENERATING : PHASES.length;
  const activeIndex = isGenerating ? PHASES_DONE_WHILE_GENERATING : -1;

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={[
        styles.root,
        { paddingTop: insets.top + Spacing.four, paddingBottom: insets.bottom + Spacing.four },
      ]}
      showsVerticalScrollIndicator={false}>
      {/* design-new (orra): the two-tone title, the orange card with how far the build is, and one row per step. */}
      <ThemedText style={styles.orraTitle}>
        {failed ? 'Piano non' : 'Stiamo creando'}
        <ThemedText style={styles.orraTitle} themeColor="textSecondary">{failed ? ' completato' : ' il tuo piano'}</ThemedText>
      </ThemedText>
      {failed ? (
        <ThemedText type="default" themeColor="textSecondary">
          Le tue risposte sono salvate: puoi riprovare subito oppure entrare e generare il piano più tardi dal tuo profilo.
        </ThemedText>
      ) : null}

      <GradientCard tone="burn" style={styles.orraCard}>
        <View style={styles.orraCardTop}>
          <View style={styles.orraCardBrand}>
            <BrandMark height={14} color="#FFFFFF" />
            <ThemedText style={orraText.cardTitle}>Piano FitLab</ThemedText>
          </View>
          <OrraBadge label={`${done}/${PHASES.length} fasi`} />
        </View>
        <ThemedText style={styles.orraPct}>
          {Math.round((done / PHASES.length) * 100)}
          <ThemedText style={styles.orraPctUnit}>%</ThemedText>
        </ThemedText>
        <DashedBar progress={done / PHASES.length} segments={PHASES.length * 3} />
      </GradientCard>

      <View style={styles.phases}>
        {PHASES.map((phase, index) => (
          <PhaseRow
            key={phase.id}
            label={phase.label}
            icon={phase.icon}
            state={failed && index === PHASES_DONE_WHILE_GENERATING ? 'failed' : index < done ? 'done' : index === activeIndex ? 'active' : 'pending'}
          />
        ))}
      </View>

      {failed ? (
        <View style={styles.actions}>
          {onRetry ? <PrimaryButton label="Riprova" icon="refresh" onPress={onRetry} /> : null}
          {onContinueAnyway ? <PrimaryButton label="Entra comunque" variant="ghost" onPress={onContinueAnyway} /> : null}
        </View>
      ) : null}
    </ScrollView>
  );
}

function PhaseRow({ label, icon, state }: { label: string; icon: 'checkCircle' | 'flame' | 'sparkle' | 'barbell' | 'download'; state: 'done' | 'active' | 'pending' | 'failed' }) {
  const panel = usePanelColor();
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const spin = useSharedValue(0);

  useEffect(() => {
    if (state !== 'active' || reduceMotion) return;
    spin.value = 0;
    spin.value = withRepeat(withTiming(1, { duration: 1400, easing: Easing.linear }), -1, false);
  }, [state, reduceMotion, spin]);

  const opacity = useDerivedValue(
    () => (reduceMotion ? (state === 'pending' ? 0.4 : 1) : withTiming(state === 'pending' ? 0.4 : 1, TimingQuick)),
    [state, reduceMotion]
  );

  const rowStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const spinStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360}deg` }] }));

  const color = state === 'failed' ? theme.danger : state === 'pending' ? theme.textTertiary : theme.accent;

  const status = state === 'done' ? 'Completato' : state === 'active' ? 'In corso' : state === 'failed' ? 'Errore' : 'In attesa';
  const dot = state === 'active' ? Orra.dot : state === 'done' ? theme.text : state === 'failed' ? theme.danger : theme.textTertiary;
  return (
    <Animated.View style={[styles.phaseRow, { backgroundColor: theme.backgroundElement }, rowStyle]} accessibilityRole="text">
      <View style={[styles.phaseIcon, { backgroundColor: panel }]}>
        {state === 'active' ? (
          <Animated.View style={spinStyle}>
            <Icon name="refresh" size={16} color="#FFFFFF" />
          </Animated.View>
        ) : (
          <Icon name={state === 'failed' ? 'alert' : state === 'done' ? 'check' : icon} size={16} color="#FFFFFF" />
        )}
      </View>
      <View style={{ flex: 1, gap: 6 }}>
        <View style={styles.phaseHead}>
          <ThemedText style={styles.phaseLabel} numberOfLines={1}>
            {label}
          </ThemedText>
          <ThemedText style={styles.phaseStatus} themeColor="textSecondary">
            <ThemedText style={[styles.phaseStatus, { color: dot }]}>● </ThemedText>
            {status}
          </ThemedText>
        </View>
        <ThinBar progress={state === 'done' ? 1 : state === 'active' ? 0.6 : 0} />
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
  track: { height: 6, borderRadius: Radius.pill, overflow: 'hidden' },
  trackFill: { height: '100%', borderRadius: Radius.pill },
  phaseRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 20 },
  phaseIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: Orra.panel, alignItems: 'center', justifyContent: 'center' },
  actions: { gap: Spacing.two, width: '100%', maxWidth: 420, alignSelf: 'center' },
});
