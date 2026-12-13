import { useContext } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { HeaderScrollContext } from '@/components/screen-scroll';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { LiquidGlassButton } from '@/components/glass/liquid-glass';
import { ThemedText } from '@/components/themed-text';
import { BrandMark } from '@/components/ui/brand-mark';
import { Icon } from '@/components/ui/icon';
import { HeaderMenu } from '@/components/ui/header-menu';
import { useTheme } from '@/hooks/use-theme';
import { MonoLabel } from '@/components/orra/orra';
import { ColorSchemeOverride } from '@/hooks/color-scheme-override';

/** Below this width everything on the line steps down so the title still fits. */
const NARROW = 360;

export type TabHeaderProps = {
  title: string;
  /** Small grey line (Home: the selected day's full date) — shown as the mono path above the title. */
  subtitle?: string;
  /** The mono path next to the mark; defaults to the subtitle, then the title. */
  breadcrumb?: string;
  /** Shows the calendar button before the menu; omit it on pages with no calendar. */
  onCalendarPress?: () => void;
  /** On a page opened from the menu (Profilo, Notifiche, Impostazioni): a back button takes the logo's place. */
  onBack?: () => void;
  /** design-new: the page's scroll offset; when given, the big title folds away as the page scrolls. */
  collapseOn?: SharedValue<number>;
  /** The scheme of the calendar and menu buttons alone, when the header sits on a surface of another scheme
   * (Nutrizione: the title is white on the black hero, the buttons stay as on every other page). */
  actionsScheme?: 'light' | 'dark';
};

/**
 * The top bar of every main page, all on one line: the FitLab mark and the
 * page title (with an optional line under it) on the left; on the right the
 * calendar (when the page has one) and the menu (Profilo, Notifiche, Impostazioni).
 */
export function TabHeader({ title, subtitle, breadcrumb, onCalendarPress, onBack, collapseOn, actionsScheme }: TabHeaderProps) {
  const theme = useTheme();
  const narrow = useWindowDimensions().width < NARROW;
  const size = narrow ? 36 : 40;
  const iconSize = narrow ? 17 : 18;
  const space = title.indexOf(' ');
  const head = space > 0 ? title.slice(0, space) : title;
  const tail = space > 0 ? title.slice(space) : '';
  const fromPage = useContext(HeaderScrollContext);
  const foldOn = collapseOn ?? fromPage;
  const titleH = narrow ? 40 : 48;
  const fold = useAnimatedStyle(() => {
    if (!foldOn) return {};
    const y = Math.max(0, foldOn.value);
    return {
      height: interpolate(y, [0, 70], [titleH, 0], Extrapolation.CLAMP),
      opacity: interpolate(y, [0, 45], [1, 0], Extrapolation.CLAMP),
      marginTop: interpolate(y, [0, 70], [0, -8], Extrapolation.CLAMP),
    };
  });
  // design-new (orra): a thin top line — the mark and a mono path — with the round buttons, then the page title,
  // big and in two tones (first word in full ink, the rest in grey).
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        {onBack ? (
          <LiquidGlassButton onPress={onBack} hitSlop={8} scaleTo={0.9} accessibilityLabel="Indietro" size={size}>
            <Icon name="arrowBack" size={iconSize + 1} color={theme.text} />
          </LiquidGlassButton>
        ) : (
          <BrandMark height={narrow ? 16 : 18} />
        )}
        <MonoLabel style={styles.crumb} color={theme.textSecondary}>
          {`/ ${breadcrumb ?? subtitle ?? title}`}
        </MonoLabel>
        <ColorSchemeOverride.Provider value={actionsScheme ?? null}>
          <HeaderActions size={size} iconSize={iconSize} narrow={narrow} onCalendarPress={onCalendarPress} />
        </ColorSchemeOverride.Provider>
      </View>
      <Animated.View style={[{ overflow: 'hidden' }, fold]}>
        <ThemedText style={[styles.title, narrow && styles.titleNarrow]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
          {head}
          {tail ? <ThemedText style={[styles.title, narrow && styles.titleNarrow]} themeColor="textSecondary">{tail}</ThemedText> : null}
        </ThemedText>
      </Animated.View>
    </View>
  );
}

/** The calendar and the menu: their own component, so they read the colours of the scheme given around them. */
function HeaderActions({ size, iconSize, narrow, onCalendarPress }: { size: number; iconSize: number; narrow: boolean; onCalendarPress?: () => void }) {
  const theme = useTheme();
  return (
    <View style={[styles.actions, narrow && styles.actionsNarrow]}>
      {onCalendarPress ? (
        <LiquidGlassButton onPress={onCalendarPress} hitSlop={8} scaleTo={0.9} accessibilityLabel="Apri calendario" size={size}>
          <Icon name="calendar" size={iconSize} color={theme.text} />
        </LiquidGlassButton>
      ) : null}
      <HeaderMenu size={size} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 14, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  crumb: { flex: 1, minWidth: 0 },
  title: { fontSize: 44, lineHeight: 48, fontWeight: '500', letterSpacing: -2 },
  titleNarrow: { fontSize: 36, lineHeight: 40, letterSpacing: -1.6 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  actionsNarrow: { gap: 6 },
});
