import { useRouter } from "expo-router";
import { signOut } from "@/apis/auth";
import { useAppCurrency } from "@/hooks/useAppCurrency";
import SettingsScreen from "@/screens/SettingsScreen";
import { useAppLanguage } from "../_layout";

export default function SettingsRoute() {
  const { language, setLanguage, t } = useAppLanguage();
  const { currency, changeCurrency } = useAppCurrency();
  const router = useRouter();

  return (
    <SettingsScreen
      language={language}
      onLanguageChange={setLanguage}
      currency={currency}
      onCurrencyChange={changeCurrency}
      onManageCategories={() => router.push("/settings/manage-categories")}
      onManageSupermarkets={() => router.push("/settings/manage-supermarkets")}
      onSignOut={signOut}
      t={t}
    />
  );
}
