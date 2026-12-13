import type { StyleProp, TextStyle } from 'react-native';

import { useRevealShown } from '@/components/motion/reveal';
import { ThemedText } from '@/components/themed-text';
import { useOpenCountUp } from '@/hooks/use-open-count-up';

/** A figure that counts up from 0 each time its section comes into view (scrolled to, or the page opened with it on
 * screen), then glides to any new value. */
export function RevealCountText({ value, format, delay = 0, style }: { value: number; format: (n: number) => string; delay?: number; style?: StyleProp<TextStyle> }) {
  const { shown } = useRevealShown();
  const n = useOpenCountUp(value, shown, delay, 1200);
  return <ThemedText style={style}>{format(n)}</ThemedText>;
}
