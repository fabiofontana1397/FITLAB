import { useEffect, useRef } from 'react';
import { LayoutAnimation, Platform, Pressable, StyleSheet, type TextInput, UIManager, View, useColorScheme, type TextInputInstance } from 'react-native';

import { AppTextInput } from '@/components/ui/app-text';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { hapticSelection } from '@/lib/haptics';

if (Platform.OS === 'android') UIManager.setLayoutAnimationEnabledExperimental?.(true);

/**
 * A yes/no question with the details on the same screen: two big Sì / No buttons; after Sì a box opens to write
 * which (allergies → the foods left out, lib/planning/fitlab/pools.ts; pains and injuries → the exercises left out,
 * lib/planning/exercise-constraints.ts). A No clears what was written.
 */
export function YesNoText({
  has,
  text,
  onHas,
  onText,
  placeholder,
  textLabel,
}: {
  has: unknown;
  text: unknown;
  onHas: (v: 'yes' | 'no') => void;
  onText: (v: string) => void;
  placeholder: string;
  textLabel: string;
}) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const input = useRef<TextInputInstance>(null);
  const yes = has === 'yes';

  useEffect(() => {
    if (yes) setTimeout(() => input.current?.focus(), 250);
  }, [yes]);

  const pick = (v: 'yes' | 'no') => {
    hapticSelection();
    LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
    onHas(v);
    if (v === 'no' && text) onText('');
  };

  const fill = dark ? theme.backgroundElement : '#FFFFFF';
  return (
    <View style={styles.root}>
      <View style={styles.row}>
        {(['yes', 'no'] as const).map((v) => {
          const on = has === v;
          return (
            <Pressable
              key={v}
              onPress={() => pick(v)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={({ pressed }) => [styles.choice, { backgroundColor: on ? theme.text : fill, transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
              <ThemedText type="subtitle" style={{ color: on ? theme.background : theme.text }}>
                {v === 'yes' ? 'Sì' : 'No'}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
      {yes ? (
        <AppTextInput
          ref={input}
          value={typeof text === 'string' ? text : ''}
          onChangeText={onText}
          placeholder={placeholder}
          placeholderTextColor={theme.textTertiary}
          accessibilityLabel={textLabel}
          multiline
          style={[styles.input, { backgroundColor: fill, color: theme.text, outlineStyle: 'none' } as object]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: Spacing.three },
  row: { flexDirection: 'row', gap: Spacing.three },
  choice: { flex: 1, height: 64, borderRadius: Radius.large, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 96, borderRadius: Radius.large, padding: Spacing.three, fontSize: 17, lineHeight: 22, textAlignVertical: 'top' },
});
