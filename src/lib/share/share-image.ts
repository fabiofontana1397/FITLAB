/**
 * Getting a sticker out of the app (web): onto the clipboard, to paste into an Instagram story as a sticker the way
 * Strava does, or through the system share sheet as an image. Where neither is possible, the PNG is downloaded.
 */
import { Platform } from 'react-native';

/** Stickers are drawn on a canvas: only the web app has one. */
export const canMakeStickers = Platform.OS === 'web' && typeof document !== 'undefined';

/**
 * Puts the PNG on the clipboard. Takes the blob as a promise so Safari still sees the tap that started it (it refuses
 * a clipboard write that comes after an await). True when it worked.
 */
export async function copyImage(png: Promise<Blob>): Promise<boolean> {
  try {
    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) return false;
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
    return true;
  } catch {
    return false;
  }
}

/** Opens the share sheet with the image. 'shared', 'cancelled', or 'unsupported' when the browser can't share files. */
export async function shareImage(png: Blob, fileName: string): Promise<'shared' | 'cancelled' | 'unsupported'> {
  const file = new File([png], fileName, { type: 'image/png' });
  if (!navigator.canShare?.({ files: [file] })) return 'unsupported';
  try {
    await navigator.share({ files: [file] });
    return 'shared';
  } catch (e) {
    return e instanceof DOMException && e.name === 'AbortError' ? 'cancelled' : 'unsupported';
  }
}

/** Saves the PNG as a file: the fallback where the browser can neither copy nor share an image. */
export function downloadImage(png: Blob, fileName: string) {
  const url = URL.createObjectURL(png);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
