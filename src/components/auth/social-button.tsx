import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/lib/i18n';

export const SOCIAL_BUTTON_HEIGHT = 50;

/**
 * "Continua con Google" in FitLab's own pill shape, as Google's branding guidelines allow for a custom button: the
 * full-colour G on the left and the label in the app's type. Used on iOS, Android and web so the two social buttons
 * read as one pair (Apple keeps its own native button on iOS).
 */
export function GoogleButton({ onPress, signIn, busy }: { onPress: () => void; signIn?: boolean; busy?: boolean }) {
  const theme = useTheme();
  const t = useT();
  // Filled, no outline (like the form fields): white on the light page, the raised grey on the dark one.
  const fill = useColorScheme() === 'dark' ? theme.backgroundElement : '#FFFFFF';
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      style={({ pressed }) => [styles.button, { backgroundColor: fill, opacity: pressed ? 0.7 : 1 }]}
    >
      {busy ? <ActivityIndicator color={theme.text} /> : <GoogleG />}
      <ThemedText style={styles.label}>{t(signIn ? 'social.signInGoogle' : 'social.continueGoogle')}</ThemedText>
    </Pressable>
  );
}

/** Web only: "Continua con Apple" drawn like Apple's own black/white button (on iOS the native button is used instead). */
export function AppleButton({ onPress, signIn }: { onPress: () => void; signIn?: boolean }) {
  const theme = useTheme();
  const t = useT();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.button, { backgroundColor: theme.text, opacity: pressed ? 0.8 : 1 }]}
    >
      <AppleLogo color={theme.background} />
      <ThemedText style={[styles.label, { color: theme.background }]}>{t(signIn ? 'social.signInApple' : 'social.continueApple')}</ThemedText>
    </Pressable>
  );
}

/** The thin "oppure con email" rule between the social buttons and the email ones. */
export function OrEmailDivider() {
  const theme = useTheme();
  const t = useT();
  return (
    <View style={styles.dividerRow}>
      <View style={[styles.line, { backgroundColor: theme.border }]} />
      <ThemedText type="caption" themeColor="textSecondary">
        {t('social.orEmail')}
      </ThemedText>
      <View style={[styles.line, { backgroundColor: theme.border }]} />
    </View>
  );
}

function GoogleG() {
  return (
    <Svg width={18} height={18} viewBox="0 0 48 48" accessibilityElementsHidden importantForAccessibility="no">
      <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  );
}

function AppleLogo({ color }: { color: string }) {
  return (
    <Svg width={17} height={20} viewBox="0 0 17 20" accessibilityElementsHidden importantForAccessibility="no">
      <Path
        fill={color}
        d="M14.06 10.62c-.02-2.23 1.82-3.3 1.9-3.35-1.04-1.52-2.65-1.72-3.22-1.75-1.37-.14-2.68.81-3.37.81-.7 0-1.77-.79-2.9-.77-1.49.02-2.87.87-3.64 2.2-1.55 2.69-.4 6.67 1.11 8.85.74 1.07 1.62 2.27 2.77 2.22 1.11-.04 1.53-.72 2.88-.72 1.34 0 1.72.72 2.9.7 1.2-.02 1.96-1.09 2.69-2.16.85-1.24 1.2-2.44 1.22-2.5-.03-.01-2.33-.9-2.34-3.53zM11.85 4.07c.61-.74 1.03-1.77.91-2.8-.88.04-1.95.59-2.58 1.33-.57.66-1.07 1.71-.93 2.72.98.08 1.99-.5 2.6-1.25z"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  button: {
    height: SOCIAL_BUTTON_HEIGHT,
    borderRadius: SOCIAL_BUTTON_HEIGHT / 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    alignSelf: 'stretch',
  },
  label: { fontSize: 16, lineHeight: 20, fontWeight: '600' },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  line: { flex: 1, height: StyleSheet.hairlineWidth },
});
