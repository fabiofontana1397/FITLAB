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
// ─── Logo ───────────────────────────────────────────────────────────────────
// The FitLab "F" (the app's BrandMark path). Drawn once in black and shown as a template
// image tinted with the text colour, so it turns white in dark mode.
const MARK_W = 632;
const MARK_H = 468;
const MARK_PATH =
  'M0.4 466.6C0.1 465.8 2.2 457.8 5.0 448.8C34.7 355.6 69.7 292.5 112.6 254.9C138.8 231.9 168.5 215.7 199.5 207.2C233.6 198.0 219.6 198.6 386.8 198.3C510.9 198.0 534.1 198.2 534.6 199.3C535.3 201.1 514.8 237.8 502.3 257.0C473.1 301.9 432.5 330.9 384.0 341.2C375.4 343.0 369.1 343.3 316.5 344.0C258.1 344.8 248.4 345.4 224.5 349.1C152.2 360.6 82.3 397.0 12.8 459.2C2.9 468.2 1.4 469.1 0.4 466.6ZM80.5 224.2C82.2 215.0 94.1 180.5 100.8 165.4C141.5 73.5 203.8 19.3 286.5 4.1C307.8 0.1 314.2 0.0 474.5 0.0C624.6 0.0 630.9 0.1 631.4 1.8C632.3 4.6 582.6 99.5 572.9 113.5C555.1 139.2 531.6 154.8 498.5 162.7C492.2 164.2 477.6 164.4 353.0 165.0C199.5 165.7 210.1 165.2 183.5 172.5C150.1 181.7 121.0 196.9 91.4 220.7C80.8 229.2 79.5 229.6 80.5 224.2Z';

function brandMark() {
  const k = 0.25;
  const ctx = new DrawContext();
  ctx.size = new Size(MARK_W * k, MARK_H * k);
  ctx.opaque = false;
  ctx.respectScreenScale = false;
  const nums = MARK_PATH.match(/[MCZ]|-?[0-9.]+/g);
  const path = new Path();
  let i = 0;
  const pt = () => new Point(Number(nums[i++]) * k, Number(nums[i++]) * k);
  let cmd = '';
  while (i < nums.length) {
    if (/[MCZ]/.test(nums[i])) cmd = nums[i++];
    if (cmd === 'M') path.move(pt());
    else if (cmd === 'C') {
      const c1 = pt();
      const c2 = pt();
      path.addCurve(pt(), c1, c2);
    } else if (cmd === 'Z') path.closeSubpath();
  }
  ctx.addPath(path);
  ctx.setFillColor(Color.black());
  ctx.fillPath();
  return ctx.getImage();
}

/** The "F" at `height` points, in the mode's text colour. */
function addMark(stack, height) {
  const img = stack.addImage(brandMark());
  img.imageSize = new Size((height * MARK_W) / MARK_H, height);
  img.tintColor = T.text;
  return img;
}

// ─── Drawing ────────────────────────────────────────────────────────────────
// Every strip and ring is ONE filled shape (no line + round dots on top of each other,
// which blurred the edges and doubled the opacity at the ends), drawn at the screen's
// own pixel density so it stays sharp.
const PX = 3;

/** A point on a circle; angle in degrees from the top, clockwise. */
function polar(cx, cy, r, deg) {
  const a = (deg * Math.PI) / 180;
  return new Point(cx + r * Math.sin(a), cy - r * Math.cos(a));
}

function canvas(w, h) {
  const ctx = new DrawContext();
  ctx.size = new Size(w, h);
  ctx.opaque = false;
  ctx.respectScreenScale = false;
  return ctx;
}

/** A capsule from radius r0 to r1 along the direction `deg`, `w` wide, as one closed path. */
function radialCapsule(cx, cy, r0, r1, deg, w) {
  const h = w / 2;
  const pts = [];
  // Outer round end, then inner round end (half circles), joined by the two sides.
  const steps = 10;
  const ends = [
    { r: r1 - h, from: deg - 90, to: deg + 90 },
    { r: r0 + h, from: deg + 90, to: deg + 270 },
  ];
  for (const e of ends) {
    const c = polar(cx, cy, e.r, deg);
    for (let i = 0; i <= steps; i++) {
      const a = ((e.from + ((e.to - e.from) * i) / steps) * Math.PI) / 180;
      pts.push(new Point(c.x + h * Math.sin(a), c.y - h * Math.cos(a)));
    }
  }
  const path = new Path();
  path.addLines(pts);
  path.closeSubpath();
  return path;
}

/** An arc band with round ends (from → to degrees), as one closed path. */
function arcBand(cx, cy, r, from, to, w) {
  const h = w / 2;
  const pts = [];
  const span = Math.max(0.5, to - from);
  const steps = Math.max(12, Math.ceil(span / 2));
  for (let i = 0; i <= steps; i++) pts.push(polar(cx, cy, r + h, from + (span * i) / steps));
  const endC = polar(cx, cy, r, from + span);
  for (let i = 1; i < 10; i++) {
    const a = ((from + span + (180 * i) / 10) * Math.PI) / 180;
    pts.push(new Point(endC.x + h * Math.sin(a), endC.y - h * Math.cos(a)));
  }
  for (let i = steps; i >= 0; i--) pts.push(polar(cx, cy, r - h, from + (span * i) / steps));
  const startC = polar(cx, cy, r, from);
  for (let i = 1; i < 10; i++) {
    const a = ((from + 180 + (180 * i) / 10) * Math.PI) / 180;
    pts.push(new Point(startC.x + h * Math.sin(a), startC.y - h * Math.cos(a)));
  }
  const path = new Path();
  path.addLines(pts);
  path.closeSubpath();
  return path;
}

function fill(ctx, path, color) {
  ctx.addPath(path);
  ctx.setFillColor(color);
  ctx.fillPath();
}

/**
 * Strips on an open ring: `span` degrees around the top, the strip where the day is
 * longer (it grows outwards) and in `onColor`. Shared by the Home ring and the Lock
 * Screen gauges, so they look the same.
 */
function stripGauge(ctx, { cx, cy, R, len, w, span, colors, marker, onColor }) {
  const n = colors.length;
  const mid = (n - 1) / 2;
  colors.forEach((color, i) => {
    const deg = ((i - mid) / mid) * (span / 2);
    const on = i === marker;
    const r0 = R - len / 2;
    const r1 = R + len / 2 + (on ? len * 0.55 : 0);
    fill(ctx, radialCapsule(cx, cy, r0, r1, deg, on ? w * 1.25 : w), on && onColor ? onColor : color);
  });
}

/**
 * The Home semi-ring: the app's strips (surplus on the left, deficit on the right, the
 * goal at the top), thin and evenly spaced, the day's strip longer. The balance goes on
 * top as text (see addRing).
 */
function ringImage(props, width) {
  const W = width * PX;
  const R = W * 0.39;
  const LEN = W * 0.085;
  const w = W * 0.026;
  const H = R + LEN * 1.1 + w + W * 0.05;
  const ctx = canvas(W, H);
  const cx = W / 2;
  const cy = H - w;
  const missing = props.state !== 'ok';
  const colors = (props.stripsLight || []).map((hex) => (missing ? DRAWN.track : new Color(hex)));
  stripGauge(ctx, { cx, cy, R, len: LEN, w, span: 180, colors, marker: missing ? -1 : props.marker });
  // The goal: a small dot above the centre strip.
  const d = w * 1.1;
  const g = polar(cx, cy, R + LEN * 1.1 + d, 0);
  ctx.setFillColor(DRAWN.goal);
  ctx.fillEllipse(new Rect(g.x - d / 2, g.y - d / 2, d, d));
  return { image: ctx.getImage(), height: H / PX };
}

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
  mid: new Color('#FFFFFF', 0.6),
  off: new Color('#FFFFFF', 0.32),
};

/**
 * The balance gauge, iOS style: thin strips on an open ring (surplus on the left, deficit
 * on the right, the goal at the top), the day's strip bright and longer, the rest faint.
 */
function lockGauge(props, size, span, count, centreY = 0.5, height = size) {
  const W = size * PX;
  const H = height * PX;
  const ctx = canvas(W, H);
  const cy = H * centreY;
  // As large as the canvas allows: the strips (and the longer one of the day) stay inside.
  const R = Math.min(W * 0.39, (span <= 180 ? cy : H / 2) / 1.28);
  const total = (props.stripsLight || []).length;
  // The marker comes in the app's strip count: map it onto this one.
  const marker = props.state === 'ok' && props.marker >= 0 && total > 1 ? Math.round((props.marker / (total - 1)) * (count - 1)) : -1;
  const mid = (count - 1) / 2;
  const colors = Array.from({ length: count }, (_, i) => (i === mid ? L.mid : L.off));
  stripGauge(ctx, { cx: W / 2, cy, R, len: R * 0.26, w: R * 0.075, span, colors, marker, onColor: L.on });
  return ctx.getImage();
}

/** A macro's ring, as the Activity rings: faint track, bright progress from the top. */
function lockMacroRing(m, size) {
  const W = size * PX;
  const ctx = canvas(W, W);
  const w = W * 0.085;
  const r = W / 2 - w / 2 - W * 0.02;
  fill(ctx, arcBand(W / 2, W / 2, r, 0, 360, w), L.off);
  const f = frac(m);
  if (f > 0) fill(ctx, arcBand(W / 2, W / 2, r, 0, Math.min(359, 360 * f), w), L.on);
  return ctx.getImage();
}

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
  box.backgroundImage = lockGauge(p, SIZE, 240, 21);
  box.addSpacer();
  centred(box, (r) => addText(r, p.state === 'ok' ? p.value : '—', 14, L.on, 'bold'));
  centred(box, (r) => addText(r, 'kcal', 8, L.mid, 'medium'));
  box.addSpacer(6);
  // Apple's gauges put the two ends' labels in the gap at the bottom.
  const ends = box.addStack();
  ends.addSpacer(14);
  addText(ends, 'S', 8, L.mid, 'bold');
  ends.addSpacer();
  addText(ends, 'D', 8, L.mid, 'bold');
  ends.addSpacer(14);
  box.addSpacer(3);
}

/** Wide: the semi-ring with the balance on the left, the three macros as bars on the right. */
function lockRectangular(w, p) {
  const row = w.addStack();
  row.centerAlignContent();
  // The semi-ring fills the widget's height: number inside, "kcal" between its two ends.
  const GW = 84;
  const GH = 66;
  const left = row.addStack();
  left.size = new Size(GW, GH);
  left.backgroundImage = lockGauge(p, GW, 180, 19, 0.86, GH);
  left.layoutVertically();
  left.addSpacer();
  centred(left, (r) => addText(r, p.state === 'ok' ? p.value : '—', 15, L.on, 'bold'));
  centred(left, (r) => addText(r, 'kcal', 9, L.mid, 'medium'));
  row.addSpacer(6);
  const right = row.addStack();
  right.layoutVertically();
  p.macros.forEach((m, i) => {
    if (i > 0) right.addSpacer(6);
    const line = right.addStack();
    line.centerAlignContent();
    const letter = line.addStack();
    letter.size = new Size(10, 0);
    addText(letter, m.short, 10, L.mid, 'bold');
    line.addSpacer(2);
    const img = line.addImage(lockBar(m, 30, 5));
    img.imageSize = new Size(30, 5);
    line.addSpacer(4);
    addText(line, `${fmt(m.eaten)}g`, 11, L.on, 'medium');
  });
}

function addBadge(stack, props, width) {
  // Exactly as wide as the ring above it, so both share the same centre (a stack with
  // flexible spacers would otherwise stretch and drift away from the ring). The dot on
  // the left is balanced by an empty slot of the same width on the right.
  const DOT = 6;
  const GAP = 4;
  const row = stack.addStack();
  row.size = new Size(width, 0);
  row.centerAlignContent();
  row.addSpacer();
  const dot = row.addStack();
  dot.size = new Size(DOT, DOT);
  dot.cornerRadius = DOT / 2;
  dot.backgroundColor = toneColor(props.tone);
  row.addSpacer(GAP);
  addText(row, props.badge, 10, toneColor(props.tone), 'bold');
  row.addSpacer(GAP);
  const balance = row.addStack();
  balance.size = new Size(DOT, DOT);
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
  w.backgroundColor = Color.clear();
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
  addMark(w, 11);
  const top = w.addStack();
  top.addSpacer();
  addRing(top, p, 116);
  top.addSpacer();
  w.addSpacer(2);
  const badge = w.addStack();
  badge.addSpacer();
  addBadge(badge, p, 116);
  badge.addSpacer();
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
  left.size = new Size(124, 0);
  left.layoutVertically();
  addMark(left, 12);
  left.addSpacer(2);
  addRing(left, p, 124);
  left.addSpacer(2);
  addBadge(left, p, 124);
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
