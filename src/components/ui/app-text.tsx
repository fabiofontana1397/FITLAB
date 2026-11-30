import { forwardRef } from 'react';
import { StyleSheet, Text, TextInput, type StyleProp, type TextInputProps, type TextProps, type TextStyle } from 'react-native';

import { appFontStyle } from '@/constants/fonts';

/** Puts a style on the app typeface (Inter, light scale),
 * unless the style already names its own fontFamily (e.g. monospace). */
export function withAppFont(style: StyleProp<TextStyle>, defaultWeight?: TextStyle['fontWeight']): TextStyle {
  const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  if (flat.fontFamily) return flat;
  return appFontStyle(flat, defaultWeight);
}

/** RN Text that renders in the app typeface. ThemedText builds on it; use it directly
 * where there is no theme styling to apply (chart labels, etc.). */
export const AppText = forwardRef<Text, TextProps>(function AppText({ style, ...rest }, ref) {
  return <Text ref={ref} style={withAppFont(style)} {...rest} />;
});

/** RN TextInput that renders in the app typeface. */
export const AppTextInput = forwardRef<TextInput, TextInputProps>(function AppTextInput({ style, ...rest }, ref) {
  return <TextInput ref={ref} style={withAppFont(style, '500')} {...rest} />;
});
