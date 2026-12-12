/**
 * design-new: the building blocks of the orra look, shared by every page.
 *
 * - GradientCard: the "Assunte" (green) and "Bruciate" (orange) cards, a base colour with a glow low on the left
 *   and a shade high on the right.
 * - OrraBadge: the outlined capsule on a gradient card ("IN LINEA", "ATTIVO").
 * - MonoLabel: the small uppercase JetBrains Mono labels ("PESO", "PROTEINE").
 * - DarkCapsule / DarkPill: the dark strip that holds days or a selector, with the active item as a white pill.
 * - StatPill: a grey capsule with a white icon circle, a mono label and a value.
 * - PillRow: a rounded row inside a panel (meal, exercise, registration), with a black icon circle or a photo.
 * - DashedBar: the segmented progress line of the orra cards.
 * - ArrowCircle: the outlined round arrow at the top right of a panel.
 */
import { usePanelColor } from '@/hooks/use-panel-color';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AppText } from '@/components/ui/app-text';
import { Icon, type IconName } from '@/components/ui/icon';
import { MONO_FONT_FAMILY } from '@/constants/fonts';
import { Orra } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type Tone = 'eat' | 'burn';

/** The Assunte (green) or Bruciate (orange) card's gradient, as a background style for any box or button. */
export function gradientStyle(tone: Tone): ViewStyle {
  const c = Orra[tone];
  const image = `radial-gradient(circle at 0% 100%, ${c.glow} 0%, transparent 55%), radial-gradient(circle at 100% 30%, ${c.shade} 0%, transparent 62%)`;
  // Web draws the CSS gradients directly; native (New Architecture) takes the same string as its background image.
  return Platform.OS === 'web'
    ? ({ backgroundColor: c.base, backgroundImage: image } as ViewStyle)
    : ({ backgroundColor: c.base, experimental_backgroundImage: image } as ViewStyle);
}

export function GradientCard({
  tone,
  children,
  style,
  onPress,
  accessibilityLabel,
}: {
  tone: Tone;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const body = <View style={[styles.gradientCard, gradientStyle(tone), style]}>{children}</View>;
  if (!onPress) return body;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1, flex: (StyleSheet.flatten(style) as ViewStyle | undefined)?.flex })}>
      {body}
    </Pressable>
  );
}

export function OrraBadge({ label }: { label: string }) {
  return (
    <View style={styles.badge}>
      <AppText style={styles.badgeText}>{label.toUpperCase()}</AppText>
    </View>
  );
}

export function MonoLabel({ children, color, style, numberOfLines }: { children: ReactNode; color?: string; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  const theme = useTheme();
  return <AppText numberOfLines={numberOfLines} style={[styles.mono, { color: color ?? theme.textSecondary }, style]}>{typeof children === 'string' ? children.toUpperCase() : children}</AppText>;
}

export function DarkCapsule({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const panel = usePanelColor();
  return <View style={[styles.darkCapsule, { backgroundColor: panel }, style]}>{children}</View>;
}

/** A selector on a dark capsule: equal segments, the chosen one a white pill. */
export function DarkSegmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const panel = usePanelColor();
  return (
    <View style={[styles.darkCapsule, styles.segRow, { backgroundColor: panel }]}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[styles.segItem, active && { backgroundColor: Orra.pill }]}>
            <AppText style={[styles.segText, { color: active ? Orra.inkOnPill : Orra.inactiveOnDark, fontWeight: active ? '600' : '400' }]}>{o.label}</AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

export function StatPill({ icon, label, value, unit, style }: { icon?: IconName; label: string; value: string; unit?: string; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return (
    <View style={[styles.statPill, { backgroundColor: theme.backgroundElevated }, !icon && { paddingLeft: 16 }, style]}>
      {icon ? (
        <View style={[styles.statIcon, { backgroundColor: theme.backgroundSelected }]}>
          <Icon name={icon} size={16} color={theme.text} />
        </View>
      ) : null}
      <View style={{ flexShrink: 1 }}>
        <MonoLabel style={{ fontSize: 9 }}>{label}</MonoLabel>
        <ThemedText style={styles.statValue} numberOfLines={1}>
          {value}
          {unit ? <ThemedText style={styles.statUnit} themeColor="textSecondary">{` ${unit}`}</ThemedText> : null}
        </ThemedText>
      </View>
    </View>
  );
}

export function IconCircle({ icon, size = 36 }: { icon: IconName; size?: number }) {
  const panel = usePanelColor();
  return (
    <View style={[styles.iconCircle, { width: size, height: size, borderRadius: size / 2, backgroundColor: panel }]}>
      <Icon name={icon} size={Math.round(size * 0.44)} color="#FFFFFF" />
    </View>
  );
}

export function PillRow({
  leading,
  title,
  subtitle,
  trailing,
  onPress,
  white,
  children,
  accessibilityLabel,
}: {
  leading?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  /** Meal rows: white like the background of the dish photos (light theme). */
  white?: boolean;
  children?: ReactNode;
  accessibilityLabel?: string;
}) {
  const theme = useTheme();
  // Meal photos are cut out now: every row sits on the same light grey.
  const bg = white ? theme.backgroundElement : theme.backgroundElement;
  const content = (
    <View style={[styles.pillRow, { backgroundColor: bg }]}>
      <View style={styles.pillRowMain}>
        {leading}
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          {typeof title === 'string' ? (
            <ThemedText style={styles.rowTitle} numberOfLines={1}>
              {title}
            </ThemedText>
          ) : (
            title
          )}
          {typeof subtitle === 'string' ? (
            <ThemedText style={styles.rowSub} themeColor="textSecondary" numberOfLines={1}>
              {subtitle}
            </ThemedText>
          ) : (
            subtitle
          )}
        </View>
        {trailing}
      </View>
      {children}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
      {content}
    </Pressable>
  );
}

export function DashedBar({ progress, color = '#FFFFFF', track = 'rgba(255,255,255,0.35)', segments = 14 }: { progress: number; color?: string; track?: string; segments?: number }) {
  const filled = Math.round(Math.max(0, Math.min(1, progress)) * segments);
  return (
    <View style={styles.dashRow}>
      {Array.from({ length: segments }, (_, i) => (
        <View key={i} style={[styles.dash, { backgroundColor: i < filled ? color : track }]} />
      ))}
    </View>
  );
}

export function ThinBar({ progress, color, track }: { progress: number; color?: string; track?: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.thinTrack, { backgroundColor: track ?? theme.backgroundSelected }]}>
      <View style={[styles.thinFill, { width: `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%`, backgroundColor: color ?? theme.text }]} />
    </View>
  );
}

export function ArrowCircle({ onPress, icon = 'chevronRight', label, light }: { onPress?: () => void; icon?: IconName; label: string; light?: boolean }) {
  const theme = useTheme();
  const color = light ? '#FFFFFF' : theme.text;
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={label} style={[styles.arrowCircle, { borderColor: light ? 'rgba(255,255,255,0.45)' : theme.textTertiary }]}>
      <Icon name={icon} size={14} color={color} />
    </Pressable>
  );
}

/** A grey panel (the orra box) with an optional header: title, grey line under it, and something on the right. */
export function OrraPanel({ title, subtitle, right, children, style, padded = true }: { title?: string; subtitle?: string; right?: ReactNode; children?: ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean }) {
  const theme = useTheme();
  return (
    <View style={[styles.panel, { backgroundColor: theme.backgroundElevated }, !padded && { padding: 0 }, style]}>
      {title ? (
        <View style={styles.panelHead}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <ThemedText style={styles.panelTitle} numberOfLines={1}>
              {title}
            </ThemedText>
            {subtitle ? (
              <ThemedText style={styles.rowSub} themeColor="textSecondary" numberOfLines={1}>
                {subtitle}
              </ThemedText>
            ) : null}
          </View>
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export { LinearGradient };

export const orraText = StyleSheet.create({
  /** The big figure on a gradient card ("1.840"). */
  cardFigure: { fontSize: 44, lineHeight: 46, fontWeight: '500', letterSpacing: -1.8, color: '#FFFFFF' },
  cardTitle: { fontSize: 14, lineHeight: 18, color: '#FFFFFF' },
  cardSub: { fontSize: 13, lineHeight: 17, color: 'rgba(255,255,255,0.9)' },
  cardFoot: { fontSize: 11, lineHeight: 14, color: '#FFFFFF' },
});

const styles = StyleSheet.create({
  gradientCard: { borderRadius: 26, padding: 16, overflow: 'hidden' },
  badge: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontFamily: MONO_FONT_FAMILY, fontSize: 9, letterSpacing: 1.1, color: '#FFFFFF' },
  mono: { fontFamily: MONO_FONT_FAMILY, fontSize: 10, letterSpacing: 1.2 },
  darkCapsule: { backgroundColor: Orra.panel, borderRadius: 24, padding: 6 },
  segRow: { flexDirection: 'row', borderRadius: 999, padding: 5 },
  segItem: { flex: 1, height: 38, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  segText: { fontSize: 13 },
  statPill: { flex: 1, height: 50, borderRadius: 999, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 6 },
  statIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  statValue: { fontSize: 17, lineHeight: 21, fontWeight: '500' },
  statUnit: { fontSize: 11, fontWeight: '400' },
  iconCircle: { backgroundColor: Orra.panel, alignItems: 'center', justifyContent: 'center' },
  pillRow: { borderRadius: 20, paddingVertical: 10, paddingHorizontal: 12 },
  pillRowMain: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowTitle: { fontSize: 15, lineHeight: 19, fontWeight: '600' },
  rowSub: { fontSize: 12, lineHeight: 16 },
  dashRow: { flexDirection: 'row', gap: 4, height: 4 },
  dash: { flex: 1, borderRadius: 2 },
  thinTrack: { height: 3, borderRadius: 2, overflow: 'hidden' },
  thinFill: { height: 3, borderRadius: 2 },
  arrowCircle: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  panel: { borderRadius: 24, padding: 12, gap: 8 },
  panelHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4, paddingTop: 2, paddingBottom: 4 },
  panelTitle: { fontSize: 16, lineHeight: 20, fontWeight: '500' },
});
