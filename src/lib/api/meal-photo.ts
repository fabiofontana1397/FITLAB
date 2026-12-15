// Calories and macros from a photo of a meal: client for the analyze-meal Edge Function (Gemini, no Claude credits).
// The model recognises the foods on the plate, estimates their grams and matches them to the FitLab catalogue;
// foods the catalogue does not have come back with values per 100 g, already saved in food_items (source 'photo')
// so they can be logged and read back on any device like every other food.
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { toFood, type Raw } from '@/lib/api/food-search';
import { findFood, type FoodItem } from '@/lib/mock/food-database';
import { supabase } from '@/lib/supabase/client';
import { useExternalFoodsStore } from '@/store/external-foods-store';

export type MealPhotoItem = {
  food: FoodItem;
  grams: number;
  /** How sure the estimate is: "bassa" items are flagged so the person checks them. */
  confidence: 'alta' | 'media' | 'bassa';
};

export type MealPhotoResult = { dish: string; items: MealPhotoItem[] };

export type MealPhoto = { uri: string; base64: string; mediaType: string };

/** Longest side sent to the model: enough to recognise a plate, far less to upload than a 12 MP photo. */
const MAX_SIDE = 1280;

/**
 * Takes the photo. On iPhone (app) the camera opens straight away; on the web version the browser's own sheet
 * offers "Scatta foto" and the photo library in one tap. Returns null if the person cancels.
 */
export async function pickMealPhoto(): Promise<MealPhoto | null> {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: Platform.OS === 'web' ? 0.9 : 0.4, base64: true, exif: false };
  let result: ImagePicker.ImagePickerResult;
  if (Platform.OS === 'web') {
    result = await ImagePicker.launchImageLibraryAsync(options);
  } else {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error('Serve il permesso di usare la fotocamera per fotografare il piatto.');
    result = await ImagePicker.launchCameraAsync(options);
  }
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;
  if (Platform.OS === 'web') {
    const small = await downscaleOnWeb(asset.uri);
    if (small) return small;
  }
  const base64 = asset.base64 ?? (asset.uri.startsWith('data:') ? asset.uri.split(',')[1] : null);
  if (!base64) throw new Error('Non riesco a leggere la foto.');
  return { uri: asset.uri, base64, mediaType: asset.mimeType ?? 'image/jpeg' };
}

/** Redraws the photo at most MAX_SIDE wide as a JPEG, in the browser. */
async function downscaleOnWeb(uri: string): Promise<MealPhoto | null> {
  try {
    const img = new window.Image();
    img.src = uri;
    await img.decode();
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    return { uri: dataUrl, base64: dataUrl.split(',')[1], mediaType: 'image/jpeg' };
  } catch {
    return null;
  }
}

/** Sends the photo to the server and returns the foods it sees, or throws an Error whose message is shown to the person. */
export async function analyzeMealPhoto(photo: MealPhoto): Promise<MealPhotoResult> {
  const { data, error } = await supabase.functions.invoke('analyze-meal', { body: { base64: photo.base64, mediaType: photo.mediaType } });
  if (error) {
    const status = (error as { context?: { status?: number } }).context?.status;
    let detail = '';
    try {
      const body = await (error as { context?: Response }).context?.json?.();
      detail = typeof body?.error === 'string' ? body.error : '';
    } catch {
      /* no readable body */
    }
    if (status === 404) throw new Error('Il riconoscimento da foto non è ancora attivo sul server.');
    if (status === 401) throw new Error('Sessione scaduta: esci e rientra, poi riprova.');
    if (status === 429 || detail === 'daily_limit') throw new Error('Hai raggiunto le foto dei pasti di oggi. Domani potrai usarle di nuovo; intanto cerca gli alimenti per nome.');
    if (status === 503) throw new Error('Il riconoscimento da foto è molto richiesto in questo momento. Riprova tra un minuto.');
    if (/troppo grande/i.test(detail)) throw new Error('La foto è troppo grande. Riprova con una foto normale del piatto.');
    if (/GEMINI_API_KEY/i.test(detail)) throw new Error('Il riconoscimento da foto non è ancora configurato sul server.');
    if (/quota|billing|rate/i.test(detail)) throw new Error('Il riconoscimento da foto non è disponibile in questo momento. Riprova più tardi.');
    throw new Error('Non riesco ad analizzare la foto. Riprova tra poco.');
  }
  const raw = data as { dish?: string; items?: { foodId: string; grams: number; confidence: MealPhotoItem['confidence']; food?: Raw }[] };
  const fresh = (raw.items ?? []).map((i) => i.food).filter((f): f is Raw => !!f).map(toFood);
  if (fresh.length > 0) useExternalFoodsStore.getState().remember(fresh);
  const items: MealPhotoItem[] = [];
  for (const i of raw.items ?? []) {
    const food = findFood(i.foodId);
    if (food) items.push({ food, grams: Math.max(1, Math.round(i.grams)), confidence: i.confidence });
  }
  return { dish: raw.dish ?? '', items };
}
