// FITLAB · Calorie di oggi — widget per Scriptable (iPhone)
// Semi-anello deficit/surplus e macro del giorno, gli stessi della Home di FITLAB.
//
// Primo avvio: esegui lo script dentro Scriptable e incolla il link copiato da
// FITLAB › Impostazioni › Widget (resta salvato). In alternativa incolla il link
// nel campo "Parameter" del widget.

const KEY = 'fitlab_widget_link';
const MACRO_COLORS = { P: '#FF7A00', C: '#22B35E', G: '#F6B21B' };

const dark = Device.isUsingDarkAppearance();
const T = {
  bg: dark ? '#222328' : '#FFFFFF',
  text: dark ? '#FFFFFF' : '#0B0B0D',
  secondary: dark ? '#A6A7AD' : '#89898A',
  track: dark ? '#2D2E34' : '#F1F1F3',
  good: dark ? '#5BEA91' : '#14904F',
  warn: '#FF7A00',
};

// ─── Link ────────────────────────────────────────────────────────────────────
let link = (args.widgetParameter || '').trim() || (Keychain.contains(KEY) ? Keychain.get(KEY) : '');
if (!config.runsInWidget && !args.widgetParameter) {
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
w.backgroundColor = new Color(T.bg);
w.url = 'https://fitlab-training.vercel.app/';
w.refreshAfterDate = data && data.refreshAfter ? new Date(data.refreshAfter) : new Date(Date.now() + 15 * 60 * 1000);

const fmt = (n) => Math.round(Math.max(0, n)).toLocaleString('it-IT');
const frac = (m) => (m.target > 0 ? Math.min(1, Math.max(0, m.eaten / m.target)) : 0);
const toneColor = (t) => (t === 'good' ? T.good : t === 'warn' ? T.warn : T.secondary);

function addText(stack, str, size, color, weight) {
  const t = stack.addText(str);
  t.font = weight === 'bold' ? Font.semiboldSystemFont(size) : weight === 'medium' ? Font.mediumSystemFont(size) : Font.systemFont(size);
  t.textColor = new Color(color);
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.6;
  return t;
}

/** The semi-ring: strips from the surplus end (left) to the deficit end (right), the day's strip enlarged. */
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
  const strips = (dark ? props.stripsDark : props.stripsLight) || [];
  const n = strips.length;
  const mid = (n - 1) / 2;

  strips.forEach((color, i) => {
    const on = i === props.marker;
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
    ctx.setStrokeColor(new Color(color));
    ctx.setLineWidth(sw);
    ctx.strokePath();
    // Round ends.
    ctx.setFillColor(new Color(color));
    ctx.fillEllipse(new Rect(a.x - sw / 2, a.y - sw / 2, sw, sw));
    ctx.fillEllipse(new Rect(b.x - sw / 2, b.y - sw / 2, sw, sw));
  });

  // The goal's tip over the centre strip.
  const tip = new Path();
  const ty = cy - R - LEN / 2 - SW * 1.6;
  tip.addLines([new Point(cx - SW * 0.9, ty - SW * 1.1), new Point(cx + SW * 0.9, ty - SW * 1.1), new Point(cx, ty)]);
  tip.closeSubpath();
  ctx.addPath(tip);
  ctx.setFillColor(new Color(T.good));
  ctx.fillPath();

  // The balance inside the ring.
  ctx.setTextAlignedCenter();
  ctx.setFont(Font.semiboldSystemFont(W * 0.15));
  ctx.setTextColor(new Color(T.text));
  ctx.drawTextInRect(props.value, new Rect(0, cy - W * 0.24, W, W * 0.18));
  ctx.setFont(Font.systemFont(W * 0.06));
  ctx.setTextColor(new Color(T.secondary));
  ctx.drawTextInRect('kcal di bilancio', new Rect(0, cy - W * 0.075, W, W * 0.08));
  return ctx.getImage();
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
  ctx.setFillColor(new Color(T.track));
  ctx.fillPath();
  const fw = Math.max(h, width * 3 * frac(m));
  const fill = new Path();
  fill.addRoundedRect(new Rect(0, 0, fw, h), h / 2, h / 2);
  ctx.addPath(fill);
  ctx.setFillColor(new Color(MACRO_COLORS[m.short] || T.secondary));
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
  dot.textColor = new Color(toneColor(props.tone));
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
    t.textColor = new Color(T.secondary);
  }
} else if (family === 'accessoryInline') {
  w.addText(p.state === 'ok' ? `${p.value} kcal · ${p.badge}` : 'FITLAB · nessun pasto');
} else if (family === 'accessoryRectangular' || family === 'accessoryCircular') {
  w.backgroundColor = Color.clear();
  addText(w, p.state === 'ok' ? `${p.value} kcal` : 'Nessun pasto', 15, '#FFFFFF', 'bold');
  if (family === 'accessoryRectangular') {
    addText(w, p.state === 'ok' ? p.badge : `Obiettivo ${p.goal}`, 12, '#FFFFFF');
    addText(w, p.macros.map((m) => `${m.short} ${fmt(m.eaten)}`).join(' · ') + ' g', 12, '#FFFFFF');
  }
} else if (family === 'small') {
  w.setPadding(12, 12, 12, 12);
  const img = w.addImage(ringImage(p, 130));
  img.centerAlignImage();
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
  const img = left.addImage(ringImage(p, 128));
  img.imageSize = new Size(128, 128 * 0.62);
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
