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
