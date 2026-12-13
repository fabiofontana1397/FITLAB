import { StyleSheet, View } from 'react-native';

import { GlassSurface } from '@/components/glass/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { type IconName } from '@/components/ui/icon';
import { IconCircle } from '@/components/orra/orra';
import { Radius, Spacing } from '@/constants/theme';

export type InsightTone = 'positive' | 'warning' | 'neutral';

export type InsightCardProps = {
  icon?: IconName;
  tone?: InsightTone;
  headline: string;
  body: string;
};

// `tone` is still accepted by callers but no longer drawn: the cards carry no coloured dot.
export function InsightCard({ icon = 'sparkle', headline, body }: InsightCardProps) {

  return (
    <GlassSurface level="card" radius={Radius.large} style={styles.wrapper}>
      {/* design-new (orra): no coloured edge — the icon sits in the black circle, no coloured dot by the title. */}
      <View style={styles.body}>
        <IconCircle icon={icon} size={34} />
        <View style={styles.textCol}>
          <View style={styles.titleRow}>
            <ThemedText type="smallBold" style={{ flexShrink: 1 }}>{headline}</ThemedText>
          </View>
          <ThemedText type="caption" themeColor="textSecondary" style={styles.bodyText}>
            {body}
          </ThemedText>
        </View>
      </View>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    overflow: 'hidden',
  },
  accentBar: {
    width: 4,
  },
  body: {
    flex: 1,
    flexDirection: 'row',
    gap: Spacing.three,
    padding: Spacing.three,
    alignItems: 'flex-start',
  },
  iconBubble: {
    width: 32,
    height: 32,
    borderRadius: Radius.small,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  textCol: {
    flex: 1,
    gap: 2,
  },
  bodyText: {
    marginTop: 2,
  },
});
