import {
  SchibstedGrotesk_400Regular,
  SchibstedGrotesk_500Medium,
  SchibstedGrotesk_600SemiBold,
  SchibstedGrotesk_700Bold,
  SchibstedGrotesk_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/schibsted-grotesk";
import type { Session } from "@supabase/supabase-js";
import { QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Toast, { BaseToast, type ToastConfig } from "react-native-toast-message";

import {
  getSession,
  refreshSession,
  signOut,
  subscribeToAuth,
} from "../apis/auth";
import {
  setAccessTokenGetter,
  setOnUnauthorized,
  setSessionRefresher,
} from "../apis/client";
import {
  getTranslations,
  type LanguageCode,
  setActiveLanguage,
  type TranslationDictionary,
} from "../i18n";
import { queryClient } from "../lib/queryClient";
import { makeStyles, ThemeProvider, useTheme } from "../theme/ThemeProvider";
import { size, space, text } from "../theme/tokens";
import { installWebFocusStyle } from "../theme/webFocus";

installWebFocusStyle();

type AppLanguageContextValue = {
  language: LanguageCode;
  setLanguage: (language: LanguageCode) => void;
  t: TranslationDictionary;
  /** Email of the signed-in user, for the Settings account card. */
  userEmail: string | null;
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
  return (
    <ThemeProvider>
      <RootContent />
    </ThemeProvider>
  );
}

function RootContent() {
  const styles = useStyles();
  const { color } = useTheme();
  const [language, setLanguage] = useState<LanguageCode>("en");
  const [session, setSession] = useState<Session | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const t = useMemo(() => getTranslations(language), [language]);
  // On a font load error the app falls back to the system font.
  const [fontsLoaded, fontError] = useFonts({
    SchibstedGrotesk_400Regular,
    SchibstedGrotesk_500Medium,
    SchibstedGrotesk_600SemiBold,
    SchibstedGrotesk_700Bold,
    SchibstedGrotesk_800ExtraBold,
  });

  useEffect(() => {
    setActiveLanguage(language);
  }, [language]);

  useEffect(() => {
    let active = true;

    const loadSession = async () => {
      try {
        const nextSession = await getSession();
        if (active) {
          setSession(nextSession);
        }
      } catch (error) {
        console.error("Could not restore the session", error);
      } finally {
        if (active) {
          setSessionReady(true);
        }
      }
    };

    void loadSession();

    // Whose data the query cache holds; undefined until the first event.
    let cachedUserId: string | null | undefined;
    const unsubscribe = subscribeToAuth((_event, nextSession) => {
      if (!active) {
        return;
      }

      setSession(nextSession);
      setSessionReady(true);

      // Clear cached data only when the user actually changes. Supabase
      // re-fires SIGNED_IN whenever a web tab becomes visible again, and a
      // clear there would blank every screen and refetch everything.
      const nextUserId = nextSession?.user.id ?? null;
      if (nextUserId !== cachedUserId) {
        queryClient.clear();
      }
      cachedUserId = nextUserId;
    });

    setAccessTokenGetter(
      async () => (await getSession())?.access_token ?? null,
    );
    setSessionRefresher(refreshSession);
    setOnUnauthorized(() => {
      // Local scope always drops the dead client session, even when the
      // refresh-token revoke request fails (e.g. offline).
      void signOut("local").catch((error) => {
        console.error("Could not sign out after 401", error);
      });
    });

    return () => {
      active = false;
      unsubscribe();
      setAccessTokenGetter(null);
      setSessionRefresher(null);
      setOnUnauthorized(null);
    };
  }, []);

  // Toasts follow the theme: a raised card with a herb (success) or beet
  // (error) edge.
  const toastConfig = useMemo<ToastConfig>(() => {
    const toast =
      (edge: object) =>
      (params: { text1?: string; text2?: string; onPress: () => void }) => (
        <BaseToast
          text1={params.text1}
          text2={params.text2}
          onPress={params.onPress}
          style={[styles.toast, edge]}
          contentContainerStyle={styles.toastContent}
          text1Style={styles.toastTitle}
          text2Style={styles.toastBody}
          text1NumberOfLines={2}
          text2NumberOfLines={3}
        />
      );
    return {
      success: toast(styles.toastSuccess),
      error: toast(styles.toastError),
      info: toast(styles.toastSuccess),
    };
  }, [styles]);

  if (!sessionReady || (!fontsLoaded && !fontError)) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator
          color={color.ink}
          accessibilityLabel={t.common.loading}
        />
      </View>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <AppLanguageContext.Provider
        value={{
          language,
          setLanguage,
          t,
          userEmail: session?.user.email ?? null,
        }}
      >
        {/* Light status-bar icons, because the strip behind them is herb. */}
        <StatusBar style="light" />
        {/* Keeps every screen clear of the status bar and the system
            navigation bar (Android draws edge-to-edge). The top inset is
            herb so it reads as part of the header band; the bottom inset
            stays on the screen ground. */}
        <SafeAreaView style={styles.topInset} edges={["top"]}>
          <SafeAreaView style={styles.safeArea} edges={["bottom"]}>
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Protected guard={!!session}>
                <Stack.Screen name="index" />
                <Stack.Screen name="(tabs)" />
              </Stack.Protected>
              <Stack.Protected guard={!session}>
                <Stack.Screen name="sign-in" />
              </Stack.Protected>
            </Stack>
          </SafeAreaView>
        </SafeAreaView>
        <Toast config={toastConfig} />
      </AppLanguageContext.Provider>
    </QueryClientProvider>
  );
}

const useStyles = makeStyles((color) => ({
  topInset: {
    flex: 1,
    backgroundColor: color.band,
  },
  safeArea: {
    flex: 1,
    backgroundColor: color.ground,
  },
  toast: {
    backgroundColor: color.raised,
    borderLeftWidth: space.xs,
    borderWidth: size.hairline,
    borderColor: color.line,
    height: undefined,
    minHeight: 60,
  },
  toastSuccess: {
    borderLeftColor: color.ink,
  },
  toastError: {
    borderLeftColor: color.danger,
  },
  toastContent: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  toastTitle: {
    ...text.label,
    color: color.ink,
  },
  toastBody: {
    ...text.caption,
    color: color.inkMuted,
  },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.ground,
  },
}));
