/**
 * Getting a sticker out of the iPhone/Android app: onto the clipboard (then paste it into an Instagram story, as
 * Strava does) or through the system share sheet (Instagram, Messaggi, Salva immagine…). The web build resolves to
 * share-image.ts.
 */
import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import type { StickerPng } from './sticker-canvas-types';

/** Stickers are drawn with Skia in the app. */
export const canMakeStickers = true;

/** Nothing to free: the preview is a data URI. */
export function releaseSticker(_png: StickerPng) {}

export async function copyImage(png: Promise<StickerPng>): Promise<boolean> {
  try {
    const { base64 } = await png;
    if (!base64) return false;
    await Clipboard.setImageAsync(base64);
    return true;
  } catch {
    return false;
  }
}

/** Writes the PNG to the cache under its name, so the share sheet shows "FitLab-….png". */
export async function writeStickerFile(sticker: StickerPng, fileName: string): Promise<File> {
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  await file.write(sticker.base64 ?? '', { encoding: 'base64' });
  return file;
}

export async function shareImage(sticker: StickerPng, fileName: string): Promise<'shared' | 'cancelled' | 'unsupported'> {
  try {
    if (!(await Sharing.isAvailableAsync())) return 'unsupported';
    const file = await writeStickerFile(sticker, fileName);
    await Sharing.shareAsync(file.uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Condividi sticker' });
    return 'shared';
  } catch {
    return 'cancelled';
  }
}

/** The app has no downloads folder: the share sheet offers "Salva immagine" and "Salva su File". */
export async function downloadImage(sticker: StickerPng, fileName: string) {
  await shareImage(sticker, fileName);
}
