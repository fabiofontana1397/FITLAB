import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, useReducedMotion, withTiming } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { TimingQuick } from '@/constants/motion';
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
};

/**
 * Back button + progress bar, pinned above every question. The bar animates
 * to its new width rather than jumping, so a conditional question appearing
 * (which lengthens the path and therefore *lowers* the percentage) reads as
 * the path growing instead of as progress being taken away.
 */
export function OnboardingHeader({ progress, onBack, kicker, onSkip }: OnboardingHeaderProps) {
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
});
