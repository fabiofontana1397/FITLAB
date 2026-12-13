import { forwardRef, useState } from 'react';
import { Pressable, StyleSheet, View, type TextInput, type TextInputProps, type TextInputInstance } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AppTextInput } from '@/components/ui/app-text';
import { Icon } from '@/components/ui/icon';
import { Radius, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/lib/i18n';

export type AuthFieldProps = Omit<TextInputProps, 'style' | 'secureTextEntry'> & {
  label: string;
  /** Password field: shows an eye toggle to reveal what was typed. */
  secure?: boolean;
  /** Message under the field; also flips the border to the danger colour (never colour alone: the text says it too). */
  error?: string | null;
  hint?: string;
  /** A live requirement under the field (e.g. "Almeno 8 caratteri"): grey until met, then a green tick. */
  check?: { label: string; met: boolean };
};

/**
 * Input for the sign-in / sign-up screens: the label lives in the placeholder (and is read by screen readers), with an
 * inline error, an optional live requirement tick and a show/hide toggle on passwords. It is a plain controlled
 * TextInput underneath, so the screens keep owning value and validation.
 */
export const AuthField = forwardRef<TextInputInstance, AuthFieldProps>(function AuthField({ label, secure, error, hint, check, onFocus, onBlur, placeholder, ...rest }, ref) {
  const theme = useTheme();
  const t = useT();
  // Without an outline the field needs its fill to stand out: white on the light page, the raised grey on the dark one.
  const fill = useColorScheme() === 'dark' ? theme.backgroundElement : '#FFFFFF';
  const [revealed, setRevealed] = useState(false);

  return (
    <View style={styles.root}>
      <View
        style={[
          styles.box,
          {
            backgroundColor: fill,
            // No outline at all: the fill alone shapes the field and the caret shows where you are. Only an error draws
            // an edge (and its text says why).
            borderColor: theme.danger,
            borderWidth: error ? 1.5 : 0,
          },
        ]}>
        <AppTextInput
          ref={ref}
          accessibilityLabel={label}
          placeholder={placeholder ?? label}
          placeholderTextColor={theme.textTertiary}
          secureTextEntry={secure && !revealed}
          autoCorrect={false}
          onFocus={onFocus}
          onBlur={onBlur}
          style={[styles.input, { color: theme.text }]}
          {...rest}
        />
        {secure ? (
          <Pressable
            onPress={() => setRevealed((v) => !v)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={t(revealed ? 'auth.hidePassword' : 'auth.showPassword')}
            style={styles.eye}>
            <Icon name={revealed ? 'eyeOff' : 'eye'} size={20} color={theme.textSecondary} />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <ThemedText type="caption" style={{ color: theme.danger }} accessibilityLiveRegion="polite">
          {error}
        </ThemedText>
      ) : check ? (
        <View style={styles.checkRow} accessibilityLiveRegion="polite">
          <Icon name={check.met ? 'checkCircle' : 'checkCircleLine'} size={16} color={check.met ? theme.success : theme.textTertiary} />
          <ThemedText type="caption" style={{ color: check.met ? theme.text : theme.textSecondary }}>
            {check.label}
          </ThemedText>
        </View>
      ) : hint ? (
        <ThemedText type="caption" themeColor="textSecondary">
          {hint}
        </ThemedText>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  root: { gap: 6 },
  box: { flexDirection: 'row', alignItems: 'center', borderRadius: Radius.medium, minHeight: 54, paddingHorizontal: Spacing.three },
  input: { flex: 1, fontSize: 16, paddingVertical: 14, outlineStyle: 'none' } as never,
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 4 },
  eye: { paddingLeft: Spacing.two, height: 44, justifyContent: 'center' },
});
