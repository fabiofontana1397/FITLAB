import { Image } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandMark } from '@/components/ui/brand-mark';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';

const LOGO_BLACK = require('@/assets/images/fitlab-logo-black.webp');
const LOGO_WHITE = require('@/assets/images/fitlab-logo-white.webp');
/** The official logo artwork's width / height. */
const LOGO_RATIO = 1000 / 167;
/** Where the letters "FITLAB" sit in the artwork, as a share of its width (measured on the 1000 px file: 244 → 997). */
const NAME_START = 0.244;
const NAME_END = 0.997;
const TAGLINE = 'BUILD YOUR BEST';

/** The FitLab logo for the welcome screen: the "F" mark alone, or (`name`) the full FITLAB artwork, optionally with the "Build your best" tagline: thin, light and spread
 * exactly across the letters "FITLAB" (not under the F mark). */
export function BrandWordmark({
  tagline = false,
  name = false,
  height = 72,
  style,
}: {
  tagline?: boolean;
  name?: boolean;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const logoHeight = height * 0.75;
  const logoWidth = logoHeight * LOGO_RATIO;
  const taglineSize = Math.max(9, Math.round(logoHeight * 0.26));
  return (
    <View style={[styles.root, style]}>
      {name ? (
        <Image
          source={dark ? LOGO_WHITE : LOGO_BLACK}
          style={{ width: logoWidth, height: logoHeight }}
          contentFit="contain"
          accessibilityLabel="FitLab"
        />
      ) : (
        <BrandMark height={height} />
      )}
      {tagline ? (
        <View
          accessible
          accessibilityLabel="Build your best"
          style={[
            styles.taglineRow,
            name
              ? { width: logoWidth * (NAME_END - NAME_START), marginLeft: logoWidth * NAME_START, marginTop: logoHeight * 0.14, alignSelf: 'flex-start' }
              : { gap: 4, marginTop: 6 },
          ]}>
          {TAGLINE.split('').map((ch, i) => (
            <ThemedText
              key={i}
              style={[styles.taglineChar, { fontSize: taglineSize, lineHeight: taglineSize * 1.3, color: theme.text }]}>
              {ch === ' ' ? '\u2002' : ch}
            </ThemedText>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center' },
  // Letters spread edge to edge under "FITLAB": light weight, no italic, no rules — quiet and elegant.
  taglineRow: { flexDirection: 'row', justifyContent: 'space-between' },
  taglineChar: { fontWeight: '300', letterSpacing: 0, opacity: 0.85 },
});
