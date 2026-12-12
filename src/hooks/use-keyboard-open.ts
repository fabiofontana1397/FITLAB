import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/**
 * Whether the on-screen keyboard is up. Native reads the keyboard's own events (the "will" ones on iOS, so a footer
 * can follow the keys as they move); the web compares the visible area with the window (Safari doesn't resize it).
 * Footers use it to drop the home-indicator gap while they sit right on top of the keys.
 */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') {
      const vv = typeof window !== 'undefined' ? window.visualViewport : null;
      if (!vv) return;
      const sync = () => setOpen(window.innerHeight - vv.height > 120);
      vv.addEventListener('resize', sync);
      sync();
      return () => vv.removeEventListener('resize', sync);
    }
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}
