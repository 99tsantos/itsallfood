import AsyncStorage from "@react-native-async-storage/async-storage";
import { getLocales } from "expo-localization";

import type { CurrencyCode } from "./money";
import { CURRENCY_LIST } from "./money";

const CURRENCY_STORAGE_KEY = "preferredCurrency";

// Preferred currency: persisted in AsyncStorage, defaulting to the device
// locale (EUR/USD understood, otherwise EUR). Snapshotted per *observation* at
// capture time, so changing this setting only affects new prices.
const isSupportedCurrency = (value: unknown): value is CurrencyCode =>
  (CURRENCY_LIST as readonly string[]).includes(value as string);

const currencyFromLocale = (): CurrencyCode => {
  try {
    const locale = getLocales()[0]?.currencyCode;
    return isSupportedCurrency(locale) ? locale : "EUR";
  } catch {
    return "EUR";
  }
};

export const getPreferredCurrency = async (): Promise<CurrencyCode> => {
  const stored = await AsyncStorage.getItem(CURRENCY_STORAGE_KEY);
  return isSupportedCurrency(stored) ? stored : currencyFromLocale();
};

export const setPreferredCurrency = async (currency: CurrencyCode) => {
  await AsyncStorage.setItem(CURRENCY_STORAGE_KEY, currency);
};
