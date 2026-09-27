import { Stack } from "expo-router";
import {
  createContext,
  type ReactNode,
  useContext,
  useMemo,
  useState,
} from "react";

import {
  getTranslations,
  type LanguageCode,
  type TranslationDictionary,
} from "../i18n";

type AppLanguageContextValue = {
  language: LanguageCode;
  setLanguage: (language: LanguageCode) => void;
  t: TranslationDictionary;
};

const AppLanguageContext = createContext<AppLanguageContextValue | undefined>(
  undefined,
);

export function useAppLanguage() {
  const context = useContext(AppLanguageContext);

  if (!context) {
    throw new Error("useAppLanguage must be used within AppLanguageProvider");
  }

  return context;
}

export default function RootLayout() {
  const [language, setLanguage] = useState<LanguageCode>("en");
  const t = useMemo(() => getTranslations(language), [language]);

  return (
    <AppLanguageContext.Provider
      value={{
        language,
        setLanguage,
        t,
      }}
    >
      <Stack screenOptions={{ headerShown: false }} />
    </AppLanguageContext.Provider>
  );
}
