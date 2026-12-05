import { useCallback } from 'react';

import type { Language } from '@/lib/i18n/language';
import { translateFor } from './auto';
import { useAppStore } from '@/store/app-store';

/**
 * App language. Italian is the source language of the app; English is being added screen by screen, so a string with
 * no English entry yet falls back to Italian rather than showing a key.
 *
 * Usage: `const t = useT(); t('welcome.createAccount')`, with `{name}` placeholders filled from the second argument.
 */
export { deviceLanguage, LANGUAGES, type Language } from '@/lib/i18n/language';

const it = {
  'language.title': 'Lingua',
  'welcome.createAccount': 'Crea un account',
  'welcome.haveAccount': 'Hai già un account?',
  'welcome.signIn': 'Accedi',
  'welcome.languageLabel': 'Lingua dell’app',
  'social.continueApple': 'Continua con Apple',
  'social.signInApple': 'Accedi con Apple',
  'social.continueGoogle': 'Continua con Google',
  'social.signInGoogle': 'Accedi con Google',
  'social.orEmail': 'oppure con email',
  'auth.back': 'Indietro',
  'auth.email': 'Email',
  'auth.password': 'Password',
  'auth.showPassword': 'Mostra password',
  'auth.hidePassword': 'Nascondi password',
  'register.title': 'Crea il tuo account',
  'register.subtitle': 'Poi qualche domanda per costruire il tuo piano su misura.',
  'register.passwordRule': 'Almeno 8 caratteri',
  'register.submit': 'Continua',
  'register.submitting': 'Creazione in corso…',
  'register.legalPrefix': 'Continuando accetti i ',
  'register.terms': 'Termini',
  'register.legalAnd': ' e l’',
  'register.privacy': 'Informativa privacy',
  'register.legalSuffix': '. Solo per maggiorenni.',
  'register.confirmTitle': 'Conferma la tua email',
  'register.confirmBody': 'Ti abbiamo mandato un link di conferma a {email}. Aprilo per attivare l’account, poi torna qui.',
  'register.backToLogin': 'Torna al login',
  'login.title': 'Bentornato',
  'login.subtitle': 'Accedi con email e password.',
  'login.forgot': 'Password dimenticata?',
  'login.submit': 'Accedi',
  'login.submitting': 'Accesso in corso…',
  'login.noAccount': 'Non hai un account?',
  'login.createOne': 'Creane uno',
  'consent.title': 'Prima di iniziare',
  'consent.subtitle': 'Tre conferme e sei dentro.',
  'consent.disclaimerTitle': 'Avvertenza sulla salute',
  'consent.disclaimerBody': 'Piani e calcoli di FitLab sono spunti automatici, non prescrizioni. Senti un medico prima di iniziare se hai patologie, prendi farmaci, hai infortuni recenti o più di 65 anni. In gravidanza, allattamento o con disturbi alimentari il piano alimentare va definito con un medico o un nutrizionista: non usare quello generato da FitLab.',
  'consent.readFull': 'Leggi l’avvertenza completa',
  'consent.age.title': 'Ho almeno 18 anni',
  'consent.terms.title': 'Termini e avvertenza',
  'consent.health.title': 'Dati sulla salute',
  'consent.age.body': 'Dichiaro di avere almeno 18 anni.',
  'consent.terms.body': 'Ho letto e accetto i Termini d’uso e l’Avvertenza sulla salute: i contenuti di FitLab sono spunti generali e non sostituiscono un medico o un professionista.',
  'consent.health.body': 'Acconsento al trattamento dei miei dati relativi alla salute (peso, alimentazione, allenamenti, condizioni indicate nel questionario) per ricevere piani e monitoraggio, come descritto nell’Informativa privacy.',
  'consent.terms': 'Termini d’uso',
  'consent.privacy': 'Informativa privacy',
  'consent.accept': 'Accetto e continuo',
  'consent.saving': 'Salvataggio…',
  'consent.decline': 'Non accetto ed esco',
} as const;

export type TranslationKey = keyof typeof it;

const en: Partial<Record<TranslationKey, string>> = {
  'language.title': 'Language',
  'welcome.createAccount': 'Sign up',
  'welcome.haveAccount': 'Already have an account?',
  'welcome.signIn': 'Sign in',
  'welcome.languageLabel': 'App language',
  'social.continueApple': 'Continue with Apple',
  'social.signInApple': 'Sign in with Apple',
  'social.continueGoogle': 'Continue with Google',
  'social.signInGoogle': 'Sign in with Google',
  'social.orEmail': 'or with email',
  'auth.back': 'Back',
  'auth.email': 'Email',
  'auth.password': 'Password',
  'auth.showPassword': 'Show password',
  'auth.hidePassword': 'Hide password',
  'register.title': 'Sign up',
  'register.subtitle': 'Then a few questions to build a plan made for you.',
  'register.passwordRule': 'At least 8 characters',
  'register.submit': 'Continue',
  'register.submitting': 'Creating your account…',
  'register.legalPrefix': 'By continuing you accept the ',
  'register.terms': 'Terms',
  'register.legalAnd': ' and the ',
  'register.privacy': 'Privacy policy',
  'register.legalSuffix': '. Adults only.',
  'register.confirmTitle': 'Confirm your email',
  'register.confirmBody': 'We sent a confirmation link to {email}. Open it to activate your account, then come back here.',
  'register.backToLogin': 'Back to sign in',
  'login.title': 'Sign in',
  'login.subtitle': 'Sign in with your email and password.',
  'login.forgot': 'Forgot password?',
  'login.submit': 'Sign in',
  'login.submitting': 'Signing in…',
  'login.noAccount': 'No account yet?',
  'login.createOne': 'Sign up',
  'consent.title': 'Before you start',
  'consent.subtitle': 'Three confirmations and you’re in.',
  'consent.disclaimerTitle': 'Health notice',
  'consent.disclaimerBody': 'FitLab’s plans and numbers are automatic suggestions, not prescriptions. See a doctor before you start if you have a medical condition, take medication, have a recent injury or are over 65. If you are pregnant, breastfeeding or have an eating disorder, your diet plan should come from a doctor or dietitian: do not use the one FitLab generates.',
  'consent.readFull': 'Read the full notice',
  'consent.age.title': 'I am 18 or older',
  'consent.terms.title': 'Terms and health notice',
  'consent.health.title': 'Health data',
  'consent.age.body': 'I confirm I am at least 18 years old.',
  'consent.terms.body': 'I have read and accept the Terms of use and the Health notice: FitLab’s content is general guidance and does not replace a doctor or a professional.',
  'consent.health.body': 'I consent to the processing of my health data (weight, diet, workouts, conditions entered in the questionnaire) to receive plans and tracking, as described in the Privacy policy.',
  'consent.terms': 'Terms of use',
  'consent.privacy': 'Privacy policy',
  'consent.accept': 'Accept and continue',
  'consent.saving': 'Saving…',
  'consent.decline': 'Decline and sign out',
};

const DICTIONARIES: Record<Language, Partial<Record<TranslationKey, string>>> = { it, en };

export function translate(language: Language, key: TranslationKey, vars?: Record<string, string | number>): string {
  let text = DICTIONARIES[language][key] ?? it[key];
  if (vars) for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, String(v));
  return text;
}

/** The translator for the current app language; re-renders the caller when the language changes. */
export function useT() {
  const language = useAppStore((s) => s.language);
  return useCallback((key: TranslationKey, vars?: Record<string, string | number>) => translate(language, key, vars), [language]);
}

/**
 * For interface text that does not go through AppText (placeholders of plain TextInputs, alerts, accessibility labels,
 * tab titles): the Italian text in the chosen language, from the same dictionary (lib/i18n/auto.ts).
 */
export function useTr() {
  const language = useAppStore((s) => s.language);
  return (text: string) => translateFor(language, text);
}

/** The same outside React (alerts fired from handlers): reads the current language. */
export function tr(text: string): string {
  return translateFor(useAppStore.getState().language, text);
}
