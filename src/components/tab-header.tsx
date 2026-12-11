import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { LiquidGlassButton } from '@/components/glass/liquid-glass';
import { ThemedText } from '@/components/themed-text';
import { BrandMark } from '@/components/ui/brand-mark';
import { Icon } from '@/components/ui/icon';
import { HeaderMenu } from '@/components/ui/header-menu';
import { useTheme } from '@/hooks/use-theme';

/** Below this width everything on the line steps down so the title still fits. */
const NARROW = 360;

export type TabHeaderProps = {
  title: string;
  /** Small grey line under the title (Home: the selected day's full date). */
  subtitle?: string;
  /** Shows the calendar button before the menu; omit it on pages with no calendar. */
  onCalendarPress?: () => void;
  /** On a page opened from the menu (Profilo, Notifiche, Impostazioni): a back button takes the logo's place. */
  onBack?: () => void;
};

/**
 * The top bar of every main page, all on one line: the FitLab mark and the
 * page title (with an optional line under it) on the left; on the right the
 * calendar (when the page has one) and the menu (Profilo, Notifiche, Impostazioni).
 */
export function TabHeader({ title, subtitle, onCalendarPress, onBack }: TabHeaderProps) {
  const theme = useTheme();
  const narrow = useWindowDimensions().width < NARROW;
  const size = narrow ? 34 : 40;
  const iconSize = narrow ? 17 : 19;
  const space = title.indexOf(' ');
  const head = space > 0 ? title.slice(0, space) : title;
  const tail = space > 0 ? title.slice(space) : '';
  return (
    <View style={[styles.row, narrow && styles.rowNarrow]}>
      {onBack ? (
        <LiquidGlassButton onPress={onBack} hitSlop={8} scaleTo={0.9} accessibilityLabel="Indietro" size={size}>
          <Icon name="arrowBack" size={iconSize + 1} color={theme.text} />
        </LiquidGlassButton>
      ) : (
        <BrandMark height={narrow ? 20 : 24} />
      )}
      <View style={styles.text}>
        {/* design-new: the orra title — first word in full ink, the rest in the secondary grey. */}
        <ThemedText style={[styles.title, narrow && styles.titleNarrow]} numberOfLines={1}>
          {head}
          {tail ? <ThemedText style={[styles.title, narrow && styles.titleNarrow]} themeColor="textSecondary">{tail}</ThemedText> : null}
        </ThemedText>
        {subtitle ? (
          <ThemedText style={[styles.subtitle, narrow && styles.subtitleNarrow]} themeColor="textSecondary" numberOfLines={1}>
            {subtitle}
          </ThemedText>
        ) : null}
      </View>
      <View style={[styles.actions, narrow && styles.actionsNarrow]}>
        {onCalendarPress ? (
          <LiquidGlassButton onPress={onCalendarPress} hitSlop={8} scaleTo={0.9} accessibilityLabel="Apri calendario" size={size}>
            <Icon name="calendar" size={iconSize} color={theme.text} />
          </LiquidGlassButton>
        ) : null}
        <HeaderMenu size={size} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  rowNarrow: { gap: 8 },
  text: { flex: 1, minWidth: 0 },
  title: { fontSize: 28, lineHeight: 32, fontWeight: '500', letterSpacing: -1.1 },
  titleNarrow: { fontSize: 22, lineHeight: 26, letterSpacing: -0.8 },
  subtitle: { fontSize: 13, lineHeight: 17, fontWeight: '400' },
  subtitleNarrow: { fontSize: 13, lineHeight: 17 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  actionsNarrow: { gap: 6 },
});
