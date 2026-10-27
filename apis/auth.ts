import type { AuthChangeEvent, Session } from "@supabase/supabase-js";

import { supabase } from "../lib/supabase";

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    throw error;
  }
}

export async function signUpWithEmail(
  email: string,
  password: string,
): Promise<void> {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) {
    throw error;
  }
  // With email confirmation enabled Supabase returns a user but no session.
  // The app has no confirmation flow, so treat that as a failed sign-up.
  if (!data.session) {
    throw new Error("Sign up did not start a session");
  }
}

export async function getSession(): Promise<Session | null> {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    // Storage failures must not silently look like "signed out".
    console.error("Could not read the stored session", error);
  }
  return data.session;
}

export const MIN_PASSWORD_LENGTH = 6;

export type AuthErrorKind =
  | "invalid-credentials"
  | "email-not-confirmed"
  | "unknown";

// Maps Supabase auth error codes to stable kinds so screens stay
// presentation-only and map kinds to translated text themselves.
export function authErrorKind(error: unknown): AuthErrorKind {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? (error as { code?: unknown }).code
      : null;
  if (code === "invalid_credentials") {
    return "invalid-credentials";
  }
  if (code === "email_not_confirmed") {
    return "email-not-confirmed";
  }
  return "unknown";
}

// Returns a fresh access token, or null when the session cannot be refreshed
// (e.g. the refresh token was revoked) and the caller should sign out.
export async function refreshSession(): Promise<string | null> {
  const { data, error } = await supabase.auth.refreshSession();
  if (error) {
    return null;
  }
  return data.session?.access_token ?? null;
}

export function subscribeToAuth(
  listener: (event: AuthChangeEvent, session: Session | null) => void,
): () => void {
  const { data } = supabase.auth.onAuthStateChange(listener);
  return () => data.subscription.unsubscribe();
}

export async function signOut(
  scope: "global" | "local" = "local",
): Promise<void> {
  const { error } = await supabase.auth.signOut({ scope });
  // For the local scope the in-app session is already gone by the time any
  // network request fails, so a failure here (e.g. offline) must not be
  // reported as a failed sign-out - the user did get signed out.
  if (error && scope !== "local") {
    throw error;
  }
}
