import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, useColorScheme } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { RevealTitle, titleRevealMs } from '@/components/onboarding/reveal-title';
import { ThemedText } from '@/components/themed-text';
import { FadeInView } from '@/components/ui/fade-in-view';
import { Radius, Spacing } from '@/constants/theme';
import { baselineKcal } from '@/domain/energy';
import { buildUserContext } from '@/domain/user-context';
import { useTheme } from '@/hooks/use-theme';

const TITLE = 'Il tuo fabbisogno';
const thousands = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** Counts from 0 to `to` with an ease-out, starting after `delay` ms (immediately with reduce motion). */
function useCountUp(to: number, delay: number, duration = 1100) {
  const reduce = useReducedMotion();
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (reduce) return;
    let raf = 0;
    let start = 0;
    const timer = setTimeout(() => {
      const step = (t: number) => {
        if (!start) start = t;
        const k = Math.min(1, (t - start) / duration);
        setValue(Math.round(to * (1 - Math.pow(1 - k, 3))));
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, delay);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [to, delay, duration, reduce]);
  return reduce ? to : value;
}

/**
 * After the base questions, before the plan choice: what the person burns in a day without training (Mifflin BMR +
 * everyday activity, domain/energy.ts). Training is added by the plan once the sessions are known.
 */
export function EnergyReveal({ answers }: { answers: Record<string, unknown> }) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const base = useMemo(() => baselineKcal(buildUserContext(answers)), [answers]);
  const start = titleRevealMs(TITLE.split(' ').length);
  const total = useCountUp(base.total, start);
  const fill = dark ? theme.backgroundElement : '#FFFFFF';

  return (
    <View style={styles.root}>
      <RevealTitle text={TITLE} style={styles.title} />
      <View style={styles.center}>
        <View style={styles.hero} accessible accessibilityLabel={`${base.total} chilocalorie al giorno`}>
          <ThemedText style={styles.number}>{thousands(total)}</ThemedText>
          <ThemedText type="default" themeColor="textSecondary">
            kcal al giorno
          </ThemedText>
        </View>
        <FadeInView delay={start + 700} style={[styles.box, { backgroundColor: fill }]}>
          <Row label="Metabolismo basale" value={base.resting} />
          <View style={[styles.rule, { backgroundColor: theme.border }]} />
          <Row label="Attività quotidiana" value={base.everyday} />
        </FadeInView>
      </View>
    </View>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.row}>
      <ThemedText type="small">{label}</ThemedText>
      <ThemedText type="smallBold">{thousands(value)} kcal</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, gap: Spacing.three, paddingTop: Spacing.four },
  title: { textAlign: 'center', fontSize: 28, lineHeight: 34, letterSpacing: 0 },
  center: { flex: 1, justifyContent: 'center', gap: Spacing.three },
  hero: { alignItems: 'center', marginBottom: Spacing.three },
  number: { fontSize: 64, lineHeight: 72, fontWeight: '700', fontVariant: ['tabular-nums'] },
  box: { borderRadius: Radius.large, padding: Spacing.three, gap: Spacing.two },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rule: { height: StyleSheet.hairlineWidth },
});
