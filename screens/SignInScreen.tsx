import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import {
  authErrorKind,
  MIN_PASSWORD_LENGTH,
  signInWithEmail,
  signUpWithEmail,
} from "../apis/auth";
import FormInput from "../components/FormInput";
import type { TranslationDictionary } from "../i18n";
import { colors } from "../theme/colors";

type AuthMode = "sign-in" | "sign-up";

type SignInScreenProps = {
  t: TranslationDictionary;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignInScreen({ t }: SignInScreenProps) {
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isSignUp = mode === "sign-up";

  const handleSubmit = async () => {
    if (submitting) {
      return;
    }

    const trimmedEmail = email.trim();

    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError(t.auth.invalidEmail);
      return;
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(t.auth.shortPassword);
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      if (isSignUp) {
        await signUpWithEmail(trimmedEmail, password);
      } else {
        await signInWithEmail(trimmedEmail, password);
      }
    } catch (authError) {
      // Map the known Supabase cases to translated text, sign-up failures to
      // their own message, and fall back to the generic sign-in error.
      const kind = authErrorKind(authError);
      if (kind === "invalid-credentials") {
        setError(t.auth.invalidCredentials);
      } else if (kind === "email-not-confirmed") {
        setError(t.auth.emailNotConfirmed);
      } else {
        setError(isSignUp ? t.auth.signUpError : t.auth.error);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const toggleMode = () => {
    setMode(isSignUp ? "sign-in" : "sign-up");
    setPassword("");
    setError(null);
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>
          {isSignUp ? t.auth.signUpTitle : t.auth.signInTitle}
        </Text>
        <Text style={styles.subtitle}>
          {isSignUp ? t.auth.signUpSubtitle : t.auth.signInSubtitle}
        </Text>

        <View style={styles.card}>
          <FormInput
            label={t.auth.email}
            value={email}
            onChangeText={setEmail}
            placeholder={t.auth.emailPlaceholder}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
          />

          <View style={styles.fieldSpacing}>
            <FormInput
              label={t.auth.password}
              value={password}
              onChangeText={setPassword}
              placeholder={t.auth.passwordPlaceholder}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete={isSignUp ? "new-password" : "current-password"}
              textContentType={isSignUp ? "newPassword" : "password"}
              secureTextEntry
            />
          </View>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <Pressable
            style={[styles.submitButton, submitting && styles.submitDisabled]}
            onPress={handleSubmit}
            disabled={submitting}
            accessibilityRole="button"
          >
            <Text style={styles.submitLabel}>
              {submitting
                ? isSignUp
                  ? t.auth.signingUp
                  : t.auth.signingIn
                : isSignUp
                  ? t.auth.signUp
                  : t.auth.signIn}
            </Text>
          </Pressable>

          <Pressable
            style={styles.switchButton}
            onPress={toggleMode}
            accessibilityRole="button"
          >
            <Text style={styles.switchLabel}>
              {isSignUp ? t.auth.haveAccount : t.auth.noAccount}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.offWhite,
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: colors.darkNavy,
  },
  subtitle: {
    fontSize: 15,
    color: colors.mutedGray,
    marginTop: 8,
    marginBottom: 24,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    padding: 20,
  },
  fieldSpacing: {
    marginTop: 16,
  },
  errorText: {
    color: colors.errorRed,
    fontSize: 13,
    marginTop: 14,
  },
  submitButton: {
    backgroundColor: colors.vividOrange,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 18,
  },
  submitDisabled: {
    opacity: 0.6,
  },
  submitLabel: {
    color: colors.white,
    fontSize: 16,
    fontWeight: "700",
  },
  switchButton: {
    alignSelf: "center",
    marginTop: 16,
    paddingVertical: 4,
  },
  switchLabel: {
    color: colors.vividOrange,
    fontSize: 14,
    fontWeight: "600",
  },
});
