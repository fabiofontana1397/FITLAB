import { Inter_300Light } from '@expo-google-fonts/inter/300Light';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import type { TextStyle } from 'react-native';

/**
 * The app's typeface is Inter, set light: a thin, neutral grotesk in the
 * spirit of editorial brand identities — big headlines in Regular, body copy
 * in Light, emphasis that never goes past SemiBold.
 *
 * Every weight is its own font file, registered under its own family name,
 * so a style picks a weight by picking a family (and leaves `fontWeight`
 * unset — on Android a custom family plus a fontWeight falls back to the
 * system font).
 */
export const APP_FONT_FILES = {
  Inter_300Light,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
};

type AppFamily = keyof typeof APP_FONT_FILES;

function numericWeight(weight: unknown): number {
  if (weight === 'bold') return 700;
  if (weight == null || weight === 'normal') return 400;
  const n = Number(weight);
  return Number.isFinite(n) ? n : 400;
}

/**
 * Maps the weight a style asks for onto the light scale, one step thinner
 * than the iOS weights the screens were designed with:
 * Regular → Light, Medium → Regular, Semibold → Medium, Bold → SemiBold.
 * Large display type (≥ 28 pt) is set no heavier than Regular, like the
 * headline of the reference; tiny type (< 13 pt) never goes below Regular,
 * so labels stay legible.
 */
function familyFor(weight: unknown, fontSize: number | undefined): AppFamily {
  const w = numericWeight(weight);
  const size = fontSize ?? 15;
  let family: AppFamily;
  if (w <= 400) family = 'Inter_300Light';
  else if (w <= 500) family = 'Inter_400Regular';
  else if (w <= 600) family = 'Inter_500Medium';
  else family = 'Inter_600SemiBold';

  if (size >= 28 && (family === 'Inter_500Medium' || family === 'Inter_600SemiBold')) family = 'Inter_400Regular';
  if (size < 13 && family === 'Inter_300Light') family = 'Inter_400Regular';
  return family;
}

/** Puts a flattened text style on the app typeface. Large type gets the tight
 * tracking Inter wants at display sizes. */
export function appFontStyle(flat: TextStyle, defaultWeight?: TextStyle['fontWeight']): TextStyle {
  const { fontWeight, ...rest } = flat;
  const size = flat.fontSize;
  const style: TextStyle = { ...rest, fontFamily: familyFor(fontWeight ?? defaultWeight, size) };
  if (size != null && size >= 22) {
    const tight = -Math.round(size * 0.022 * 100) / 100;
    style.letterSpacing = Math.min(flat.letterSpacing ?? 0, tight);
  }
  return style;
}
