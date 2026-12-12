import { useColorScheme } from '@/hooks/use-color-scheme';

/**
 * design-new: the colour of the dark orra panels (tab bar, day strips, selectors, the plan box). On the light page
 * they are near-black; on the black page they are lifted to a dark grey so they still read as boxes.
 */
export const PANEL_LIGHT = '#1C1C1E';
export const PANEL_DARK = '#2C2C2E';

export function usePanelColor(): string {
  return useColorScheme() === 'dark' ? PANEL_DARK : PANEL_LIGHT;
}
