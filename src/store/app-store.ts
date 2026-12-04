import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { deviceLanguage, type Language } from '@/lib/i18n/language';
import { appJsonStorage } from '@/store/storage';

export type AppearanceMode = 'system' | 'light' | 'dark';

type AppState = {
  hasOnboarded: boolean;
  /** True while the user deliberately redoes the questionnaire from Profile. The profile
   * on the server still has a calorie target, so without this flag the sync would read
   * it as "onboarding done" and bounce them straight back out. */
  redoingQuestionnaire: boolean;
  appearance: AppearanceMode;
  /** App language; defaults to the device's (Italian or English) until the user picks one on Welcome or in Settings. */
  language: Language;
  /** The "Calorie di oggi" widget (iPhone Home Screen / Lock Screen): off by default, switched on in Impostazioni. */
  widgetEnabled: boolean;
  startQuestionnaireRedo: () => void;
  completeOnboarding: () => void;
  setHasOnboarded: (value: boolean) => void;
  setAppearance: (mode: AppearanceMode) => void;
  setLanguage: (language: Language) => void;
  setWidgetEnabled: (value: boolean) => void;
};

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      hasOnboarded: false,
      redoingQuestionnaire: false,
      appearance: 'system',
      language: deviceLanguage(),
      widgetEnabled: false,
      startQuestionnaireRedo: () => set({ hasOnboarded: false, redoingQuestionnaire: true }),
      completeOnboarding: () => set({ hasOnboarded: true, redoingQuestionnaire: false }),
      setHasOnboarded: (value) => set({ hasOnboarded: value }),
      setAppearance: (mode) => set({ appearance: mode }),
      setLanguage: (language) => set({ language }),
      setWidgetEnabled: (value) => set({ widgetEnabled: value }),
    }),
    { name: 'fitlab/app', storage: appJsonStorage }
  )
);
