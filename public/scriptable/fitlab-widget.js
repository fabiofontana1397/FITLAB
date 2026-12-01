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
// The widget's Parameter: a link (starts with http) or, on the Lock Screen, what the round
// widget shows: empty = bilancio, P / C / G = that macro's ring.
const param = (args.widgetParameter || '').trim();
const paramLink = /^https?:/i.test(param) ? param : '';
const mode = paramLink ? '' : param.toUpperCase();
let link = paramLink || LINK || (Keychain.contains(KEY) ? Keychain.get(KEY) : '');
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

// ─── Lock Screen ────────────────────────────────────────────────────────────
// iOS draws Lock Screen widgets in one tint: only how opaque each part is counts, so
// everything is white with different opacities (as Apple's own gauges).
const L = {
  on: new Color('#FFFFFF', 1),
  mid: new Color('#FFFFFF', 0.55),
  off: new Color('#FFFFFF', 0.28),
};

/** A point on a circle; angle in degrees from the top, clockwise. */
function polar(cx, cy, r, deg) {
  const a = (deg * Math.PI) / 180;
  return new Point(cx + r * Math.sin(a), cy - r * Math.cos(a));
}

/** An arc with round ends, as a polyline (DrawContext has no arcs). */
function strokeArc(ctx, cx, cy, r, from, to, width, color) {
  if (to - from < 0.5) to = from + 0.5;
  const steps = Math.max(8, Math.ceil((to - from) / 3));
  const path = new Path();
  path.move(polar(cx, cy, r, from));
  for (let i = 1; i <= steps; i++) path.addLine(polar(cx, cy, r, from + ((to - from) * i) / steps));
  ctx.addPath(path);
  ctx.setStrokeColor(color);
  ctx.setLineWidth(width);
  ctx.strokePath();
  ctx.setFillColor(color);
  for (const d of [from, to]) {
    const pt = polar(cx, cy, r, d);
    ctx.fillEllipse(new Rect(pt.x - width / 2, pt.y - width / 2, width, width));
  }
}

function canvas(w, h) {
  const ctx = new DrawContext();
  ctx.size = new Size(w, h);
  ctx.opaque = false;
  ctx.respectScreenScale = false;
  return ctx;
}

/**
 * The balance gauge, iOS style: the FITLAB strips on an open ring (surplus on the left,
 * deficit on the right, the goal at the top), the strip where the day is bright and long,
 * the others faint. `span` = degrees covered (180 = semi-ring, 240 = Apple's gauges).
 */
function lockGauge(props, size, span, count) {
  const s = 3;
  const W = size * s;
  const ctx = canvas(W, W);
  const cx = W / 2;
  const cy = W / 2;
  const R = W * 0.4;
  const LEN = W * 0.11;
  const SW = W * 0.045;
  const n = count;
  const mid = (n - 1) / 2;
  const total = (props.stripsLight || []).length;
  // The marker comes in the app's strip count: map it onto this one.
  const marker = props.state === 'ok' && props.marker >= 0 && total > 1 ? Math.round((props.marker / (total - 1)) * (n - 1)) : -1;
  for (let i = 0; i < n; i++) {
    const deg = ((i - mid) / mid) * (span / 2);
    const on = i === marker;
    const len = on ? LEN * 1.7 : LEN;
    const sw = on ? SW * 1.5 : SW;
    const r = on ? R - LEN * 0.2 : R;
    const a = polar(cx, cy, r - len / 2, deg);
    const b = polar(cx, cy, r + len / 2, deg);
    const color = on ? L.on : i === mid ? L.mid : L.off;
    const path = new Path();
    path.move(a);
    path.addLine(b);
    ctx.addPath(path);
    ctx.setStrokeColor(color);
    ctx.setLineWidth(sw);
    ctx.strokePath();
    ctx.setFillColor(color);
    ctx.fillEllipse(new Rect(a.x - sw / 2, a.y - sw / 2, sw, sw));
    ctx.fillEllipse(new Rect(b.x - sw / 2, b.y - sw / 2, sw, sw));
  }
  return ctx.getImage();
}

/** A macro's ring, as the Activity rings: faint track, bright progress from the top. */
function lockMacroRing(m, size) {
  const s = 3;
  const W = size * s;
  const ctx = canvas(W, W);
  const width = W * 0.1;
  const r = W / 2 - width / 2 - W * 0.02;
  strokeArc(ctx, W / 2, W / 2, r, 0, 360, width, L.off);
  const f = frac(m);
  if (f > 0) strokeArc(ctx, W / 2, W / 2, r, 0, Math.min(359.5, 360 * f), width, L.on);
  return ctx.getImage();
}

/** A thin capsule bar: faint track, bright fill. */
function lockBar(m, width, height) {
  const s = 3;
  const ctx = canvas(width * s, height * s);
  const h = height * s;
  const track = new Path();
  track.addRoundedRect(new Rect(0, 0, width * s, h), h / 2, h / 2);
  ctx.addPath(track);
  ctx.setFillColor(L.off);
  ctx.fillPath();
  const fill = new Path();
  fill.addRoundedRect(new Rect(0, 0, Math.max(h, width * s * frac(m)), h), h / 2, h / 2);
  ctx.addPath(fill);
  ctx.setFillColor(L.on);
  ctx.fillPath();
  return ctx.getImage();
}

function centred(parent, build) {
  const row = parent.addStack();
  row.addSpacer();
  build(row);
  row.addSpacer();
  return row;
}

/** Round: the balance gauge with the number inside, or a macro's ring (Parameter P / C / G). */
function lockCircular(w, p) {
  const SIZE = 72;
  const macro = p.macros.find((m) => m.short === mode);
  const box = w.addStack();
  box.size = new Size(SIZE, SIZE);
  box.layoutVertically();
  if (macro) {
    box.backgroundImage = lockMacroRing(macro, SIZE);
    box.addSpacer();
    centred(box, (r) => addText(r, macro.short, 10, L.mid, 'bold'));
    centred(box, (r) => addText(r, fmt(macro.eaten), 17, L.on, 'bold'));
    centred(box, (r) => addText(r, `/${fmt(macro.target)} g`, 9, L.mid));
    box.addSpacer();
    return;
  }
  box.backgroundImage = lockGauge(p, SIZE, 240, 17);
  box.addSpacer();
  centred(box, (r) => addText(r, p.state === 'ok' ? p.value : '—', 17, L.on, 'bold'));
  centred(box, (r) => addText(r, 'kcal', 9, L.mid, 'medium'));
  box.addSpacer();
  // Apple's gauges put the two ends' labels in the gap at the bottom.
  const ends = box.addStack();
  ends.addSpacer(13);
  addText(ends, 'S', 8, L.mid, 'bold');
  ends.addSpacer();
  addText(ends, 'D', 8, L.mid, 'bold');
  ends.addSpacer(13);
  box.addSpacer(4);
}

/** Wide: the semi-ring with the balance on the left, the three macros as bars on the right. */
function lockRectangular(w, p) {
  const row = w.addStack();
  row.centerAlignContent();
  const G = 66;
  const left = row.addStack();
  left.size = new Size(G, G);
  left.backgroundImage = lockGauge(p, G, 180, 15);
  left.layoutVertically();
  left.addSpacer(G * 0.3);
  centred(left, (r) => addText(r, p.state === 'ok' ? p.value : '—', 15, L.on, 'bold'));
  centred(left, (r) => addText(r, 'kcal', 8, L.mid, 'medium'));
  left.addSpacer();
  row.addSpacer(8);
  const right = row.addStack();
  right.layoutVertically();
  p.macros.forEach((m, i) => {
    if (i > 0) right.addSpacer(5);
    const line = right.addStack();
    line.centerAlignContent();
    const letter = line.addStack();
    letter.size = new Size(11, 0);
    addText(letter, m.short, 10, L.mid, 'bold');
    line.addSpacer(3);
    const img = line.addImage(lockBar(m, 46, 5));
    img.imageSize = new Size(46, 5);
    line.addSpacer(5);
    addText(line, `${fmt(m.eaten)}g`, 11, L.on, 'medium');
  });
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
  } else if (family.startsWith('accessory')) {
    w.backgroundColor = Color.clear();
    const img = w.addImage(SFSymbol.named('flame').image);
    img.imageSize = new Size(20, 20);
    img.tintColor = Color.white();
    img.centerAlignImage();
  } else {
    addText(w, 'FITLAB', 12, T.warn, 'bold');
    w.addSpacer(6);
    const t = w.addText(msg);
    t.font = Font.systemFont(12);
    t.textColor = T.secondary;
  }
} else if (family === 'accessoryInline') {
  const macros = p.macros.map((m) => `${m.short}${fmt(m.eaten)}`).join(' ');
  w.addText(p.state === 'ok' ? `🔥 ${p.value} kcal · ${macros}` : `🔥 Obiettivo ${p.goal}`);
} else if (family === 'accessoryCircular') {
  w.backgroundColor = Color.clear();
  lockCircular(w, p);
} else if (family === 'accessoryRectangular') {
  w.backgroundColor = Color.clear();
  lockRectangular(w, p);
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
} else if (family.startsWith('accessory')) {
  await w.presentAccessoryRectangular();
} else {
  await w.presentMedium();
}
Script.complete();
