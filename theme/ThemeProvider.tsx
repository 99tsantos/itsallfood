import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SystemUI from "expo-system-ui";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { StyleSheet, useColorScheme } from "react-native";

import { type ColorScheme, colors, type ThemeColors } from "./tokens";
import { applyWebTheme } from "./webFocus";

/** What `StyleSheet.create` accepts: a map of named view, text and image styles. */
type NamedStyles = Parameters<typeof StyleSheet.create>[0];

export type ThemePreference = "system" | ColorScheme;

const STORAGE_KEY = "itsallfood.themePreference";
const DEFAULT_PREFERENCE: ThemePreference = "system";

type ThemeContextValue = {
  /** The scheme in use after resolving "system". */
  scheme: ColorScheme;
  color: ThemeColors;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  scheme: "light",
  color: colors.light,
  preference: DEFAULT_PREFERENCE,
  setPreference: () => {},
});

function isPreference(value: string | null): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] =
    useState<ThemePreference>(DEFAULT_PREFERENCE);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (isPreference(stored)) {
          setPreferenceState(stored);
        }
      })
      .catch((error) => {
        console.error("Could not read the appearance setting", error);
      });
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    // The choice still applies for this session if saving fails.
    AsyncStorage.setItem(STORAGE_KEY, next).catch((error) => {
      console.error("Could not save the appearance setting", error);
    });
  }, []);

  const scheme: ColorScheme =
    preference === "system"
      ? systemScheme === "dark"
        ? "dark"
        : "light"
      : preference;

  useEffect(() => {
    applyWebTheme(colors[scheme]);
    // The root view behind every screen, seen during transitions and while
    // the keyboard opens.
    SystemUI.setBackgroundColorAsync(colors[scheme].ground).catch((error) => {
      console.error("Could not set the system background", error);
    });
  }, [scheme]);

  const value = useMemo(
    () => ({ scheme, color: colors[scheme], preference, setPreference }),
    [scheme, preference, setPreference],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

/** Current scheme and colours, for colours passed as props (icons, placeholders). */
export function useTheme() {
  return useContext(ThemeContext);
}

/**
 * Theme-aware `StyleSheet.create`. Call it at module scope in place of
 * `StyleSheet.create`, then call the returned hook inside the component:
 *
 *   const useStyles = makeStyles((c) => ({ title: { color: c.ink } }));
 *   function Title() { const styles = useStyles(); ... }
 *
 * Each scheme's sheet is built once and reused.
 */
export function makeStyles<T extends NamedStyles>(
  factory: (c: ThemeColors) => T,
) {
  const sheets: Partial<Record<ColorScheme, Readonly<T>>> = {};

  // biome-ignore lint/correctness/noComponentHookFactories: makeStyles is only called at module scope, so each hook keeps one identity.
  return function useStyles(): Readonly<T> {
    const { scheme } = useContext(ThemeContext);
    const existing = sheets[scheme];
    if (existing) {
      return existing;
    }
    const created = StyleSheet.create(factory(colors[scheme]));
    sheets[scheme] = created;
    return created;
  };
}
