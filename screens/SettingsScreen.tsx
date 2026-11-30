import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import ConfirmDialog from "../components/ConfirmDialog";
import ESFlagIcon from "../components/icons/ESFlagIcon";
import PTFlagIcon from "../components/icons/PTFlagIcon";
import UKFlagIcon from "../components/icons/UKFlagIcon";
import type { LanguageCode, TranslationDictionary } from "../i18n";
import type { CurrencyCode } from "../lib/money";
import { showApiError } from "../lib/toast";
import { colors } from "../theme/colors";

type SettingsScreenProps = {
  language: LanguageCode;
  onLanguageChange: (language: LanguageCode) => void;
  /** Null while the persisted currency is still loading. */
  currency: CurrencyCode | null;
  onCurrencyChange: (currency: CurrencyCode) => void;
  onManageCategories?: () => void;
  onManageSupermarkets?: () => void;
  onSignOut?: () => void | Promise<void>;
  t: TranslationDictionary;
};

export default function SettingsScreen({
  language,
  onLanguageChange,
  currency,
  onCurrencyChange,
  onManageCategories,
  onManageSupermarkets,
  onSignOut,
  t,
}: SettingsScreenProps) {
  const [signingOut, setSigningOut] = useState(false);
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);

  const handleSignOut = () => {
    if (!onSignOut || signingOut) {
      return;
    }
    setConfirmingSignOut(true);
  };

  const handleConfirmedSignOut = async () => {
    if (!onSignOut || signingOut) {
      return;
    }

    setConfirmingSignOut(false);
    setSigningOut(true);
    try {
      await onSignOut();
    } catch (error) {
      showApiError(error, t.auth.signOutError);
    } finally {
      setSigningOut(false);
    }
  };

  const options: Array<{ value: LanguageCode; label: string }> = [
    { value: "pt", label: t.settings.pt },
    { value: "en", label: t.settings.en },
    { value: "es", label: t.settings.es },
  ];

  const currencyOptions: CurrencyCode[] = ["EUR", "USD"];

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t.settings.title}</Text>

      <View style={styles.card}>
        <Text style={styles.label}>{t.settings.languageLabel}</Text>

        {options.map((option) => {
          const isSelected = language === option.value;
          let FlagIcon = UKFlagIcon;
          switch (option.value) {
            case "pt":
              FlagIcon = PTFlagIcon;
              break;
            case "es":
              FlagIcon = ESFlagIcon;
              break;
            default:
              FlagIcon = UKFlagIcon;
          }

          return (
            <Pressable
              key={option.value}
              style={styles.optionRow}
              onPress={() => onLanguageChange(option.value)}
            >
              <View style={[styles.radio, isSelected && styles.radioSelected]}>
                {isSelected ? <View style={styles.radioInner} /> : null}
              </View>

              <View style={styles.flagWrap}>
                <FlagIcon style={styles.flagImage} />
              </View>

              <Text style={styles.optionText}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>{t.settings.currencyLabel}</Text>

        {currencyOptions.map((option) => {
          const isSelected = currency === option;

          return (
            <Pressable
              key={option}
              style={styles.optionRow}
              onPress={() => onCurrencyChange(option)}
            >
              <View style={[styles.radio, isSelected && styles.radioSelected]}>
                {isSelected ? <View style={styles.radioInner} /> : null}
              </View>

              <Text style={styles.optionText}>{option}</Text>
            </Pressable>
          );
        })}

        {/* Always shown: existing prices keep the currency they were
            captured in, whether or not any exist yet. */}
        <Text style={styles.currencyNote}>
          {t.settings.currencyAppliesToNewPricesOnly}
        </Text>
      </View>

      {onManageCategories ? (
        <Pressable style={styles.linkCard} onPress={onManageCategories}>
          <Text style={styles.linkLabel}>{t.settings.manageCategories}</Text>
        </Pressable>
      ) : null}

      {onManageSupermarkets ? (
        <Pressable style={styles.linkCard} onPress={onManageSupermarkets}>
          <Text style={styles.linkLabel}>{t.settings.manageSupermarkets}</Text>
        </Pressable>
      ) : null}

      {onSignOut ? (
        <Pressable
          style={styles.linkCard}
          onPress={handleSignOut}
          disabled={signingOut}
          accessibilityRole="button"
        >
          <Text style={styles.signOutLabel}>
            {signingOut ? t.auth.signingOut : t.auth.signOut}
          </Text>
          <Text style={styles.signOutDescription}>
            {t.auth.signOutDescription}
          </Text>
        </Pressable>
      ) : null}

      <ConfirmDialog
        visible={confirmingSignOut}
        message={t.auth.signOutDescription}
        cancelLabel={t.common.cancel}
        confirmLabel={t.auth.signOut}
        onCancel={() => setConfirmingSignOut(false)}
        onConfirm={handleConfirmedSignOut}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.offWhite,
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: colors.darkNavy,
    marginBottom: 18,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    padding: 18,
  },
  linkCard: {
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    padding: 18,
    marginTop: 12,
  },
  label: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.darkNavy,
    marginBottom: 12,
  },
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
  },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: colors.mutedGray,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  radioSelected: {
    borderColor: colors.vividOrange,
  },
  radioInner: {
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: colors.vividOrange,
  },
  flagWrap: {
    marginRight: 10,
    width: 20,
    height: 20,
    borderRadius: 4,
    overflow: "hidden",
  },
  flagImage: {
    borderRadius: 4,
  },
  optionText: {
    fontSize: 16,
    color: colors.darkNavy,
    fontWeight: "600",
  },
  linkLabel: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.darkNavy,
  },
  signOutLabel: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.errorRed,
  },
  signOutDescription: {
    fontSize: 13,
    color: colors.mutedGray,
    marginTop: 4,
  },
  currencyNote: {
    fontSize: 13,
    color: colors.mutedGray,
    marginTop: 8,
  },
});
