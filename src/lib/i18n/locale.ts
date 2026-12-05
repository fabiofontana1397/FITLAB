import { useAppStore } from '@/store/app-store';

/** The locale for dates and numbers: Italian, or British English (day before month, like Italy). */
export function appLocale(): 'it-IT' | 'en-GB' {
  return useAppStore.getState().language === 'en' ? 'en-GB' : 'it-IT';
}

/** One letter per weekday, Monday first. */
export function weekdayLetters(): string[] {
  return useAppStore.getState().language === 'en' ? ['M', 'T', 'W', 'T', 'F', 'S', 'S'] : ['L', 'M', 'M', 'G', 'V', 'S', 'D'];
}
