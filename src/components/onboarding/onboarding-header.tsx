import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, useReducedMotion, withTiming } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { TimingQuick } from '@/constants/motion';
import { MONO_FONT_FAMILY } from '@/constants/fonts';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type OnboardingHeaderProps = {
  /** 0 → 1 along the path actually being walked (see lib/questionnaire/flow.ts). */
  progress: number;
  onBack?: () => void;
  /** "Profilo fisico · 1/8" — which part of the questionnaire this screen belongs to. */
  kicker?: string;
  /** "Salta" on the right, for screens that can be passed over (the health connection). */
  onSkip?: () => void;
  /** The bar in parts (Tu, Dieta, Allenamento), each filling along its own questions. Replaces `progress` when given. */
  segments?: { phase: 'base' | 'diet' | 'training'; progress: number }[];
};

const PHASE_LABEL = { base: 'Tu', diet: 'Dieta', training: 'Allenamento' } as const;

/**
 * Back button + progress bar, pinned above every question. The bar animates
 * to its new width rather than jumping, so a conditional question appearing
 * (which lengthens the path and therefore *lowers* the percentage) reads as
 * the path growing instead of as progress being taken away.
 */
export function OnboardingHeader({ progress, onBack, kicker, onSkip, segments }: OnboardingHeaderProps) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const clamped = Math.min(1, Math.max(0, progress));
  const animated = useDerivedValue(() => (reduceMotion ? clamped : withTiming(clamped, TimingQuick)), [clamped, reduceMotion]);

  const fillStyle = useAnimatedStyle(() => ({ width: `${animated.value * 100}%` }));
  const [trackW, setTrackW] = useState(0);

  return (
    <View style={styles.root}>
      <View style={styles.row}>
        {onBack ? (
          <Pressable
            onPress={onBack}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Torna alla domanda precedente"
            style={[styles.backButton, { backgroundColor: theme.iconButton }]}>
            <Icon name="arrowBack" size={18} color={theme.text} />
          </Pressable>
        ) : (
          <View style={styles.backButton} />
        )}
        {segments && segments.length > 0 ? (
          <View style={styles.parts} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}>
            {segments.map((seg) => {
              const active = seg.progress > 0 && seg.progress < 1;
              return (
                <View key={seg.phase} style={styles.part}>
                  <PartBar progress={seg.progress} track={theme.backgroundSelected === '#FFFFFF' ? '#D6D6D9' : theme.backgroundSelected} fill={theme.text} />
                  <ThemedText style={[styles.partLabel, { color: active || seg.progress >= 1 ? theme.text : theme.textTertiary }]} numberOfLines={1}>
                    {PHASE_LABEL[seg.phase].toUpperCase()}
                  </ThemedText>
                </View>
              );
            })}
          </View>
        ) : (
          <>
        {/* design-new (orra): a segmented line — grey dashes, filled in ink as the path goes on. */}
        <View
          style={styles.track}
          onLayout={(e) => setTrackW(e.nativeEvent.layout.width)}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}>
          <Dashes color={theme.backgroundSelected === '#FFFFFF' ? '#D6D6D9' : theme.backgroundSelected} width={trackW} />
          <Animated.View style={[styles.fill, fillStyle]}>
            <Dashes color={theme.text} width={trackW} />
          </Animated.View>
        </View>
          </>
        )}
        {onSkip ? (
          <Pressable onPress={onSkip} hitSlop={10} accessibilityRole="button" style={[styles.skip, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="smallBold">Salta</ThemedText>
          </Pressable>
        ) : null}
      </View>
      {kicker ? (
        <ThemedText type="label" themeColor="textSecondary" style={styles.kicker}>
          {kicker}
        </ThemedText>
      ) : null}
    </View>
  );
}

/** One part of the bar: a thin track that fills smoothly to this part's progress. */
function PartBar({ progress, track, fill }: { progress: number; track: string; fill: string }) {
  const reduceMotion = useReducedMotion();
  const p = Math.min(1, Math.max(0, progress));
  const v = useDerivedValue(() => (reduceMotion ? p : withTiming(p, TimingQuick)), [p, reduceMotion]);
  const style = useAnimatedStyle(() => ({ width: `${v.value * 100}%` }));
  return (
    <View style={[styles.partTrack, { backgroundColor: track }]}>
      <Animated.View style={[styles.partFill, { backgroundColor: fill }, style]} />
    </View>
  );
}

const DASHES = 16;
function Dashes({ color, width }: { color: string; width: number }) {
  return (
    <View style={[styles.dashes, { width }]}>
      {Array.from({ length: DASHES }, (_, i) => (
        <View key={i} style={[styles.dash, { backgroundColor: color }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  dashes: { position: 'absolute', left: 0, top: 0, bottom: 0, flexDirection: 'row', gap: 5 },
  dash: { flex: 1, borderRadius: 2 },
  root: { gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  backButton: { width: 40, height: 40, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  skip: { height: 36, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  track: { flex: 1, height: 4 },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, overflow: 'hidden' },
  kicker: { marginLeft: 40 + Spacing.three },
  parts: { flex: 1, flexDirection: 'row', gap: 6, paddingTop: 14 },
  part: { flex: 1, minWidth: 0, gap: 5 },
  partTrack: { height: 4, borderRadius: 2, overflow: 'hidden' },
  partFill: { height: 4, borderRadius: 2 },
  partLabel: { fontFamily: MONO_FONT_FAMILY, fontSize: 8, lineHeight: 10, letterSpacing: 1 },
});
