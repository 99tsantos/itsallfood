import { en } from "./en";
import { es } from "./es";
import { pt } from "./pt";

export const translations = {
  en,
  es,
  pt,
} as const;

export type LanguageCode = keyof typeof translations;
export type TranslationDictionary = (typeof translations)[LanguageCode];

export const getTranslations = (
  language: LanguageCode = "en",
): TranslationDictionary => translations[language];

// The dictionary for code that runs outside React (the global mutation error
// toast). The root layout keeps it in sync with the selected language.
let activeTranslations: TranslationDictionary = translations.en;

export const setActiveLanguage = (language: LanguageCode): void => {
  activeTranslations = translations[language];
};

export const getActiveTranslations = (): TranslationDictionary =>
  activeTranslations;
