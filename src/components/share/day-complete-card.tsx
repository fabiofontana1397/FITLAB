import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { formatKcal } from '@/lib/format-kcal';

/**
 * Nutrizione, once the day is complete (breakfast, lunch and dinner logged, calories within 10% of the goal): a dark box above the
 * meals that says so and opens the sticker to share in a story.
 */
export function DayCompleteCard({ kcal, target, onShare }: { kcal: number; target: number; onShare: () => void }) {
  const pct = target > 0 ? Math.round((kcal / target) * 100) : 0;
  return (
    <Animated.View entering={FadeIn.duration(260)} style={styles.card}>
      <View style={styles.top}>
        <ThemedText style={styles.title}>Giornata completa</ThemedText>
        <Svg width={22} height={22} viewBox="0 0 22 22" accessibilityElementsHidden>
          <Circle cx={11} cy={11} r={11} fill="#B4EA6A" />
          <Path d="M6.5 11.4l3 3 6-6.4" fill="none" stroke="#111111" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </View>
      <ThemedText style={styles.body}>
        Colazione, pranzo e cena tracciati e {formatKcal(kcal)} kcal su {formatKcal(target)}: il {pct}% del target.
      </ThemedText>
      <Pressable
        onPress={onShare}
        accessibilityRole="button"
        accessibilityLabel="Condividi la giornata nelle storie"
        style={({ pressed }) => [styles.button, { opacity: pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
        <Icon name="share" size={17} color="#111111" />
        <ThemedText style={styles.buttonText}>Condividi nelle storie</ThemedText>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#1C1C1E', borderRadius: 24, borderCurve: 'continuous', padding: 16, gap: 10 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 17, lineHeight: 22, fontWeight: '600', color: '#FFFFFF' },
  body: { fontSize: 14, lineHeight: 19, color: '#A1A1A6' },
  button: { height: 44, borderRadius: 22, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 2 },
  buttonText: { fontSize: 15, lineHeight: 20, fontWeight: '600', color: '#111111' },
});
