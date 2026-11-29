import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, type SupportedStorage } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import { AppState, Platform } from "react-native";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? "";
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_KEY?.trim() ?? "";

if (!supabaseUrl || !supabaseKey) {
  // Authentication is required for every screen, so fail loudly at startup
  // instead of showing an opaque network error at sign-in.
  throw new Error(
    "EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_KEY must be set (see README)",
  );
}

// SecureStore rejects values larger than ~2048 bytes, and a Supabase session
// (token + user record) can exceed that, so split values into chunks.
const CHUNK_SIZE = 2000;

const chunkCountKey = (key: string) => `${key}.chunks`;
const chunkKey = (key: string, index: number) => `${key}.${index}`;

const secureStorage: SupportedStorage = {
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === "web") {
      return AsyncStorage.getItem(key);
    }
    const count = Number(await SecureStore.getItemAsync(chunkCountKey(key)));
    if (!Number.isInteger(count) || count <= 0) {
      return null;
    }
    const chunks: string[] = [];
    for (let index = 0; index < count; index++) {
      const chunk = await SecureStore.getItemAsync(chunkKey(key, index));
      if (chunk == null) {
        return null;
      }
      chunks.push(chunk);
    }
    return chunks.join("");
  },

  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === "web") {
      await AsyncStorage.setItem(key, value);
      return;
    }
    const previousCount = Number(
      await SecureStore.getItemAsync(chunkCountKey(key)),
    );
    const count = Math.ceil(value.length / CHUNK_SIZE);
    for (let index = count; index < previousCount; index++) {
      await SecureStore.deleteItemAsync(chunkKey(key, index));
    }
    for (let index = 0; index < count; index++) {
      await SecureStore.setItemAsync(
        chunkKey(key, index),
        value.slice(index * CHUNK_SIZE, (index + 1) * CHUNK_SIZE),
      );
    }
    await SecureStore.setItemAsync(chunkCountKey(key), String(count));
  },

  async removeItem(key: string): Promise<void> {
    if (Platform.OS === "web") {
      await AsyncStorage.removeItem(key);
      return;
    }
    const count = Number(await SecureStore.getItemAsync(chunkCountKey(key)));
    if (Number.isInteger(count) && count > 0) {
      for (let index = 0; index < count; index++) {
        await SecureStore.deleteItemAsync(chunkKey(key, index));
      }
      await SecureStore.deleteItemAsync(chunkCountKey(key));
    }
  },
};

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    storage: secureStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Supabase recommends stopping the refresh timer while the app is backgrounded.
// The single listener lives at module scope for as long as the Supabase client
// does; dev Fast Refresh may stack a stale listener, which is harmless.
AppState.addEventListener("change", (state) => {
  if (state === "active") {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});
