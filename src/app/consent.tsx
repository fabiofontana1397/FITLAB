import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AuthShell } from '@/components/auth/auth-shell';
import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { PrimaryButton } from '@/components/ui/primary-button';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { hapticError, hapticSuccess, hapticTap } from '@/lib/haptics';
import { useT, type TranslationKey } from '@/lib/i18n';
import { CONSENT_ITEMS, type ConsentItemId, type LegalDocId } from '@/lib/legal/content';
import { useAppStore } from '@/store/app-store';
import { useAuthStore } from '@/store/auth-store';
import { useConsentStore } from '@/store/consent-store';

/**
 * Consent gate, shown after sign-up and BEFORE the questionnaire (which already collects health data: age, weight,
 * pregnancy, medical conditions). A short health notice (full text one tap away) and three separate, unticked
 * consents: age 18+, Terms + notice, explicit consent to health data (GDPR art. 9.2.a). Each consent shows a short
 * title over its full legal wording. Shown again when the legal texts change version. Declining signs out: the service
 * cannot work without these data. Everything fits on one screen, no scrolling to find the boxes.
 */
export default function ConsentScreen() {
  const theme = useTheme();
  const t = useT();
  const dark = useColorScheme() === 'dark';
  const fill = dark ? theme.backgroundElement : '#FFFFFF';
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const accept = useConsentStore((s) => s.accept);
  const hasOnboarded = useAppStore((s) => s.hasOnboarded);
  const [checked, setChecked] = useState<Record<ConsentItemId, boolean>>({ age: false, terms: false, health: false });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allChecked = CONSENT_ITEMS.every((c) => checked[c.id]);

  const onAccept = async () => {
    if (!allChecked || !user || saving) return;
    setSaving(true);
    const err = await accept(user.id);
    setSaving(false);
    if (err) {
      hapticError();
      setError(err);
      return;
    }
    hapticSuccess();
    router.replace(hasOnboarded ? '/' : '/onboarding');
  };

  const onDecline = async () => {
    await logout();
    router.replace('/welcome');
  };

  const openDoc = (doc: LegalDocId) => router.push({ pathname: '/legal', params: { doc } });
  const link = (key: TranslationKey, doc: LegalDocId) => (
    <Pressable onPress={() => openDoc(doc)} hitSlop={6} accessibilityRole="link">
      <ThemedText type="small" themeColor="textSecondary" style={styles.underline}>
        {t(key)}
      </ThemedText>
    </Pressable>
  );

  return (
    <AuthShell
      title={t('consent.title')}
      subtitle={t('consent.subtitle')}
      footer={
        <>
          <PrimaryButton label={t(saving ? 'consent.saving' : 'consent.accept')} onPress={onAccept} disabled={!allChecked || saving} />
          <Pressable onPress={onDecline} hitSlop={8} accessibilityRole="button" style={styles.declineRow}>
            <ThemedText type="small" themeColor="textSecondary">
              {t('consent.decline')}
            </ThemedText>
          </Pressable>
        </>
      }>
      <View style={styles.notice}>
        <View style={styles.noticeTitle}>
          <Icon name="alert" size={16} color={theme.text} />
          <ThemedText type="smallBold">{t('consent.disclaimerTitle')}</ThemedText>
        </View>
        <ThemedText type="caption" themeColor="textSecondary" style={styles.noticeBody}>
          {t('consent.disclaimerBody')}
        </ThemedText>
        {link('consent.readFull', 'disclaimer')}
      </View>

      <View style={styles.items}>
        {CONSENT_ITEMS.map((item) => {
          const on = checked[item.id];
          return (
            <Pressable
              key={item.id}
              onPress={() => {
                hapticTap();
                setError(null);
                setChecked((c) => ({ ...c, [item.id]: !c[item.id] }));
              }}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              style={[styles.itemRow, { backgroundColor: fill }]}>
              <View style={styles.itemText}>
                <ThemedText type="smallBold">{t(`consent.${item.id}.title`)}</ThemedText>
                {/* The age consent's full wording only repeats its title, so it is not shown twice. */}
                {item.id === 'age' ? null : (
                  <ThemedText type="caption" themeColor="textSecondary">
                    {t(`consent.${item.id}.body`)}
                  </ThemedText>
                )}
              </View>
              {/* Ink, not orange: orange is for buttons only. */}
              <View style={[styles.box, on ? { backgroundColor: theme.text, borderColor: theme.text } : { borderColor: theme.textTertiary }]}>
                {on ? <Icon name="check" size={14} color={theme.background} /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.links}>
        {link('consent.terms', 'terms')}
        <ThemedText type="small" themeColor="textSecondary">
          ·
        </ThemedText>
        {link('consent.privacy', 'privacy')}
      </View>

      {error ? (
        <ThemedText type="small" style={{ color: theme.danger }}>
          {error}
        </ThemedText>
      ) : null}
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  notice: { gap: 6 },
  noticeTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  noticeBody: { lineHeight: 18 },
  underline: { textDecorationLine: 'underline' },
  items: { gap: 8 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 20, paddingVertical: 12, paddingHorizontal: 16 },
  itemText: { flex: 1, gap: 2 },
  box: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  links: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  declineRow: { alignSelf: 'center', paddingVertical: 8 },
});
