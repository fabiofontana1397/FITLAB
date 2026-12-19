/**
 * Web: the stickers are drawn on the browser's canvas (the app build resolves to sticker-canvas.native.ts, Skia).
 * The fonts are the app's own (Inter Tight, JetBrains Mono), already loaded on the page.
 */
import { Asset } from 'expo-asset';

import type { StickerCtx, StickerImage, StickerPath, StickerSurface } from './sticker-canvas-types';

const FONTS = ['400 20px InterTight_400Regular', '500 20px InterTight_500Medium', '600 20px InterTight_600SemiBold', '700 20px InterTight_700Bold', '500 20px JetBrainsMono_500Medium'];

export async function loadStickerFonts() {
  if (typeof document === 'undefined' || !document.fonts) return;
  await Promise.all(FONTS.map((f) => document.fonts.load(f).catch(() => undefined)));
}

export function loadStickerImage(url: string): Promise<StickerImage | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** A bundled image (the logos). */
export function loadStickerAsset(module: number): Promise<StickerImage | null> {
  return loadStickerImage(Asset.fromModule(module).uri);
}

export function stickerSvgPath(svg: string): StickerPath {
  return new Path2D(svg);
}

/** A context to measure text before the sticker's size is known. */
export function createMeasureCtx(): StickerCtx {
  return document.createElement('canvas').getContext('2d') as unknown as StickerCtx;
}

export function createStickerSurface(width: number, height: number): StickerSurface {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d') as unknown as StickerCtx;
  return {
    ctx,
    finish: () =>
      new Promise((resolve, reject) =>
        canvas.toBlob((blob) => {
          if (!blob) return reject(new Error('toBlob'));
          resolve({ uri: URL.createObjectURL(blob), width, height, blob });
        }, 'image/png'),
      ),
  };
}
