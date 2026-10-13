import { Stack } from "expo-router";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  createContext,
  useContext,
  useMemo,
  useState,
} from "react";
import Toast from "react-native-toast-message";

import {
  getTranslations,
  type LanguageCode,
  type TranslationDictionary,
} from "../i18n";
import { queryClient } from "../lib/queryClient";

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
    <QueryClientProvider client={queryClient}>
      <AppLanguageContext.Provider
        value={{
          language,
          setLanguage,
          t,
        }}
      >
        <Stack screenOptions={{ headerShown: false }} />
        <Toast />
      </AppLanguageContext.Provider>
    </QueryClientProvider>
  );
}
