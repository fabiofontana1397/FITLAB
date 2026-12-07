import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

import { PageBackground } from '@/constants/page-background';

// Root HTML of the static web export — the page iPhones open from Safari or
// the Home Screen icon. This file renders in a bare Node pass and cannot
// import constants/theme.ts, so the page colour comes from the dependency-free
// module that theme.ts builds `background` from.
/** Bump when the logo files in public/ change. */
const ICON_VERSION = '6';

// iOS fixes the Home Screen icon when the bookmark is added and has no
// light/dark variants for it, so pick it at that moment from the system
// appearance: black logo on white in light mode, white on black in dark.
const TOUCH_ICON_SCRIPT = `
if(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches){
  var l=document.getElementById('apple-touch-icon');
  if(l)l.href='/apple-touch-icon-dark.png?v=${ICON_VERSION}';
}
`;

const PAGE_BACKGROUND_CSS = `
html,body{background-color:${PageBackground.light}}
@media (prefers-color-scheme:dark){html,body{background-color:${PageBackground.dark}}}
#launch{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;background-color:${PageBackground.light};transition:opacity .48s cubic-bezier(.22,1,.36,1) .22s;will-change:opacity}
@media (prefers-color-scheme:dark){#launch{background-color:${PageBackground.dark}}}
#launch img{width:180px;height:auto;display:block;will-change:transform,opacity;animation:launch-breathe 1.8s cubic-bezier(.45,0,.55,1) 1.1s infinite}
#launch.out{opacity:0;pointer-events:none}
#launch.out img{animation:launch-lift .58s cubic-bezier(.22,1,.36,1) forwards}
@keyframes launch-breathe{0%,100%{opacity:1}50%{opacity:.55}}
@keyframes launch-lift{0%{transform:scale(1);opacity:1}28%{transform:scale(.96);opacity:1}100%{transform:scale(1.12);opacity:0}}
@media (prefers-reduced-motion:reduce){#launch{transition-duration:.26s;transition-delay:0s}#launch img,#launch.out img{animation:none}}
`;

export default function Root({ children }: PropsWithChildren) {
  // Since SDK 58 the root renders the nodes Expo Router hands it — the app's script and style tags among them:
  // without them the exported page is the launch logo and nothing else.
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } = useServerDocumentContext();
  return (
    <html {...htmlAttributes} lang="it">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        {/* viewport-fit=cover lets the page draw under the Dynamic Island and
            home indicator; env(safe-area-inset-*) then reports their size. */}
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        {/* Label under the Home Screen icon (the page <title> is empty) and the icon itself. */}
        <meta name="apple-mobile-web-app-title" content="FitLab" />
        <link rel="manifest" href="/manifest.json" />
        {/* ?v= changes the URL when the logo changes: Safari and iOS keep icons cached by URL for a long time. */}
        {/* The vector icon is all black on a light browser and all white on a dark one; the PNGs are the fallback. */}
        <link rel="icon" type="image/svg+xml" href={`/favicon.svg?v=${ICON_VERSION}`} />
        <link rel="icon" type="image/png" sizes="32x32" href={`/favicon-32.png?v=${ICON_VERSION}`} />
        <link rel="icon" type="image/png" sizes="48x48" href={`/favicon-48.png?v=${ICON_VERSION}`} />
        <link id="apple-touch-icon" rel="apple-touch-icon" sizes="180x180" href={`/apple-touch-icon.png?v=${ICON_VERSION}`} />
        <script dangerouslySetInnerHTML={{ __html: TOUCH_ICON_SCRIPT }} />
        <meta name="theme-color" content={PageBackground.light} media="(prefers-color-scheme: light)" />
        <meta name="theme-color" content={PageBackground.dark} media="(prefers-color-scheme: dark)" />
        <ScrollViewStyleReset />
        <style id="page-background" dangerouslySetInnerHTML={{ __html: PAGE_BACKGROUND_CSS }} />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {/* The logo from the very first frame, before any JS has loaded: the Home Screen web app has no native
            splash. The whole opening is the CSS above (compositor-only, so it stays smooth while the app boots);
            LaunchOverlay (components/motion/launch-overlay.tsx) adds `out` when the app is ready and then removes
            this element. */}
        <div id="launch" aria-hidden="true">
          <picture>
            <source srcSet="/splash-logo-dark.png" media="(prefers-color-scheme: dark)" />
            <img src="/splash-logo.png" alt="" />
          </picture>
        </div>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
