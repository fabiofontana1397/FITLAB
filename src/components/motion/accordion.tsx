import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

/** iOS-like: quick start, long soft landing. */
const EASE = Easing.bezier(0.32, 0.72, 0, 1);
const DURATION = 420;

/**
 * Content that opens and closes in place: the height glides from 0 to the content's own (measured) height and back,
 * while the content fades and settles from a few points above. Everything under it moves with it, smoothly. The
 * content mounts on first open and stays mounted, so reopening is instant and measured already.
 */
export function Accordion({ open, children, style }: { open: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduceMotion = useReducedMotion();
  const [mounted, setMounted] = useState(open);
  const [measured, setMeasured] = useState(0);
  const height = useSharedValue(0);
  const progress = useSharedValue(open ? 1 : 0);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mount the content the first time it opens
    if (open) setMounted(true);
  }, [open]);

  useEffect(() => {
    const t = reduceMotion ? { duration: 0 } : { duration: DURATION, easing: EASE };
    progress.set(withTiming(open ? 1 : 0, t));
    height.set(withTiming(open ? measured : 0, t));
  }, [open, measured, reduceMotion, height, progress]);

  const onLayout = (e: LayoutChangeEvent) => {
    const h = Math.ceil(e.nativeEvent.layout.height);
    if (h > 0 && h !== measured) setMeasured(h);
  };

  const boxStyle = useAnimatedStyle(() => ({ height: height.get() }));
  const contentStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: (1 - progress.get()) * -8 }],
  }));

  if (!mounted) return null;
  return (
    <Animated.View style={[styles.box, boxStyle]} pointerEvents={open ? 'auto' : 'none'}>
      {/* Measured at its natural height, whatever the box's current one. */}
      <Animated.View style={[styles.content, contentStyle]} onLayout={onLayout}>
        <View style={style}>{children}</View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: 'hidden' },
  content: { position: 'absolute', top: 0, left: 0, right: 0 },
});
