/**
 * iPhone/Android app: the same canvas calls as the web (see sticker-canvas-types.ts), drawn with Skia on an
 * offscreen surface and encoded to PNG, so the stickers come out as on the web. The web build resolves to
 * sticker-canvas.ts.
 *
 * Canvas rules kept here: shadows are in device pixels (not scaled by the transform), `fillText` follows textAlign
 * and textBaseline, `arcTo` / `arc` extend the current path, `fillStyle` takes a colour or a radial gradient.
 */
import {
  ClipOp,
  FilterMode,
  ImageFormat,
  MipmapMode,
  PaintStyle,
  Skia,
  TileMode,
  type SkCanvas,
  type SkFont,
  type SkImage,
  type SkPath,
  type SkPathBuilder,
  type SkTypeface,
} from '@shopify/react-native-skia';
import { Asset } from 'expo-asset';

import type { StickerCtx, StickerGradient, StickerImage, StickerPath, StickerSurface } from './sticker-canvas-types';

const FONT_FILES: Record<string, number> = {
  InterTight_400Regular: require('@expo-google-fonts/inter-tight/400Regular/InterTight_400Regular.ttf'),
  InterTight_500Medium: require('@expo-google-fonts/inter-tight/500Medium/InterTight_500Medium.ttf'),
  InterTight_600SemiBold: require('@expo-google-fonts/inter-tight/600SemiBold/InterTight_600SemiBold.ttf'),
  InterTight_700Bold: require('@expo-google-fonts/inter-tight/700Bold/InterTight_700Bold.ttf'),
  JetBrainsMono_500Medium: require('@expo-google-fonts/jetbrains-mono/500Medium/JetBrainsMono_500Medium.ttf'),
};
const DEFAULT_FAMILY = 'InterTight_400Regular';

const typefaces = new Map<string, SkTypeface>();

async function localUri(module: number): Promise<string> {
  const asset = Asset.fromModule(module);
  if (!asset.localUri) await asset.downloadAsync();
  return asset.localUri ?? asset.uri;
}

export async function loadStickerFonts() {
  await Promise.all(
    Object.entries(FONT_FILES).map(async ([name, module]) => {
      if (typefaces.has(name)) return;
      try {
        const data = await Skia.Data.fromURI(await localUri(module));
        const typeface = Skia.Typeface.MakeFreeTypeFaceFromData(data);
        if (typeface) typefaces.set(name, typeface);
      } catch {
        // Falls back to the system font: the sticker still comes out.
      }
    }),
  );
}

/** A remote URL, a file or a bundled asset's URI. */
export async function loadStickerImage(url: string): Promise<StickerImage | null> {
  try {
    const data = await Skia.Data.fromURI(url);
    return Skia.Image.MakeImageFromEncoded(data);
  } catch {
    return null;
  }
}

/** A bundled image (the logos). */
export async function loadStickerAsset(module: number): Promise<StickerImage | null> {
  try {
    return await loadStickerImage(await localUri(module));
  } catch {
    return null;
  }
}

export function stickerSvgPath(svg: string): StickerPath {
  return Skia.Path.MakeFromSVGString(svg) ?? Skia.Path.Make();
}

class RadialGradient implements StickerGradient {
  private stops: [number, string][] = [];
  constructor(
    private cx: number,
    private cy: number,
    private r: number,
  ) {}
  addColorStop(offset: number, color: string) {
    this.stops.push([offset, color]);
  }
  shader() {
    const stops = [...this.stops].sort((a, b) => a[0] - b[0]);
    return Skia.Shader.MakeRadialGradient(
      { x: this.cx, y: this.cy },
      Math.max(this.r, 0.0001),
      stops.map(([, c]) => Skia.Color(c)),
      stops.map(([o]) => o),
      TileMode.Clamp,
    );
  }
}

type State = {
  fillStyle: string | StickerGradient;
  strokeStyle: string;
  lineWidth: number;
  shadowBlur: number;
  shadowColor: string;
  shadowOffsetX: number;
  shadowOffsetY: number;
  globalAlpha: number;
  family: string;
  size: number;
  textAlign: StickerCtx['textAlign'];
  textBaseline: StickerCtx['textBaseline'];
  /** The transform's scale, to keep shadows in device pixels as the canvas does. */
  scale: number;
};

class SkiaStickerCtx implements StickerCtx {
  private s: State = {
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    shadowBlur: 0,
    shadowColor: 'rgba(0,0,0,0)',
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    globalAlpha: 1,
    family: DEFAULT_FAMILY,
    size: 10,
    textAlign: 'start',
    textBaseline: 'alphabetic',
    scale: 1,
  };
  private stack: State[] = [];
  private path: SkPathBuilder = Skia.PathBuilder.Make();
  private fonts = new Map<string, SkFont>();

  constructor(private canvas: SkCanvas | null) {}

  get fillStyle() {
    return this.s.fillStyle;
  }
  set fillStyle(v) {
    this.s.fillStyle = v;
  }
  get strokeStyle() {
    return this.s.strokeStyle;
  }
  set strokeStyle(v) {
    this.s.strokeStyle = v;
  }
  get lineWidth() {
    return this.s.lineWidth;
  }
  set lineWidth(v) {
    this.s.lineWidth = v;
  }
  get shadowBlur() {
    return this.s.shadowBlur;
  }
  set shadowBlur(v) {
    this.s.shadowBlur = v;
  }
  get shadowColor() {
    return this.s.shadowColor;
  }
  set shadowColor(v) {
    this.s.shadowColor = v;
  }
  get shadowOffsetX() {
    return this.s.shadowOffsetX;
  }
  set shadowOffsetX(v) {
    this.s.shadowOffsetX = v;
  }
  get shadowOffsetY() {
    return this.s.shadowOffsetY;
  }
  set shadowOffsetY(v) {
    this.s.shadowOffsetY = v;
  }
  get globalAlpha() {
    return this.s.globalAlpha;
  }
  set globalAlpha(v) {
    this.s.globalAlpha = v;
  }
  get textAlign() {
    return this.s.textAlign;
  }
  set textAlign(v) {
    this.s.textAlign = v;
  }
  get textBaseline() {
    return this.s.textBaseline;
  }
  set textBaseline(v) {
    this.s.textBaseline = v;
  }
  get font() {
    return `${this.s.size}px ${this.s.family}`;
  }
  /** "20px InterTight_600SemiBold", as stickers.ts writes it. */
  set font(v: string) {
    const m = /([\d.]+)px\s+(.+)$/.exec(v.trim());
    if (!m) return;
    this.s.size = Number(m[1]);
    this.s.family = m[2].trim().replace(/^['"]|['"]$/g, '');
  }

  private skFont(): SkFont {
    const key = `${this.s.family}|${this.s.size}`;
    let f = this.fonts.get(key);
    if (!f) {
      const typeface = typefaces.get(this.s.family) ?? typefaces.get(DEFAULT_FAMILY);
      f = typeface ? Skia.Font(typeface, this.s.size) : Skia.Font(undefined, this.s.size);
      this.fonts.set(key, f);
    }
    return f;
  }

  private colorWithAlpha(color: string) {
    const c = Skia.Color(color);
    const out = new Float32Array(c);
    out[3] *= this.s.globalAlpha;
    return out;
  }

  private paint(kind: 'fill' | 'stroke') {
    const p = Skia.Paint();
    p.setAntiAlias(true);
    const style = kind === 'fill' ? this.s.fillStyle : this.s.strokeStyle;
    if (typeof style === 'string') p.setColor(this.colorWithAlpha(style));
    else {
      p.setShader((style as RadialGradient).shader());
      if (this.s.globalAlpha < 1) p.setAlphaf(this.s.globalAlpha);
    }
    if (kind === 'stroke') {
      p.setStyle(PaintStyle.Stroke);
      p.setStrokeWidth(this.s.lineWidth);
    }
    const shadow = Skia.Color(this.s.shadowColor);
    if (shadow[3] > 0 && (this.s.shadowBlur > 0 || this.s.shadowOffsetX !== 0 || this.s.shadowOffsetY !== 0)) {
      const k = this.s.scale || 1;
      const sigma = this.s.shadowBlur / 2 / k;
      p.setImageFilter(
        Skia.ImageFilter.MakeDropShadow(this.s.shadowOffsetX / k, this.s.shadowOffsetY / k, sigma, sigma, this.colorWithAlpha(this.s.shadowColor), null),
      );
    }
    return p;
  }

  save() {
    this.stack.push({ ...this.s });
    this.canvas?.save();
  }
  restore() {
    const prev = this.stack.pop();
    if (prev) this.s = prev;
    this.canvas?.restore();
  }
  translate(x: number, y: number) {
    this.canvas?.translate(x, y);
  }
  scale(x: number, y: number) {
    this.s.scale *= Math.sqrt(Math.abs(x * y));
    this.canvas?.scale(x, y);
  }
  beginPath() {
    this.path = Skia.PathBuilder.Make();
  }
  moveTo(x: number, y: number) {
    this.path.moveTo(x, y);
  }
  lineTo(x: number, y: number) {
    this.path.lineTo(x, y);
  }
  arcTo(x1: number, y1: number, x2: number, y2: number, r: number) {
    this.path.arcToTangent(x1, y1, x2, y2, r);
  }
  arc(x: number, y: number, r: number, start: number, end: number) {
    const sweep = ((end - start) * 180) / Math.PI;
    if (Math.abs(sweep) >= 360) this.path.addCircle(x, y, r);
    else this.path.arcToOval(Skia.XYWHRect(x - r, y - r, 2 * r, 2 * r), (start * 180) / Math.PI, sweep, false);
  }
  closePath() {
    this.path.close();
  }
  fill(path?: StickerPath) {
    this.canvas?.drawPath((path as SkPath | undefined) ?? this.path.build(), this.paint('fill'));
  }
  stroke() {
    this.canvas?.drawPath(this.path.build(), this.paint('stroke'));
  }
  clip() {
    this.canvas?.clipPath(this.path.build(), ClipOp.Intersect, true);
  }
  fillRect(x: number, y: number, w: number, h: number) {
    this.canvas?.drawRect(Skia.XYWHRect(x, y, w, h), this.paint('fill'));
  }
  measureText(text: string) {
    const font = this.skFont();
    const widths = font.getGlyphWidths(font.getGlyphIDs(text));
    return { width: widths.reduce((a, b) => a + b, 0) };
  }
  fillText(text: string, x: number, y: number) {
    if (!this.canvas) return;
    const font = this.skFont();
    const width = this.measureText(text).width;
    const align = this.s.textAlign;
    const dx = align === 'center' ? -width / 2 : align === 'right' || align === 'end' ? -width : 0;
    const { ascent, descent } = font.getMetrics();
    const base = this.s.textBaseline;
    const dy = base === 'top' ? -ascent : base === 'middle' ? -(ascent + descent) / 2 : base === 'bottom' ? -descent : 0;
    this.canvas.drawText(text, x + dx, y + dy, this.paint('fill'), font);
  }
  drawImage(img: StickerImage, x: number, y: number, w: number, h: number) {
    if (!this.canvas) return;
    const image = img as SkImage;
    this.canvas.drawImageRectOptions(
      image,
      Skia.XYWHRect(0, 0, image.width(), image.height()),
      Skia.XYWHRect(x, y, w, h),
      FilterMode.Linear,
      MipmapMode.Linear,
      this.paint('fill'),
    );
  }
  createRadialGradient(_x0: number, _y0: number, _r0: number, x1: number, y1: number, r1: number): StickerGradient {
    return new RadialGradient(x1, y1, r1);
  }
}

/** A context to measure text before the sticker's size is known. */
export function createMeasureCtx(): StickerCtx {
  return new SkiaStickerCtx(null);
}

export function createStickerSurface(width: number, height: number): StickerSurface {
  const surface = Skia.Surface.Make(width, height) ?? Skia.Surface.MakeOffscreen(width, height);
  if (!surface) throw new Error('Skia surface');
  const canvas = surface.getCanvas();
  canvas.clear(Skia.Color('transparent'));
  return {
    ctx: new SkiaStickerCtx(canvas),
    finish: async () => {
      surface.flush();
      const base64 = surface.makeImageSnapshot().encodeToBase64(ImageFormat.PNG, 100);
      return { uri: `data:image/png;base64,${base64}`, width, height, base64 };
    },
  };
}
