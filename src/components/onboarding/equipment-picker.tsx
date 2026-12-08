import { useState } from 'react';
import { Pressable, StyleSheet, View, useColorScheme } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { PhotoTile } from '@/components/ui/photo-tile';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { hapticSelection } from '@/lib/haptics';
import { EQUIPMENT_ICON, EQUIPMENT_PHOTOS } from '@/lib/questionnaire/equipment-photos';
import type { Question } from '@/lib/questionnaire/schema';

const COLUMNS = 3;
const GAP = Spacing.two;

/**
 * "Che attrezzi hai?" as a photo grid (like the food picker). "Nessuna" stands alone above it and clears the rest;
 * picking any tool clears "Nessuna". Missing photos show the tool's icon (lib/questionnaire/equipment-photos.ts).
 */
export function EquipmentPicker({ question, value, onChange }: { question: Question; value: unknown; onChange: (v: string[] | undefined) => void }) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const [width, setWidth] = useState(0);
  const selected = new Set(Array.isArray(value) ? (value as string[]) : []);
  const tools = (question.options ?? []).filter((o) => o.value !== 'none');
  const none = selected.has('none');
  const tile = width > 0 ? Math.floor((width - GAP * (COLUMNS - 1)) / COLUMNS) : 0;
  const photo = Math.max(0, tile - Spacing.two * 2);
  const fill = dark ? theme.backgroundElement : '#FFFFFF';

  const toggle = (id: string) => {
    hapticSelection();
    if (id === 'none') return onChange(none ? undefined : ['none']);
    const next = new Set(selected);
    next.delete('none');
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange(next.size ? [...next] : undefined);
  };

  return (
    <View style={{ gap: Spacing.three }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Pressable
        onPress={() => toggle('none')}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: none }}
        style={[styles.noneRow, { backgroundColor: none ? theme.text : fill }]}>
        <ThemedText type="smallBold" style={{ color: none ? theme.background : theme.text }}>
          Nessun attrezzo, solo corpo libero
        </ThemedText>
      </Pressable>
      {tile > 0 ? (
        <View style={styles.grid}>
          {tools.map((o) => {
            const on = selected.has(o.value);
            const src = EQUIPMENT_PHOTOS[o.value];
            const placeholder = (
              <View style={[styles.placeholder, { width: photo, height: photo, backgroundColor: dark ? theme.backgroundSelected : '#F2F2F4' }]}>
                <Icon name={EQUIPMENT_ICON[o.value] ?? 'training'} size={Math.round(photo * 0.36)} color={theme.textTertiary} />
              </View>
            );
            return (
              <Pressable
                key={o.value}
                onPress={() => toggle(o.value)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={o.label}
                style={({ pressed }) => [styles.tile, { width: tile, backgroundColor: on ? theme.text : fill, transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
                {src ? <PhotoTile source={src} width={photo} radius={Radius.small} background="#FFFFFF" fallback={placeholder} /> : placeholder}
                <ThemedText type="caption" numberOfLines={2} style={[styles.label, { color: on ? theme.background : theme.text }, on && { fontWeight: '700' }]}>
                  {o.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  noneRow: { height: 52, borderRadius: Radius.large, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  tile: { borderRadius: Radius.medium, padding: Spacing.two, gap: 6, alignItems: 'center' },
  placeholder: { borderRadius: Radius.small, alignItems: 'center', justifyContent: 'center' },
  label: { textAlign: 'center', minHeight: 32 },
});
