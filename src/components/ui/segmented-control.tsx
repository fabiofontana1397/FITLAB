import { useEffect, useRef, useState } from 'react';
import { LayoutChangeEvent, Pressable, ScrollView, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { TimingQuick } from '@/constants/motion';
import { HorizontalScrollDefaults } from '@/constants/scroll';
import { LiquidGlass, liquidLensStyle } from '@/components/glass/liquid-glass';
import { ThemedText } from '@/components/themed-text';
import { Orra, Radius, Spacing } from '@/constants/theme';
import { usePanelColor } from '@/hooks/use-panel-color';
import { View, type StyleProp, type ViewStyle } from 'react-native';

/** The dark capsule behind the orra selector (same content box as the glass track). */
function DarkTrack({ style, children }: { radius?: number; style?: StyleProp<ViewStyle>; children?: React.ReactNode }) {
  const panel = usePanelColor();
  return <View style={[{ backgroundColor: panel, borderRadius: 999, padding: 5 }, style]}><View style={{ flexDirection: 'row', flexGrow: 1 }}>{children}</View></View>;
}
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { hapticSelection } from '@/lib/haptics';

export type SegmentOption<T extends string> = { value: T; label: string };

export type SegmentedControlProps<T extends string> = {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  scrollable?: boolean;
  /** design-new (orra): the page's top selector — a dark capsule with the choice as a white pill. */
  variant?: 'dark';
};

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  scrollable,
  variant,
}: SegmentedControlProps<T>) {
  // design-new: every selector is the orra dark capsule unless a caller asks otherwise.
  const dark = variant !== ('glass' as string);
  const theme = useTheme();
  const isDark = useColorScheme() === 'dark';
  const [widths, setWidths] = useState<Record<string, number>>({});
  const [positions, setPositions] = useState<Record<string, number>>({});
  const indicatorX = useSharedValue(0);
  const indicatorWidth = useSharedValue(0);
  const placed = useRef(false);
  // Fitting the labels: each label's natural width at the base size, and the room one segment gives. Every label
  // then shares one size, the largest at which the longest still fits whole (no "Trasparen…"), on web too, where
  // adjustsFontSizeToFit does nothing.
  const [labelWidths, setLabelWidths] = useState<Record<string, number>>({});
  const [trackWidth, setTrackWidth] = useState(0);
  const longest = Math.max(0, ...options.map((o) => labelWidths[o.label] ?? 0));
  const room = trackWidth > 0 ? trackWidth / options.length - ITEM_PAD_X * 2 - 2 : 0;
  const fontSize = longest > 0 && room > 0 ? Math.max(MIN_FONT, Math.min(BASE_FONT, Math.floor((BASE_FONT * room) / longest * 2) / 2)) : BASE_FONT;
  const lineHeight = Math.round(fontSize * 1.34);

  const activeWidth = widths[value];
  const activeX = positions[value];

  useEffect(() => {
    if (activeWidth != null && activeX != null) {
      // The first time the thumb just sits on the current choice: sliding in from the left on mount reads as a glitch.
      if (!placed.current) {
        indicatorX.value = activeX;
        indicatorWidth.value = activeWidth;
        placed.current = true;
        return;
      }
      indicatorX.value = withTiming(activeX, TimingQuick);
      indicatorWidth.value = withTiming(activeWidth, TimingQuick);
    }
  }, [activeWidth, activeX, indicatorX, indicatorWidth]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: indicatorX.value }],
    width: indicatorWidth.value,
  }));

  const onItemLayout = (key: string) => (event: LayoutChangeEvent) => {
    const { x, width } = event.nativeEvent.layout;
    // A control on a page kept mounted but hidden measures 0: keep the last real place.
    if (width <= 0) return;
    setWidths((prev) => ({ ...prev, [key]: width }));
    setPositions((prev) => ({ ...prev, [key]: x }));
  };

  const Track = dark ? DarkTrack : LiquidGlass;
  const content = (
    <Track radius={Radius.pill} style={styles.track}>
      <View pointerEvents="none" style={styles.measure} aria-hidden>
        {options.map((option) => (
          <ThemedText
            key={option.value}
            numberOfLines={1}
            style={[styles.measureText, { fontSize: BASE_FONT, lineHeight: 20, fontWeight: '600' }]}
            onLayout={(e) => {
              const w = Math.ceil(e.nativeEvent.layout.width);
              if (w > 0) setLabelWidths((prev) => (prev[option.label] === w ? prev : { ...prev, [option.label]: w }));
            }}>
            {option.label}
          </ThemedText>
        ))}
      </View>
      <View
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0) setTrackWidth(w);
        }}
      />
      {activeWidth != null && (
        <Animated.View style={[styles.indicator, dark ? { backgroundColor: Orra.pill } : liquidLensStyle(isDark), indicatorStyle]} />
      )}
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onLayout={onItemLayout(option.value)}
            onPress={() => {
              if (option.value !== value) hapticSelection();
              onChange(option.value);
            }}
            style={[styles.item, dark && styles.itemDark]}
            hitSlop={4}>
            <ThemedText
              type="smallBold"
              numberOfLines={1}
              style={[
                { fontSize, lineHeight },
                dark ? { color: active ? Orra.inkOnPill : Orra.inactiveOnDark, fontWeight: active ? '600' : '400' } : { color: active ? theme.text : theme.textSecondary },
              ]}>
              {option.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </Track>
  );

  if (scrollable) {
    return (
      <ScrollView {...HorizontalScrollDefaults} contentContainerStyle={{ flexGrow: 1 }}>
        {content}
      </ScrollView>
    );
  }

  return content;
}

const BASE_FONT = 15;
const MIN_FONT = 11;
const ITEM_PAD_X = 8;

const styles = StyleSheet.create({
  // Off-screen: the labels laid out at their natural width, only to be measured.
  measure: {
    position: 'absolute',
    top: 0,
    left: -10000,
    width: 2000,
    opacity: 0,
    alignItems: 'flex-start',
  },
  measureText: { alignSelf: 'flex-start' },
  track: {
    flexDirection: 'row',
    padding: Spacing.half,
    position: 'relative',
  },
  itemDark: { paddingVertical: 10 },
  item: {
    flex: 1,
    paddingVertical: Spacing.two,
    paddingHorizontal: ITEM_PAD_X,
    zIndex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Positioned inside the glass's content box, which already sits inside
  // the track's padding — the same box the items measure themselves in.
  indicator: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: Radius.pill,
  },
});
