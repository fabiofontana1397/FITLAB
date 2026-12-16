/**
 * The FitLab stickers for Instagram stories: a PNG with a transparent background, drawn on a canvas (web only), that
 * is copied to the clipboard and pasted into a story, or shared as an image.
 *
 * Every sticker is drawn in "design units" (a story is 360 wide) and rendered at SCALE, so the PNG is sharp once
 * Instagram scales it up. The fonts are the app's own (Inter Tight, JetBrains Mono), already loaded on the page.
 */
import { Asset } from 'expo-asset';

import { MARK_PATH, MARK_VIEWBOX_H, MARK_VIEWBOX_W } from '@/components/ui/brand-mark';
import { formatKcal } from '@/lib/format-kcal';

export type StickerStyle = 'transparent' | 'card' | 'dark';

export type DayStickerData = {
  kind: 'day';
  /** "14 DIC" */
  dateLabel: string;
  kcal: number;
  target: number;
  macros: { label: string; grams: number; target: number }[];
  /** The day's meals, short ("COL") and whether something was logged. */
  meals: { short: string; done: boolean }[];
  showMacros: boolean;
  showTarget: boolean;
  /** Main meals logged and calories near the goal: "Dieta rispettata"; otherwise just "La mia giornata". */
  complete: boolean;
};

export type WorkoutStickerData = {
  kind: 'workout';
  /** "Lunedì 14 dicembre" */
  dateLabel: string;
  title: string;
  minutes: number;
  kcal: number;
  exercises: number;
  sets: number;
  weekDone: number;
  weekPlanned: number;
  /** Monday to Sunday. */
  week: ('done' | 'todo' | 'rest')[];
  showWeek: boolean;
  /** Three big numbers only, the Strava way. */
  numbersOnly: boolean;
};

export type DishStickerData = {
  kind: 'dish';
  /** "PRANZO" */
  slotLabel: string;
  name: string;
  kcal: number;
  macros: { protein: number; carbs: number; fats: number } | null;
  /** The cut-out photo of the dish (transparent PNG/WebP), or null. */
  imageUrl: string | null;
  showMacros: boolean;
};

export type StickerData = DayStickerData | WorkoutStickerData | DishStickerData;

const SCALE = 3;
const W = 300;

const F = {
  regular: 'InterTight_400Regular',
  medium: 'InterTight_500Medium',
  semibold: 'InterTight_600SemiBold',
  bold: 'InterTight_700Bold',
  mono: 'JetBrainsMono_500Medium',
};

const INK = '#111111';
const GREY = '#6E6E73';
const MACRO = { P: '#F05A28', C: '#3E9470', G: '#F6B21B' };

const fmt = (n: number) => formatKcal(n);

async function loadFonts() {
  if (typeof document === 'undefined' || !document.fonts) return;
  await Promise.all(
    [`400 20px ${F.regular}`, `500 20px ${F.medium}`, `600 20px ${F.semibold}`, `700 20px ${F.bold}`, `500 20px ${F.mono}`].map((f) =>
      document.fonts.load(f).catch(() => undefined),
    ),
  );
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

type Ctx = CanvasRenderingContext2D;

function font(ctx: Ctx, family: string, size: number) {
  ctx.font = `${size}px ${family}`;
}

/** Text with extra space between letters (the mono labels), drawn char by char so it works on every browser. */
function spaced(ctx: Ctx, text: string, x: number, y: number, spacing: number, align: 'left' | 'right' | 'center' = 'left') {
  const widths = [...text].map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * Math.max(0, text.length - 1);
  let cx = align === 'left' ? x : align === 'right' ? x - total : x - total / 2;
  const prev = ctx.textAlign;
  ctx.textAlign = 'left';
  [...text].forEach((c, i) => {
    ctx.fillText(c, cx, y);
    cx += widths[i] + spacing;
  });
  ctx.textAlign = prev;
  return total;
}

function mono(ctx: Ctx, text: string, x: number, y: number, size: number, color: string, align: 'left' | 'right' | 'center' = 'left') {
  font(ctx, F.mono, size);
  ctx.fillStyle = color;
  return spaced(ctx, text.toUpperCase(), x, y, size * 0.16, align);
}

function rrect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** The app's gradient cards: a base colour, a light glow low on the left and a dark shade high on the right. */
function gradientCard(ctx: Ctx, w: number, h: number, tone: 'eat' | 'burn') {
  const [base, glow, shade] = tone === 'eat' ? ['#3E9470', '#B4EA6A', '#1D4A4E'] : ['#D2471F', '#F59A5B', '#4A1712'];
  rrect(ctx, 0, 0, w, h, 26);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  const r = Math.max(w, h) * 0.62;
  const g1 = ctx.createRadialGradient(0, h, 0, 0, h, r);
  g1.addColorStop(0, glow);
  g1.addColorStop(1, hexA(glow, 0));
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, w, h);
  const g2 = ctx.createRadialGradient(w, 0, 0, w, 0, r);
  g2.addColorStop(0, shade);
  g2.addColorStop(1, hexA(shade, 0));
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function hexA(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function panel(ctx: Ctx, w: number, h: number, color: string, radius = 24) {
  rrect(ctx, 0, 0, w, h, radius);
  ctx.fillStyle = color;
  ctx.fill();
}

function drawMark(ctx: Ctx, x: number, y: number, h: number, color: string) {
  const s = h / MARK_VIEWBOX_H;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.fill(new Path2D(MARK_PATH));
  ctx.restore();
  return (MARK_VIEWBOX_W * h) / MARK_VIEWBOX_H;
}

// The official logo artwork, the same files the app shows (see BrandWordmark).
const LOGO_WHITE = require('@/assets/images/fitlab-logo-white.webp');
const LOGO_BLACK = require('@/assets/images/fitlab-logo-black.webp');
const LOGO_RATIO = 1000 / 167;
const logos: { white: HTMLImageElement | null; black: HTMLImageElement | null } = { white: null, black: null };

async function loadLogos() {
  if (logos.white && logos.black) return;
  const [white, black] = await Promise.all([LOGO_WHITE, LOGO_BLACK].map((m) => loadImage(Asset.fromModule(m).uri)));
  logos.white = white;
  logos.black = black;
}

/** The FitLab logo, `h` tall at its mark: the official artwork, or the mark alone if the artwork didn't load. */
function drawLogo(ctx: Ctx, x: number, y: number, h: number, color: string, align: 'left' | 'center' = 'left') {
  const img = color.toUpperCase() === INK ? logos.black : logos.white;
  const lh = h * 1.05;
  const lw = lh * LOGO_RATIO;
  if (img) {
    const x0 = align === 'center' ? x - lw / 2 : x;
    const prev = ctx.shadowBlur;
    ctx.drawImage(img, x0, y, lw, lh);
    ctx.shadowBlur = prev;
    return lw;
  }
  const markW = (MARK_VIEWBOX_W * h) / MARK_VIEWBOX_H;
  drawMark(ctx, align === 'center' ? x - markW / 2 : x, y, h, color);
  return markW;
}

function check(ctx: Ctx, cx: number, cy: number, r: number, fill: string, stroke: string, done = true) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  if (done) {
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.43, cy + r * 0.03);
    ctx.lineTo(cx - r * 0.13, cy + r * 0.33);
    ctx.lineTo(cx + r * 0.45, cy - r * 0.28);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = r * 0.24;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  } else {
    ctx.strokeStyle = fill;
    ctx.globalAlpha *= 0.5;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.globalAlpha /= 0.5;
  }
}

function dumbbell(ctx: Ctx, cx: number, cy: number, w: number, color: string) {
  const s = w / 22;
  ctx.save();
  ctx.translate(cx - w / 2, cy - (11 * s) / 2);
  ctx.scale(s, s);
  ctx.fillStyle = color;
  rrect(ctx, 0, 3, 3, 5, 1.2);
  ctx.fill();
  rrect(ctx, 3.5, 0.5, 4, 10, 1.6);
  ctx.fill();
  ctx.fillRect(7, 4.3, 8, 2.4);
  rrect(ctx, 14.5, 0.5, 4, 10, 1.6);
  ctx.fill();
  rrect(ctx, 19, 3, 3, 5, 1.2);
  ctx.fill();
  ctx.restore();
}

/** Fits a text to a width by shrinking the font, from `size` down to `min`. */
function fitSize(ctx: Ctx, text: string, family: string, size: number, min: number, width: number) {
  let s = size;
  font(ctx, family, s);
  while (s > min && ctx.measureText(text).width > width) {
    s -= 1;
    font(ctx, family, s);
  }
  return s;
}

/** Splits a text into at most `max` lines of `width`. */
function wrap(ctx: Ctx, text: string, width: number, max: number) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width <= width || !line) line = next;
    else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  if (lines.length > max) {
    const kept = lines.slice(0, max);
    kept[max - 1] = `${kept[max - 1].replace(/\s+\S*$/, '')}…`;
    return kept;
  }
  return lines;
}

type Plan = { w: number; h: number; draw: (ctx: Ctx) => void | Promise<void> };

// ---------------------------------------------------------------- Giornata in target

function dayPlan(d: DayStickerData, style: StickerStyle): Plan {
  const pad = style === 'transparent' ? 4 : 20;
  const inner = W - pad * 2;
  const pct = d.target > 0 ? Math.round((d.kcal / d.target) * 100) : 0;
  const top = style === 'transparent' ? 0 : 32;
  let h = pad + top + 108;
  if (d.showMacros) h += 54;
  if (d.meals.length) h += 46;
  h += 30 + pad;
  const light = '#FFFFFF';
  return {
    w: W,
    h,
    draw: (ctx) => {
      if (style === 'card') gradientCard(ctx, W, h, 'eat');
      if (style === 'dark') panel(ctx, W, h, '#1C1C1E');
      if (style === 'transparent') {
        ctx.shadowColor = 'rgba(0,0,0,0.35)';
        ctx.shadowBlur = 8;
      }
      let y = pad;
      if (style !== 'transparent') {
        mono(ctx, d.complete ? 'Dieta rispettata' : 'La mia giornata', pad, y + 12, 8.5, 'rgba(255,255,255,0.8)');
        badge(ctx, W - pad, y + 1, d.complete ? 'In target' : `${pct}%`);
        y += top;
      } else {
        mono(ctx, `${d.complete ? 'Dieta rispettata' : 'La mia giornata'} · ${d.dateLabel}`, pad, y + 10, 9, light);
        y += 12;
      }
      ctx.fillStyle = light;
      font(ctx, F.semibold, 66);
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(fmt(d.kcal), pad - 2, y + 62);
      y += 70;
      font(ctx, F.regular, 14);
      const sub = d.showTarget ? `kcal su ${fmt(d.target)} · ` : 'kcal ';
      ctx.fillText(sub, pad, y + 16);
      const subW = ctx.measureText(sub).width;
      if (d.showTarget) {
        font(ctx, F.semibold, 14);
        ctx.fillText(`${pct}% del target`, pad + subW, y + 16);
      } else if (style !== 'transparent') {
        font(ctx, F.semibold, 14);
        ctx.fillText(`· ${d.dateLabel.toLowerCase()}`, pad + subW, y + 16);
      }
      y += 26;
      if (d.showMacros) {
        const gap = 14;
        const cw = (inner - gap * 2) / 3;
        d.macros.slice(0, 3).forEach((m, i) => {
          const x = pad + i * (cw + gap);
          mono(ctx, m.label, x, y + 12, 8, 'rgba(255,255,255,0.85)');
          ctx.fillStyle = light;
          font(ctx, F.semibold, 17);
          ctx.fillText(`${fmt(m.grams)}`, x, y + 32);
          const vw = ctx.measureText(`${fmt(m.grams)}`).width;
          font(ctx, F.regular, 10);
          ctx.fillText(' g', x + vw, y + 32);
          const prevShadow = ctx.shadowBlur;
          ctx.shadowBlur = 0;
          ctx.fillStyle = 'rgba(255,255,255,0.3)';
          rrect(ctx, x, y + 39, cw, 3, 1.5);
          ctx.fill();
          ctx.fillStyle = light;
          rrect(ctx, x, y + 39, cw * Math.max(0.04, Math.min(1, m.target > 0 ? m.grams / m.target : 0)), 3, 1.5);
          ctx.fill();
          ctx.shadowBlur = prevShadow;
        });
        y += 54;
      }
      if (d.meals.length) {
        const n = d.meals.length;
        const slot = inner / n;
        d.meals.forEach((m, i) => {
          const cx = pad + slot * i + slot / 2;
          check(ctx, cx, y + 12, 7, light, style === 'card' ? '#2C6B57' : style === 'dark' ? '#1C1C1E' : INK, m.done);
          mono(ctx, m.short, cx, y + 34, 7.5, 'rgba(255,255,255,0.85)', 'center');
        });
        y += 46;
      }
      if (style === 'transparent') drawLogo(ctx, pad, y + 6, 12, light);
      else {
        drawLogo(ctx, pad, y + 8, 11, light);
        mono(ctx, d.dateLabel, W - pad, y + 18, 8.5, 'rgba(255,255,255,0.8)', 'right');
      }
    },
  };
}

function badge(ctx: Ctx, right: number, y: number, text: string) {
  font(ctx, F.mono, 8);
  const t = text.toUpperCase();
  const tw = [...t].reduce((a, c) => a + ctx.measureText(c).width, 0) + 8 * 0.16 * (t.length - 1);
  const w = tw + 16;
  rrect(ctx, right - w, y, w, 17, 8.5);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  spaced(ctx, t, right - w + 8, y + 11.6, 8 * 0.16);
}

// ---------------------------------------------------------------- Seduta

function workoutPlan(d: WorkoutStickerData, style: StickerStyle): Plan {
  if (d.numbersOnly) return workoutNumbersPlan(d, style);
  const pad = style === 'transparent' ? 4 : 20;
  const inner = W - pad * 2;
  let h = pad + 30 + 20 + 58 + 112;
  if (d.showWeek && d.weekPlanned > 0) h += 52;
  h += pad;
  return {
    w: W,
    h,
    draw: (ctx) => {
      if (style === 'card') gradientCard(ctx, W, h, 'burn');
      if (style === 'dark') panel(ctx, W, h, '#1C1C1E');
      if (style === 'transparent') {
        ctx.shadowColor = 'rgba(0,0,0,0.35)';
        ctx.shadowBlur = 8;
      }
      const light = '#FFFFFF';
      let y = pad;
      drawLogo(ctx, pad, y + 2, 11, light);
      badge(ctx, W - pad, y, 'Seduta fatta');
      y += 30;
      ctx.fillStyle = light;
      font(ctx, F.regular, 14);
      ctx.fillText(d.dateLabel, pad, y + 14);
      y += 20;
      const ts = fitSize(ctx, d.title, F.semibold, 50, 26, inner);
      ctx.fillText(d.title, pad - 1, y + ts * 0.98);
      y += 58;
      const stats: [string, string, string][] = [
        ['Durata', duration(d.minutes), ''],
        ['Kcal', fmt(d.kcal), ''],
        ['Esercizi', String(d.exercises), ''],
        ['Serie', String(d.sets), ''],
      ];
      stats.forEach(([label, value], i) => {
        const x = pad + (i % 2) * (inner / 2 + 5);
        const yy = y + Math.floor(i / 2) * 52;
        mono(ctx, label, x, yy + 12, 8, 'rgba(255,255,255,0.85)');
        ctx.fillStyle = light;
        font(ctx, F.semibold, 24);
        ctx.fillText(value, x, yy + 40);
      });
      y += 112;
      if (d.showWeek && d.weekPlanned > 0) {
        mono(ctx, 'Settimana', pad, y + 10, 8, 'rgba(255,255,255,0.85)');
        font(ctx, F.regular, 11);
        ctx.fillStyle = light;
        ctx.textAlign = 'right';
        ctx.fillText(`${d.weekDone} / ${d.weekPlanned} sedute`, W - pad, y + 10);
        ctx.textAlign = 'left';
        const gap = 4;
        const cw = (inner - gap * 6) / 7;
        const prevShadow = ctx.shadowBlur;
        ctx.shadowBlur = 0;
        d.week.forEach((s, i) => {
          const x = pad + i * (cw + gap);
          ctx.fillStyle = s === 'rest' ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.22)';
          rrect(ctx, x, y + 18, cw, 30, 10);
          ctx.fill();
          if (s !== 'rest') {
            ctx.globalAlpha = s === 'done' ? 1 : 0.45;
            dumbbell(ctx, x + cw / 2, y + 33, 16, light);
            ctx.globalAlpha = 1;
          }
        });
        ctx.shadowBlur = prevShadow;
      }
    },
  };
}

function workoutNumbersPlan(d: WorkoutStickerData, style: StickerStyle): Plan {
  const pad = style === 'transparent' ? 6 : 24;
  const h = pad + 26 + 3 * 74 + 40 + pad;
  return {
    w: W,
    h,
    draw: (ctx) => {
      if (style === 'card') gradientCard(ctx, W, h, 'burn');
      if (style === 'dark') panel(ctx, W, h, '#1C1C1E');
      if (style === 'transparent') {
        ctx.shadowColor = 'rgba(0,0,0,0.35)';
        ctx.shadowBlur = 8;
      }
      const light = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.fillStyle = light;
      font(ctx, F.semibold, 17);
      ctx.fillText(d.title, W / 2, pad + 17);
      let y = pad + 26;
      ([['Durata', duration(d.minutes)], ['Kcal bruciate', fmt(d.kcal)], ['Esercizi', String(d.exercises)]] as const).forEach(([label, value]) => {
        mono(ctx, label, W / 2, y + 14, 9, light, 'center');
        ctx.fillStyle = light;
        ctx.textAlign = 'center';
        font(ctx, F.semibold, 40);
        ctx.fillText(value, W / 2, y + 56);
        y += 74;
      });
      ctx.textAlign = 'left';
      drawLogo(ctx, W / 2, y + 12, 14, light, 'center');
    },
  };
}

function duration(min: number) {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h > 0 ? (m ? `${h}h ${m}m` : `${h}h`) : `${m} min`;
}

// ---------------------------------------------------------------- Il mio piatto

function dishPlan(d: DishStickerData, style: StickerStyle, img: HTMLImageElement | null, measure: Ctx): Plan {
  const pad = 18;
  const photo = img ? 210 : 0;
  const overlap = img ? 40 : 0;
  font(measure, F.semibold, 20);
  const lines = wrap(measure, d.name, W - pad * 2 - (style === 'transparent' ? 0 : 0), 2);
  const cardH = pad + 22 + lines.length * 24 + 8 + 40 + (d.showMacros && d.macros ? 38 : 0) + pad - 6;
  const h = photo - overlap + cardH;
  return {
    w: W,
    h,
    draw: (ctx) => {
      const top = photo - overlap;
      ctx.save();
      ctx.translate(0, top);
      if (style === 'card') panel(ctx, W, cardH, '#FFFFFF');
      if (style === 'dark') panel(ctx, W, cardH, '#1C1C1E');
      ctx.restore();
      if (img) {
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.35)';
        ctx.shadowBlur = 24;
        ctx.shadowOffsetY = 12;
        ctx.drawImage(img, (W - photo) / 2, 0, photo, photo);
        ctx.restore();
      }
      const ink = style === 'card' ? INK : '#FFFFFF';
      const sub = style === 'card' ? GREY : 'rgba(255,255,255,0.8)';
      if (style === 'transparent') {
        ctx.shadowColor = 'rgba(0,0,0,0.35)';
        ctx.shadowBlur = 8;
      }
      let y = top + pad;
      mono(ctx, `${d.slotLabel} · Piano FitLab`, pad, y + 10, 8.5, sub);
      drawMark(ctx, W - pad - (MARK_VIEWBOX_W * 13) / MARK_VIEWBOX_H, y + 1, 13, ink);
      y += 22;
      ctx.fillStyle = ink;
      font(ctx, F.semibold, 20);
      lines.forEach((l, i) => ctx.fillText(l, pad, y + 18 + i * 24));
      y += lines.length * 24 + 8;
      font(ctx, F.semibold, 34);
      ctx.fillText(fmt(d.kcal), pad, y + 32);
      const kw = ctx.measureText(fmt(d.kcal)).width;
      font(ctx, F.regular, 13);
      ctx.fillStyle = sub;
      ctx.fillText(' kcal', pad + kw, y + 32);
      y += 40;
      if (d.showMacros && d.macros) {
        const chips: [string, string][] = [
          [MACRO.P, `P ${fmt(d.macros.protein)} g`],
          [MACRO.C, `C ${fmt(d.macros.carbs)} g`],
          [MACRO.G, `G ${fmt(d.macros.fats)} g`],
        ];
        let x = pad;
        const prevShadow = ctx.shadowBlur;
        chips.forEach(([color, text]) => {
          font(ctx, F.semibold, 11.5);
          const tw = ctx.measureText(text).width;
          const cw = tw + 30;
          ctx.shadowBlur = 0;
          ctx.fillStyle = style === 'card' ? '#F2F2F4' : 'rgba(255,255,255,0.16)';
          rrect(ctx, x, y + 4, cw, 26, 13);
          ctx.fill();
          ctx.shadowBlur = prevShadow;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(x + 12, y + 17, 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = ink;
          ctx.fillText(text, x + 20, y + 21);
          x += cw + 6;
        });
      }
      if (style === 'transparent') ctx.shadowBlur = 0;
    },
  };
}

// ---------------------------------------------------------------- render

/** Draws a sticker and returns it as a PNG blob (web only). */
export async function renderSticker(data: StickerData, style: StickerStyle): Promise<Blob> {
  await Promise.all([loadFonts(), loadLogos()]);
  const canvas = document.createElement('canvas');
  const measure = canvas.getContext('2d')!;
  const img = data.kind === 'dish' && data.imageUrl ? await loadImage(data.imageUrl) : null;
  const plan = data.kind === 'day' ? dayPlan(data, style) : data.kind === 'workout' ? workoutPlan(data, style) : dishPlan(data, style, img, measure);
  canvas.width = Math.round(plan.w * SCALE);
  canvas.height = Math.round(plan.h * SCALE);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(SCALE, SCALE);
  ctx.textBaseline = 'alphabetic';
  await plan.draw(ctx);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/png'));
}
