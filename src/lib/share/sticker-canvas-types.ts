/**
 * The part of the 2D canvas API the stickers use (stickers.ts). On the web it is the browser's canvas
 * (sticker-canvas.ts); in the iPhone/Android app the same calls are drawn with Skia (sticker-canvas.native.ts), so
 * one drawing code makes the same sticker everywhere.
 */

export interface StickerGradient {
  addColorStop(offset: number, color: string): void;
}

/** An image ready to draw: an HTMLImageElement on the web, a Skia image in the app. */
export type StickerImage = object;

/** An SVG path ready to fill: a Path2D on the web, a Skia path in the app. */
export type StickerPath = object;

export interface StickerCtx {
  fillStyle: string | StickerGradient;
  strokeStyle: string;
  lineWidth: number;
  shadowBlur: number;
  shadowColor: string;
  shadowOffsetX: number;
  shadowOffsetY: number;
  globalAlpha: number;
  font: string;
  textAlign: 'left' | 'right' | 'center' | 'start' | 'end';
  textBaseline: 'alphabetic' | 'middle' | 'top' | 'bottom';
  save(): void;
  restore(): void;
  translate(x: number, y: number): void;
  scale(x: number, y: number): void;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  arcTo(x1: number, y1: number, x2: number, y2: number, r: number): void;
  arc(x: number, y: number, r: number, start: number, end: number): void;
  closePath(): void;
  fill(path?: StickerPath): void;
  stroke(): void;
  clip(): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number): void;
  measureText(text: string): { width: number };
  drawImage(img: StickerImage, x: number, y: number, w: number, h: number): void;
  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): StickerGradient;
}

/**
 * A finished sticker: `uri` shows it (an object URL on the web, a data URI in the app), `width`/`height` are its
 * pixels. On the web `blob` is the PNG; in the app `base64` is.
 */
export type StickerPng = { uri: string; width: number; height: number; blob?: Blob; base64?: string };

export type StickerSurface = { ctx: StickerCtx; finish(): Promise<StickerPng> };
