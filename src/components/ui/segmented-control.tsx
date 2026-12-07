import { useEffect, useRef, useState } from 'react';
import { LayoutChangeEvent, Pressable, ScrollView, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { TimingQuick } from '@/constants/motion';
import { HorizontalScrollDefaults } from '@/constants/scroll';
import { GlassLens, LiquidGlass, NATIVE_GLASS, liquidLensStyle } from '@/components/glass/liquid-glass';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { hapticSelection } from '@/lib/haptics';

export type SegmentOption<T extends string> = { value: T; label: string };

export type SegmentedControlProps<T extends string> = {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  scrollable?: boolean;
};

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  scrollable,
}: SegmentedControlProps<T>) {
  const theme = useTheme();
  const isDark = useColorScheme() === 'dark';
  const [widths, setWidths] = useState<Record<string, number>>({});
  const [positions, setPositions] = useState<Record<string, number>>({});
  const indicatorX = useSharedValue(0);
  const indicatorWidth = useSharedValue(0);
  const placed = useRef(false);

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

  const content = (
    <LiquidGlass radius={Radius.pill} style={styles.track}>
      {activeWidth != null && (
        NATIVE_GLASS ? (
          // The thumb is a piece of the system glass sliding along the track, as in iOS 26's own segmented control.
          <Animated.View style={[styles.indicator, indicatorStyle]}>
            <GlassLens active radius={Radius.pill} />
          </Animated.View>
        ) : (
          <Animated.View style={[styles.indicator, liquidLensStyle(isDark), indicatorStyle]} />
        )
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
            style={styles.item}
            hitSlop={4}>
            <ThemedText
              type="smallBold"
              style={{ color: active ? theme.text : theme.textSecondary }}>
              {option.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </LiquidGlass>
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

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: Spacing.half,
    position: 'relative',
  },
  item: {
    flex: 1,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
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
