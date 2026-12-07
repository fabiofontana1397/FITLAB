import { Children, forwardRef, type ReactNode } from 'react';
import { StyleSheet, Text, TextInput, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type TextInputInstance, type TextInstance } from 'react-native';

import { SYSTEM_FONT_FAMILY, systemFontWeight } from '@/constants/fonts';
import { toEnglish } from '@/lib/i18n/auto';
import { useAppStore } from '@/store/app-store';

/**
 * The text of a Text in the chosen language (lib/i18n/auto.ts). A run of plain strings and numbers is translated as
 * one sentence first (so "Mese {n}" templates match), otherwise piece by piece; elements are left alone.
 */
function translateChildren(children: ReactNode): ReactNode {
  if (typeof children === 'string') return toEnglish(children);
  if (!Array.isArray(children)) return children;
  const parts = Children.toArray(children);
  if (parts.length && parts.every((c) => typeof c === 'string' || typeof c === 'number')) {
    const whole = parts.join('');
    const en = toEnglish(whole);
    if (en !== whole) return en;
  }
  return children.map((c) => (typeof c === 'string' ? toEnglish(c) : c));
}

/** Puts a style on the system font with a weight iOS actually has,
 * unless the style already names its own fontFamily (e.g. monospace). */
export function withAppFont(style: StyleProp<TextStyle>, defaultWeight?: TextStyle['fontWeight']): TextStyle {
  const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  if (flat.fontFamily) return flat;
  return { ...flat, fontFamily: SYSTEM_FONT_FAMILY, fontWeight: systemFontWeight(flat.fontWeight ?? defaultWeight) };
}

/** RN Text that renders in the system font. ThemedText builds on it; use it directly
 * where there is no theme styling to apply (chart labels, etc.). */
export const AppText = forwardRef<TextInstance, TextProps>(function AppText({ style, children, ...rest }, ref) {
  const english = useAppStore((s) => s.language) === 'en';
  return (
    <Text ref={ref} style={withAppFont(style)} {...rest}>
      {english ? translateChildren(children) : children}
    </Text>
  );
});

/** RN TextInput that renders in the system font. */
export const AppTextInput = forwardRef<TextInputInstance, TextInputProps>(function AppTextInput({ style, placeholder, ...rest }, ref) {
  const english = useAppStore((s) => s.language) === 'en';
  return <TextInput ref={ref} style={withAppFont(style, '500')} placeholder={english && placeholder ? toEnglish(placeholder) : placeholder} {...rest} />;
});
