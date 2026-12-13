import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);

/**
 * A number that counts up from 0 every time the page is opened (a real tab switch, not a sheet over it), with a
 * slow, soft landing; later changes (a meal added, another day) glide from the value shown. Off with Reduce Motion.
 */
export function useOpenCountUp(target: number, open: boolean, delayMs: number, durationMs = 1100) {
  const reduceMotion = useReducedMotion();
  const [value, setValue] = useState(reduceMotion ? target : 0);
  const current = useRef(value);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (!open) {
      wasOpen.current = false;
      return;
    }
    const opening = !wasOpen.current;
    wasOpen.current = true;
    const set = (v: number) => {
      current.current = v;
      setValue(v);
    };
    if (reduceMotion) {
      set(target);
      return;
    }
    const from = opening ? 0 : current.current;
    if (!opening && from === target) return;
    set(from);
    let frame = 0;
    let start = 0;
    const duration = opening ? durationMs : 520;
    const tick = (now: number) => {
      if (!start) start = now;
      const t = Math.min((now - start) / duration, 1);
      set(from + (target - from) * easeOutQuart(t));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    const timer = setTimeout(() => {
      frame = requestAnimationFrame(tick);
    }, opening ? delayMs : 0);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [target, open, reduceMotion, delayMs, durationMs]);

  return value;
}
