import { MaterialCommunityIcons } from "@expo/vector-icons";
import { type ComponentProps, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import ConfirmDialog from "../components/ConfirmDialog";
import ESFlagIcon from "../components/icons/ESFlagIcon";
import PTFlagIcon from "../components/icons/PTFlagIcon";
import UKFlagIcon from "../components/icons/UKFlagIcon";
import ScreenHeader from "../components/ScreenHeader";
import type { LanguageCode, TranslationDictionary } from "../i18n";
import type { CurrencyCode } from "../lib/money";
import { showApiError } from "../lib/toast";
import {
  appearanceSettingVisible,
  makeStyles,
  type ThemePreference,
  useTheme,
} from "../theme/ThemeProvider";
import { fontFamily, radius, size, space, text } from "../theme/tokens";

type SettingsScreenProps = {
  language: LanguageCode;
  onLanguageChange: (language: LanguageCode) => void;
  /** Null while the persisted currency is still loading. */
  currency: CurrencyCode | null;
  onCurrencyChange: (currency: CurrencyCode) => void;
  /** Null while loading or when the list could not be fetched. */
  categoryCount: number | null;
  supermarketCount: number | null;
  userEmail: string | null;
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
  categoryCount,
  supermarketCount,
  userEmail,
  onManageCategories,
  onManageSupermarkets,
  onSignOut,
  t,
}: SettingsScreenProps) {
  const styles = useStyles();
  const { preference, setPreference } = useTheme();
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

  const appearanceOptions: Array<{ value: ThemePreference; label: string }> = [
    { value: "system", label: t.settings.appearanceSystem },
    { value: "light", label: t.settings.appearanceLight },
    { value: "dark", label: t.settings.appearanceDark },
  ];

  return (
    <View style={styles.container}>
      <ScreenHeader title={t.settings.title} />
      <ScrollView contentContainerStyle={styles.body}>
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
                <View
                  style={[styles.radio, isSelected && styles.radioSelected]}
                >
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
                <View
                  style={[styles.radio, isSelected && styles.radioSelected]}
                >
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

        {appearanceSettingVisible ? (
          <View style={styles.card}>
            <Text style={styles.label}>{t.settings.appearanceLabel}</Text>

            {appearanceOptions.map((option) => {
              const isSelected = preference === option.value;

              return (
                <Pressable
                  key={option.value}
                  style={styles.optionRow}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isSelected }}
                  onPress={() => setPreference(option.value)}
                >
                  <View
                    style={[styles.radio, isSelected && styles.radioSelected]}
                  >
                    {isSelected ? <View style={styles.radioInner} /> : null}
                  </View>

                  <Text style={styles.optionText}>{option.label}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {onManageCategories || onManageSupermarkets ? (
          <View style={styles.card}>
            <Text style={styles.label}>{t.settings.yourKitchen}</Text>
            {onManageCategories ? (
              <SettingsRow
                icon="tag-outline"
                label={t.settings.categories}
                value={categoryCount}
                onPress={onManageCategories}
              />
            ) : null}
            {onManageCategories && onManageSupermarkets ? (
              <View style={styles.divider} />
            ) : null}
            {onManageSupermarkets ? (
              <SettingsRow
                icon="storefront-outline"
                label={t.settings.supermarkets}
                value={supermarketCount}
                onPress={onManageSupermarkets}
              />
            ) : null}
          </View>
        ) : null}

        {onSignOut ? (
          <View style={styles.card}>
            <Text style={styles.label}>{t.settings.account}</Text>
            {userEmail ? (
              <>
                <Text style={styles.signedInAs}>{t.settings.signedInAs}</Text>
                <Text style={styles.email} numberOfLines={1}>
                  {userEmail}
                </Text>
                <View style={[styles.divider, styles.accountDivider]} />
              </>
            ) : null}
            <SettingsRow
              icon="logout"
              label={signingOut ? t.auth.signingOut : t.auth.signOut}
              onPress={handleSignOut}
              disabled={signingOut}
              danger
            />
          </View>
        ) : null}

        <ConfirmDialog
          visible={confirmingSignOut}
          message={t.auth.signOutDescription}
          cancelLabel={t.common.cancel}
          confirmLabel={t.auth.signOut}
          onCancel={() => setConfirmingSignOut(false)}
          onConfirm={handleConfirmedSignOut}
        />
      </ScrollView>
    </View>
  );
}

type SettingsRowProps = {
  icon: ComponentProps<typeof MaterialCommunityIcons>["name"];
  label: string;
  /** Shown before the chevron; hidden when null. */
  value?: number | null;
  onPress: () => void;
  disabled?: boolean;
  /** Destructive row: beet label and icon, no chevron. */
  danger?: boolean;
};

function SettingsRow({
  icon,
  label,
  value = null,
  onPress,
  disabled,
  danger,
}: SettingsRowProps) {
  const styles = useStyles();
  const { color } = useTheme();
  const tone = danger ? color.danger : color.ink;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <MaterialCommunityIcons name={icon} size={size.icon} color={tone} />
      <Text style={[styles.rowLabel, { color: tone }]}>{label}</Text>
      {value !== null ? <Text style={styles.rowValue}>{value}</Text> : null}
      {danger ? null : (
        <MaterialCommunityIcons
          name="chevron-right"
          size={size.icon}
          color={color.inkMuted}
        />
      )}
    </Pressable>
  );
}

const useStyles = makeStyles((color) => ({
  container: {
    flex: 1,
    backgroundColor: color.ground,
    paddingBottom: 12,
  },
  body: {
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.lg,
    gap: space.md,
  },
  card: {
    backgroundColor: color.ground,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: color.line,
    padding: 18,
  },
  label: {
    fontSize: 15,
    fontFamily: fontFamily.bold,
    color: color.ink,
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
    borderColor: color.inkMuted,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  radioSelected: {
    borderColor: color.ink,
  },
  radioInner: {
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: color.ink,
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
    color: color.ink,
    fontFamily: fontFamily.semibold,
  },
  divider: {
    height: size.hairline,
    backgroundColor: color.line,
  },
  accountDivider: {
    marginTop: space.md,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    minHeight: size.touch,
    marginHorizontal: -space.sm,
    paddingHorizontal: space.sm,
    borderRadius: radius.sm,
  },
  rowPressed: {
    backgroundColor: color.tintPressed,
  },
  rowLabel: {
    ...text.bodyStrong,
    flex: 1,
  },
  rowValue: {
    ...text.label,
    color: color.inkMuted,
  },
  signedInAs: {
    ...text.caption,
    color: color.inkMuted,
  },
  email: {
    ...text.bodyStrong,
    color: color.ink,
  },
  currencyNote: {
    fontSize: 13,
    color: color.inkMuted,
    marginTop: 8,
    fontFamily: fontFamily.regular,
  },
}));
