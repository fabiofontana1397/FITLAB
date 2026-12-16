import { usePathname } from 'expo-router';
import { Download, Share, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';

import { APP_FONT_FAMILY, MONO_FONT_FAMILY } from '@/constants/fonts';
import { Layout, MaxContentWidth, Orra, Radius } from '@/constants/theme';
import { useTabBarClearance } from '@/hooks/use-tab-bar-clearance';
import { useAppStore } from '@/store/app-store';
import { useAuthStore } from '@/store/auth-store';

/**
 * Web only: what turns the site into the installable FitLab app.
 *
 * 1. Registers public/service-worker.js on every opening (not only when the push reminders are turned on), so the
 *    Home Screen app starts offline and loads its code from the phone. Skipped in development, where the bundle
 *    changes at every save and a cached copy would get in the way.
 * 2. Invites to install, on the tab pages only and only after sign-in:
 *    - Safari on iPhone/iPad has no install button of its own: a dark card explains Condividi → Aggiungi alla
 *      schermata Home;
 *    - inside the Instagram/Facebook browser that menu does not exist: the card says to open the page in Safari;
 *    - Chrome/Edge (Android, desktop) offer `beforeinstallprompt`: the card has an "Installa" button for it.
 *    Closed, it stays away for DISMISS_DAYS; never shown once the app runs from the Home Screen.
 */

const DISMISS_KEY = 'fitlab.installPrompt.dismissedAt';
const DISMISS_DAYS = 14;
const SHOW_AFTER_MS = 2500;
const TAB_PATHS = new Set(['/', '/training', '/nutrition', '/plans', '/progress']);

type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
type Mode = 'ios' | 'in-app' | 'prompt';

function isStandalone(): boolean {
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true;
}

function isIOS(): boolean {
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac: tell it apart by the touch screen.
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

function isInAppBrowser(): boolean {
  return /Instagram|FBAN|FBAV|FB_IAB|Line\/|TikTok|musical_ly/i.test(navigator.userAgent);
}

function recentlyDismissed(): boolean {
  try {
    const at = Number(window.localStorage.getItem(DISMISS_KEY));
    return Number.isFinite(at) && at > 0 && Date.now() - at < DISMISS_DAYS * 86_400_000;
  } catch {
    return false;
  }
}

const COPY = {
  it: {
    label: 'INSTALLA FITLAB',
    ios: ['Tocca ', ' Condividi, poi «Aggiungi alla schermata Home».'],
    inApp: 'Apri questa pagina in Safari dal menu ··· per aggiungere FitLab alla schermata Home.',
    prompt: 'Aggiungi FitLab alla schermata Home: si apre a tutto schermo e funziona anche offline.',
    install: 'Installa',
    close: 'Chiudi',
  },
  en: {
    label: 'INSTALL FITLAB',
    ios: ['Tap ', ' Share, then “Add to Home Screen”.'],
    inApp: 'Open this page in Safari from the ··· menu to add FitLab to your Home Screen.',
    prompt: 'Add FitLab to your Home Screen: it opens full screen and works offline too.',
    install: 'Install',
    close: 'Close',
  },
} as const;

export function PwaInstall() {
  if (Platform.OS !== 'web') return null;
  return <PwaInstallWeb />;
}

function PwaInstallWeb() {
  const pathname = usePathname();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const language = useAppStore((s) => s.language);
  const bottom = useTabBarClearance(12);
  const [mode, setMode] = useState<Mode | null>(null);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);

  // 1. Service worker.
  useEffect(() => {
    if (__DEV__ || !('serviceWorker' in navigator)) return;
    const register = () => navigator.serviceWorker.register('/service-worker.js').catch(() => undefined);
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
  }, []);

  // 2. Which invitation, if any.
  useEffect(() => {
    if (isStandalone() || recentlyDismissed()) return;
    if (isIOS()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the browser is only known on the client
      setMode(isInAppBrowser() ? 'in-app' : 'ios');
      return;
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setMode('prompt');
    };
    const onInstalled = () => setMode(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const eligible = mode !== null && isAuthenticated && TAB_PATHS.has(pathname);
  useEffect(() => {
    if (!eligible) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hide at once when leaving the tab pages
      setVisible(false);
      return;
    }
    const timer = setTimeout(() => setVisible(true), SHOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, [eligible]);

  const dismiss = () => {
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Private browsing: it simply shows again next time.
    }
    setVisible(false);
    setMode(null);
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice.catch(() => undefined);
    setDeferred(null);
    setVisible(false);
    setMode(null);
  };

  if (!visible || !mode) return null;
  const t = COPY[language === 'en' ? 'en' : 'it'];

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom }]}>
      <Animated.View entering={FadeInDown.duration(420)} exiting={FadeOutDown.duration(220)} style={styles.card}>
        <View style={styles.header}>
          <Text style={styles.label}>{t.label}</Text>
          <Pressable onPress={dismiss} hitSlop={12} accessibilityRole="button" accessibilityLabel={t.close} style={styles.close}>
            <X size={16} color={Orra.inactiveOnDark} strokeWidth={2} />
          </Pressable>
        </View>
        {mode === 'ios' ? (
          <Text style={styles.body}>
            {t.ios[0]}
            <Share size={15} color={Orra.textOnDark} strokeWidth={2} style={styles.inlineIcon} />
            {t.ios[1]}
          </Text>
        ) : (
          <Text style={styles.body}>{mode === 'in-app' ? t.inApp : t.prompt}</Text>
        )}
        {mode === 'prompt' && (
          <Pressable onPress={install} accessibilityRole="button" style={styles.button}>
            <Download size={16} color={Orra.inkOnPill} strokeWidth={2} />
            <Text style={styles.buttonText}>{t.install}</Text>
          </Pressable>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: Layout.screenGutter,
    zIndex: 900,
  },
  card: {
    width: '100%',
    maxWidth: MaxContentWidth,
    backgroundColor: Orra.panel,
    borderRadius: Radius.large,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 16,
    gap: 8,
    boxShadow: '0px 12px 32px rgba(0,0,0,0.22)',
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontFamily: MONO_FONT_FAMILY, fontSize: 10, letterSpacing: 1.2, color: Orra.inactiveOnDark },
  close: {
    width: 28,
    height: 28,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Orra.panelRow,
  },
  body: { fontFamily: APP_FONT_FAMILY['400'], fontSize: 15, lineHeight: 21, color: Orra.textOnDark },
  inlineIcon: { marginBottom: -2 },
  button: {
    marginTop: 4,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 16,
    borderRadius: Radius.pill,
    backgroundColor: Orra.pill,
  },
  buttonText: { fontFamily: APP_FONT_FAMILY['600'], fontSize: 14, color: Orra.inkOnPill },
});
