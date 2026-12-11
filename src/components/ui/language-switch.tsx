import { usePanelColor } from '@/hooks/use-panel-color';
import { Pressable, StyleSheet, View } from 'react-native';

import { Orra } from '@/constants/theme';
import { MONO_FONT_FAMILY } from '@/constants/fonts';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { hapticSelection } from '@/lib/haptics';
import { LANGUAGES, useT } from '@/lib/i18n';
import { useAppStore } from '@/store/app-store';

/** A small IT / EN pill for the top-right corner of Welcome; the same choice lives in Settings → Lingua. */
export function LanguageSwitch() {
  const panel = usePanelColor();
  const theme = useTheme();
  const t = useT();
  const language = useAppStore((s) => s.language);
  const setLanguage = useAppStore((s) => s.setLanguage);

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t('welcome.languageLabel')} style={[styles.pill, { backgroundColor: panel, borderColor: 'transparent' }]}>
      {LANGUAGES.map((l) => {
        const on = l.value === language;
        return (
          <Pressable
            key={l.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={l.label}
            hitSlop={6}
            onPress={() => {
              if (on) return;
              hapticSelection();
              setLanguage(l.value);
            }}
            style={[styles.option, on && { backgroundColor: Orra.pill }]}
          >
            <ThemedText style={[styles.label, { color: on ? Orra.inkOnPill : Orra.inactiveOnDark, fontFamily: MONO_FONT_FAMILY, fontWeight: '400' }]}>{l.short}</ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', borderWidth: StyleSheet.hairlineWidth, borderRadius: 999, padding: 4, gap: 2 },
  option: { minWidth: 44, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  label: { fontSize: 13, lineHeight: 16, fontWeight: '600', letterSpacing: 0.4 },
});
