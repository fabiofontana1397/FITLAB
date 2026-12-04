import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SocialAuthButtons } from '@/components/auth/social-auth-buttons';
import { ThemedText } from '@/components/themed-text';
import { BrandWordmark } from '@/components/ui/brand-wordmark';
import { FadeInView } from '@/components/ui/fade-in-view';
import { LanguageSwitch } from '@/components/ui/language-switch';
import { PrimaryButton } from '@/components/ui/primary-button';
import { Layout, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/lib/i18n';

/**
 * Welcome: only the brand and the ways in. The logo with "Build your best" sits in the middle of the screen (where the
 * launch screen's logo was a moment before), the language switch in the top-right corner, and at the bottom Apple,
 * Google, "Crea un account" and "Accedi".
 */
export default function WelcomeScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const t = useT();

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <View style={[styles.page, { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.three }]}>
        <FadeInView style={styles.topBar}>
          <LanguageSwitch />
        </FadeInView>

        <FadeInView style={styles.brand}>
          <BrandWordmark name tagline height={56} />
        </FadeInView>

        <FadeInView delay={250} style={styles.actions}>
          <SocialAuthButtons />
          <PrimaryButton label={t('welcome.createAccount')} onPress={() => router.push('/register')} />
          <Pressable onPress={() => router.push('/login')} hitSlop={8} accessibilityRole="button" style={styles.loginRow}>
            <ThemedText type="small" themeColor="textSecondary">
              {t('welcome.haveAccount')}{' '}
            </ThemedText>
            <ThemedText type="smallBold" style={[styles.textLink, { color: theme.text }]}>
              {t('welcome.signIn')}
            </ThemedText>
          </Pressable>
        </FadeInView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Text links are ink, underlined: orange is kept for buttons only.
  textLink: { textDecorationLine: 'underline' },
  root: { flex: 1, alignItems: 'center' },
  page: { flex: 1, width: '100%', maxWidth: MaxContentWidth, paddingHorizontal: Layout.screenGutter },
  topBar: { alignItems: 'flex-end' },
  brand: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  actions: { gap: 10 },
  loginRow: { flexDirection: 'row', alignSelf: 'center', alignItems: 'center', paddingTop: Spacing.two },
});
