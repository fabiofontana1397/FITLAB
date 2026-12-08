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

/**
 * Copies synchronously inside the tap: Safari (above all as a Home Screen web app) refuses the clipboard once the
 * tap is over, so the text must already be at hand and nothing may be awaited first. Tries the Clipboard API, then
 * the old selected-textarea copy, which iOS still honours.
 */
function copyNow(text: string): boolean {
  let ok = false;
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.opacity = '0';
    ta.style.fontSize = '16px'; // no zoom on iOS
    document.body.appendChild(ta);
    ta.focus();
    ta.setSelectionRange(0, text.length);
    ok = document.execCommand('copy');
    document.body.removeChild(ta);
  } catch {
    ok = false;
  }
  try {
    navigator.clipboard?.writeText(text).catch(() => {});
    ok = ok || !!navigator.clipboard;
  } catch {
    // Already tried the textarea.
  }
  return ok;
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
  const [script, setScript] = useState<string | null>(null);
  const [copied, setCopied] = useState<'ok' | 'fail' | null>(null);

  // Fetched ahead, so the tap can copy at once.
  useEffect(() => {
    if (!web || !widgetEnabled || script) return;
    fetch(SCRIPT_URL)
      .then((r) => r.text())
      .then(setScript)
      .catch(() => {});
  }, [web, widgetEnabled, script]);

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

  // The script with the personal link already inside: one copy, one paste in Scriptable.
  const fullScript = script && link ? script.replace("const LINK = '';", `const LINK = '${link}';`) : null;
  const copyScript = () => {
    if (!fullScript) return;
    const ok = copyNow(fullScript);
    if (ok) hapticSuccess();
    setCopied(ok ? 'ok' : 'fail');
    setTimeout(() => setCopied(null), 2500);
  };

  return (
    <ListGroup
      header="Widget"
      insetSeparators
      footer={
        web
          ? 'Sull’iPhone il widget passa dall’app gratuita Scriptable: copia lo script, incollalo in un nuovo script di Scriptable e scegli quello script nel widget. Per scegliere cosa mostra, tieni premuto il widget › Modifica widget e in Parameter scrivi bilancio, calorie, macro, allenamento o pasto. Lo script contiene il tuo link personale: chi lo ha vede le tue calorie, quindi non condividerlo (se succede, rigenera il link).'
          : 'Tieni premuto sulla schermata Home o sulla schermata di blocco, tocca Modifica › Aggiungi widget e scegli FITLAB. Si aggiorna appena registri un pasto o un allenamento.'
      }>
      <ListRow
        icon="flame"
        title="Calorie di oggi"
        subtitle="Bilancio, calorie, macro, allenamento o prossimo pasto sull’iPhone."
        trailing={<IosSwitch value={widgetEnabled} onValueChange={setWidgetEnabled} />}
      />
      {web && widgetEnabled ? (
        <>
          <ListRow
            icon="file"
            title={copied === 'ok' ? 'Script copiato' : copied === 'fail' ? 'Copia non riuscita, riprova' : fullScript ? 'Copia lo script' : 'Preparo lo script…'}
            subtitle="Con il tuo link già dentro: incollalo in Scriptable"
            onPress={fullScript ? copyScript : undefined}
          />
          {link ? (
            <ListRow
              icon="refresh"
              title="Rigenera link"
              subtitle="Il vecchio smette di funzionare: poi ricopia lo script"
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
