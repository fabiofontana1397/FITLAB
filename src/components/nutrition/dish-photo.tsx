import { Platform, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { PhotoTile } from '@/components/ui/photo-tile';
import { FOOD_IMAGES_ENABLED } from '@/constants/food-images';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import type { MealImage } from '@/lib/planning/fitlab/dish-images';

// The app (iOS/Android) loads the photos from the published site unless EXPO_PUBLIC_MEAL_IMAGE_BASE_URL says otherwise.
const BASE_URL = (process.env.EXPO_PUBLIC_MEAL_IMAGE_BASE_URL || (Platform.OS === 'web' ? '' : 'https://fitlab-training.vercel.app')).replace(/\/$/, '');

/** Where to load a photo from. The web app serves it itself; a native build
 * has no site to resolve a path against, so it needs the base URL (CDN or
 * the deployed site) — without one there is no photo and the tile falls back. */
export function mealImageUri(image: MealImage, cutout = false): string | undefined {
  // The same photo with no background (scripts/assets/cutout-meal-photos.py), in public/images/meals/cutout.
  const path = cutout ? image.image.replace(/\/([^/]+)$/, '/cutout/$1') : image.image;
  if (/^https?:\/\//.test(path)) return path;
  if (BASE_URL) return `${BASE_URL}${path}`;
  return Platform.OS === 'web' ? path : undefined;
}

/** The photos are shot on white with the plate centred and air around it (scripts/assets/normalize-meal-photos.py): on
 * light screens the tile behind them is white, so the plate reads as one object, never as a square with a seam. On dark
 * screens the same photo with the white cut away (only the plate and the food) sits straight on the card's colour. */
const PHOTO_BACKGROUND = '#FFFFFF';

/** The grey tile with a fork and knife that stands in for every dish while pictures are off (constants/food-images.ts). */
export function DishPlaceholder({ size = 64, radius = 14 }: { size?: number; radius?: number }) {
  const theme = useTheme();
  return (
    <View aria-hidden style={[styles.empty, { width: size, height: size, borderRadius: radius, backgroundColor: theme.backgroundElement }]}>
      <Icon name="utensils" size={Math.round(size * 0.38)} color={theme.textTertiary} />
    </View>
  );
}

/**
 * A dish's photo in the Piano alimentare: a fixed square PhotoTile (always
 * the whole picture: the file is square and so is the tile, so nothing is
 * cropped), lazy on the web since the plan lists a whole week of meals. No
 * photo URL, or a file that fails, leaves a plate glyph instead.
 */
export function DishPhoto({ image, size = 64, radius = 14, eager = false }: { image: MealImage; size?: number; radius?: number; /** Load at once and show without a fade: for a photo that must already be there when it comes on screen (the recipe deck, which prefetches it). */ eager?: boolean }) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  if (!FOOD_IMAGES_ENABLED) return <DishPlaceholder size={size} radius={radius} />;
  // design-new: always the cut-out photo, so the plate sits straight on the app's colour in both themes.
  const uri = mealImageUri(image, true);
  const fallback = <Icon name="utensils" size={Math.round(size * 0.38)} color={theme.textTertiary} />;

  if (!uri) {
    return (
      <View
        style={[styles.empty, { width: size, height: size, borderRadius: radius, backgroundColor: theme.backgroundElement }]}
        accessibilityRole="image"
        accessibilityLabel={image.alt}>
        {fallback}
      </View>
    );
  }

  return (
    <PhotoTile
      source={{ uri, width: 512, height: 512 }}
      width={size}
      radius={radius}
      background="transparent"
      alt={image.alt}
      fallback={fallback}
      fill
      lazy={!eager}
      recyclingKey={`${image.id}-cutout`}
      transition={eager ? 0 : 150}
    />
  );
}

const styles = StyleSheet.create({
  empty: {
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
