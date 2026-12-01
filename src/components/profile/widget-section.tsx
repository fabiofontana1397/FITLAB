import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { IosSwitch } from '@/components/ui/ios-switch';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { hapticSuccess } from '@/lib/haptics';
import { useAppStore } from '@/store/app-store';
import { useAuthStore } from '@/store/auth-store';
import { fetchWidgetLink, rotateWidgetLink } from '@/widgets/widget-publish';

/** The Scriptable script, served with the web app (public/scriptable/fitlab-widget.js). */
const SCRIPT_URL = '/scriptable/fitlab-widget.js';

async function copy(text: string) {
  if (typeof navigator !== 'undefined' && navigator.clipboard) await navigator.clipboard.writeText(text);
}

/**
 * Impostazioni › Widget. On the installed iPhone app the switch drives the native widget; on the web version (Safari
 * bookmark) the widget is a Scriptable script, so once on this section also hands over the script and its secret link.
 */
export function WidgetSection() {
  const widgetEnabled = useAppStore((s) => s.widgetEnabled);
  const setWidgetEnabled = useAppStore((s) => s.setWidgetEnabled);
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const web = Platform.OS === 'web';
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState<'link' | 'script' | null>(null);

  // The link exists once the app has published the widget the first time (a moment after switching it on).
  useEffect(() => {
    if (!web || !widgetEnabled || !userId || link) return;
    let cancelled = false;
    const load = () =>
      fetchWidgetLink(userId).then((l) => {
        if (!cancelled && l) setLink(l);
        else if (!cancelled) setTimeout(load, 2000);
      });
    load();
    return () => {
      cancelled = true;
    };
  }, [web, widgetEnabled, userId, link]);

  if (Platform.OS === 'android') return null;

  const done = (what: 'link' | 'script') => {
    hapticSuccess();
    setCopied(what);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <ListGroup
      header="Widget"
      insetSeparators
      footer={
        web
          ? 'Sull’iPhone il widget passa dall’app gratuita Scriptable: copia lo script e incollalo in un nuovo script di Scriptable, poi copia il tuo link e incollalo come parametro del widget. Chi ha il link vede le tue calorie: se lo condividi per errore, rigeneralo.'
          : 'Tieni premuto sulla schermata Home o sulla schermata di blocco, tocca Modifica › Aggiungi widget e scegli FITLAB. Si aggiorna appena registri un pasto o un allenamento.'
      }>
      <ListRow
        icon="flame"
        title="Calorie di oggi"
        subtitle="Bilancio deficit/surplus e macro sull’iPhone."
        trailing={<IosSwitch value={widgetEnabled} onValueChange={setWidgetEnabled} />}
      />
      {web && widgetEnabled ? (
        <>
          <ListRow
            icon="file"
            title={copied === 'script' ? 'Script copiato' : '1. Copia lo script'}
            subtitle="Da incollare in Scriptable"
            onPress={() =>
              fetch(SCRIPT_URL)
                .then((r) => r.text())
                .then(copy)
                .then(() => done('script'))
                .catch(() => window.open(SCRIPT_URL, '_blank'))
            }
          />
          <ListRow
            icon="link"
            title={copied === 'link' ? 'Link copiato' : link ? '2. Copia il tuo link' : 'Preparo il link…'}
            subtitle="Parametro del widget in Scriptable"
            onPress={link ? () => copy(link).then(() => done('link')) : undefined}
          />
          {link ? (
            <ListRow
              icon="refresh"
              title="Rigenera link"
              subtitle="Il link attuale smette di funzionare"
              onPress={() =>
                rotateWidgetLink().then((l) => {
                  if (l) {
                    setLink(l);
                    hapticSuccess();
                  }
                })
              }
            />
          ) : null}
        </>
      ) : null}
    </ListGroup>
  );
}
