/** The app's languages. Kept free of imports so the app store can use it without an import cycle. */
export type Language = 'it' | 'en';

export const LANGUAGES: { value: Language; short: string; label: string }[] = [
  { value: 'it', short: 'IT', label: 'Italiano' },
  { value: 'en', short: 'EN', label: 'English' },
];

/** The device language, used once as the default before the user picks one: Italian on Italian devices, else English. */
export function deviceLanguage(): Language {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale ?? '';
    return locale.toLowerCase().startsWith('it') ? 'it' : 'en';
  } catch {
    return 'it';
  }
}
