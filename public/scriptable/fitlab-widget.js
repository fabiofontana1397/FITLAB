// FITLAB · Calorie di oggi — widget per Scriptable (iPhone)
// Semi-anello deficit/surplus e macro del giorno, gli stessi della Home di FITLAB.
//
// Il link personale è già qui sotto se hai copiato lo script da FITLAB ›
// Impostazioni › Widget. Altrimenti esegui lo script e incollalo quando te lo chiede.

const LINK = '';
const KEY = 'fitlab_widget_link';
const MACRO_COLORS = { P: '#FF7A00', C: '#22B35E', G: '#F6B21B' };

// Colours that follow the iPhone's light/dark mode. In a widget Scriptable can't tell
// which mode is on (Device.isUsingDarkAppearance() always answers "light"), so text and
// background use dynamic colours, and the drawn parts (ring, bars) use colours that
// read on both backgrounds.
const dyn = (light, dark) => Color.dynamic(new Color(light), new Color(dark));
const T = {
  bg: dyn('#FFFFFF', '#222328'),
  text: dyn('#0B0B0D', '#FFFFFF'),
  secondary: dyn('#89898A', '#A6A7AD'),
  good: dyn('#14904F', '#5BEA91'),
  warn: dyn('#FF7A00', '#FF7A00'),
};
// For the drawn images: the same on light and dark.
const DRAWN = {
  track: new Color('#8E8E93', 0.22),
  goal: new Color('#3DBA72'),
};

// ─── Link ────────────────────────────────────────────────────────────────────
let link = (args.widgetParameter || '').trim() || LINK || (Keychain.contains(KEY) ? Keychain.get(KEY) : '');
if (!config.runsInWidget && !link) {
  const a = new Alert();
  a.title = 'Link del widget FITLAB';
  a.message = 'Incolla il link copiato da FITLAB › Impostazioni › Widget.';
  a.addTextField('https://…/functions/v1/widget?token=…', link);
  a.addAction('Salva');
  a.addCancelAction('Annulla');
  if ((await a.present()) === 0) {
    link = a.textFieldValue(0).trim();
    if (link) Keychain.set(KEY, link);
  }
}

// ─── Dati ────────────────────────────────────────────────────────────────────
let data = null;
let problem = null;
if (!link) {
  problem = 'Esegui lo script in Scriptable e incolla il link da FITLAB › Impostazioni › Widget.';
} else {
  try {
    const req = new Request(link);
    req.timeoutInterval = 15;
    data = await req.loadJSON();
    if (data.error) {
      problem = data.error;
      data = null;
    }
  } catch (e) {
    problem = 'Connessione assente: riprovo tra poco.';
  }
}
const p = data ? data.props : null;

// ─── Widget ──────────────────────────────────────────────────────────────────
const family = config.widgetFamily || 'medium';
const w = new ListWidget();
w.backgroundColor = T.bg;
w.url = 'https://fitbro-kohl.vercel.app/';
w.refreshAfterDate = data && data.refreshAfter ? new Date(data.refreshAfter) : new Date(Date.now() + 15 * 60 * 1000);

const fmt = (n) => Math.round(Math.max(0, n)).toLocaleString('it-IT');
const frac = (m) => (m.target > 0 ? Math.min(1, Math.max(0, m.eaten / m.target)) : 0);
const toneColor = (t) => (t === 'good' ? T.good : t === 'warn' ? T.warn : T.secondary);

function addText(stack, str, size, color, weight) {
  const t = stack.addText(str);
  t.font = weight === 'bold' ? Font.semiboldSystemFont(size) : weight === 'medium' ? Font.mediumSystemFont(size) : Font.systemFont(size);
  t.textColor = color;
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.6;
  return t;
}

/**
 * The semi-ring: strips from the surplus end (left) to the deficit end (right), the day's
 * strip enlarged. Drawn as an image (so in colours that work in both modes); the balance
 * goes on top as text, in the mode's own colours (see addRing).
 */
function ringImage(props, width) {
  const s = 3; // drawn at 3x for sharpness
  const W = width * s;
  const R = W * 0.38;
  const LEN = W * 0.09;
  const SW = W * 0.036;
  const H = R + LEN + SW * 2 + W * 0.02;
  const ctx = new DrawContext();
  ctx.size = new Size(W, H);
  ctx.opaque = false;
  ctx.respectScreenScale = false;
  const cx = W / 2;
  const cy = H - SW * 1.5;
  const strips = props.stripsLight || [];
  const n = strips.length;
  const mid = (n - 1) / 2;
  const missing = props.state !== 'ok';

  strips.forEach((hex, i) => {
    const on = i === props.marker;
    const color = missing ? DRAWN.track : new Color(hex);
    const theta = (((i - mid) / mid) * Math.PI) / 2;
    const len = on ? LEN * 1.6 : LEN;
    const sw = on ? SW * 1.45 : SW;
    const r = on ? R - LEN * 0.15 : R;
    const sin = Math.sin(theta);
    const cos = Math.cos(theta);
    const a = new Point(cx + (r - len / 2) * sin, cy - (r - len / 2) * cos);
    const b = new Point(cx + (r + len / 2) * sin, cy - (r + len / 2) * cos);
    const path = new Path();
    path.move(a);
    path.addLine(b);
    ctx.addPath(path);
    ctx.setStrokeColor(color);
    ctx.setLineWidth(sw);
    ctx.strokePath();
    // Round ends.
    ctx.setFillColor(color);
    ctx.fillEllipse(new Rect(a.x - sw / 2, a.y - sw / 2, sw, sw));
    ctx.fillEllipse(new Rect(b.x - sw / 2, b.y - sw / 2, sw, sw));
  });

  // The goal's tip over the centre strip.
  const tip = new Path();
  const ty = cy - R - LEN / 2 - SW * 1.6;
  tip.addLines([new Point(cx - SW * 0.9, ty - SW * 1.1), new Point(cx + SW * 0.9, ty - SW * 1.1), new Point(cx, ty)]);
  tip.closeSubpath();
  ctx.addPath(tip);
  ctx.setFillColor(DRAWN.goal);
  ctx.fillPath();
  return { image: ctx.getImage(), height: H / s };
}

/** The ring with the balance inside it, as a stack (image behind, text on top). */
function addRing(parent, props, width) {
  const ring = ringImage(props, width);
  const box = parent.addStack();
  box.size = new Size(width, ring.height);
  box.backgroundImage = ring.image;
  box.layoutVertically();
  box.addSpacer();
  const v = box.addStack();
  v.addSpacer();
  addText(v, props.value, width * 0.15, T.text, 'bold');
  v.addSpacer();
  const l = box.addStack();
  l.addSpacer();
  addText(l, 'kcal di bilancio', Math.max(8, width * 0.065), T.secondary);
  l.addSpacer();
  box.addSpacer(width * 0.02);
  return box;
}

function addBar(stack, m, width, height) {
  const ctx = new DrawContext();
  ctx.size = new Size(width * 3, height * 3);
  ctx.opaque = false;
  ctx.respectScreenScale = false;
  const h = height * 3;
  const track = new Path();
  track.addRoundedRect(new Rect(0, 0, width * 3, h), h / 2, h / 2);
  ctx.addPath(track);
  ctx.setFillColor(DRAWN.track);
  ctx.fillPath();
  const fw = Math.max(h, width * 3 * frac(m));
  const fill = new Path();
  fill.addRoundedRect(new Rect(0, 0, fw, h), h / 2, h / 2);
  ctx.addPath(fill);
  ctx.setFillColor(new Color(MACRO_COLORS[m.short] || '#8E8E93'));
  ctx.fillPath();
  const img = stack.addImage(ctx.getImage());
  img.imageSize = new Size(width, height);
}

function addBadge(stack, props) {
  const row = stack.addStack();
  row.centerAlignContent();
  row.addSpacer();
  const dot = row.addText('●');
  dot.font = Font.systemFont(7);
  dot.textColor = toneColor(props.tone);
  row.addSpacer(4);
  addText(row, props.badge, 10, toneColor(props.tone), 'bold');
  row.addSpacer();
}

if (problem || !p || p.state === 'off') {
  const msg = problem || 'Widget disattivato: attivalo in FITLAB › Impostazioni › Widget.';
  if (family === 'accessoryInline') {
    w.addText('FITLAB · ' + (p && p.state === 'off' ? 'attiva il widget' : 'apri lo script'));
  } else {
    addText(w, 'FITLAB', 12, T.warn, 'bold');
    w.addSpacer(6);
    const t = w.addText(msg);
    t.font = Font.systemFont(12);
    t.textColor = T.secondary;
  }
} else if (family === 'accessoryInline') {
  w.addText(p.state === 'ok' ? `${p.value} kcal · ${p.badge}` : 'FITLAB · nessun pasto');
} else if (family === 'accessoryRectangular' || family === 'accessoryCircular') {
  w.backgroundColor = Color.clear();
  const white = Color.white();
  addText(w, p.state === 'ok' ? `${p.value} kcal` : 'Nessun pasto', 15, white, 'bold');
  if (family === 'accessoryRectangular') {
    addText(w, p.state === 'ok' ? p.badge : `Obiettivo ${p.goal}`, 12, white);
    addText(w, p.macros.map((m) => `${m.short} ${fmt(m.eaten)}`).join(' · ') + ' g', 12, white);
  }
} else if (family === 'small') {
  w.setPadding(12, 12, 12, 12);
  const top = w.addStack();
  top.addSpacer();
  addRing(top, p, 130);
  top.addSpacer();
  w.addSpacer(2);
  addBadge(w, p);
  w.addSpacer(8);
  const macros = w.addStack();
  macros.addSpacer();
  p.macros.forEach((m, i) => {
    const col = macros.addStack();
    col.layoutVertically();
    addBar(col, m, 34, 4);
    col.addSpacer(3);
    addText(col, `${m.short} ${fmt(m.eaten)}`, 10, T.text, 'medium');
    if (i < p.macros.length - 1) macros.addSpacer(8);
  });
  macros.addSpacer();
} else {
  // medium (and large): ring on the left, macros with their targets on the right.
  w.setPadding(14, 16, 14, 16);
  const row = w.addStack();
  row.centerAlignContent();
  const left = row.addStack();
  left.layoutVertically();
  addRing(left, p, 128);
  left.addSpacer(2);
  addBadge(left, p);
  row.addSpacer(16);
  const right = row.addStack();
  right.layoutVertically();
  const head = right.addStack();
  addText(head, 'Obiettivo', 11, T.secondary, 'bold');
  head.addSpacer();
  addText(head, p.goal, 11, T.good, 'bold');
  p.macros.forEach((m) => {
    right.addSpacer(8);
    const line = right.addStack();
    addText(line, m.label, 12, T.text, 'medium');
    line.addSpacer();
    addText(line, `${fmt(m.eaten)}/${fmt(m.target)} g`, 11, T.secondary);
    right.addSpacer(4);
    addBar(right, m, 140, 5);
  });
}

if (config.runsInWidget) {
  Script.setWidget(w);
} else {
  await w.presentMedium();
}
Script.complete();
