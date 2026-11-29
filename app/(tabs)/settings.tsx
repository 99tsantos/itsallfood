import { useRouter } from "expo-router";

import { useIngredientsQuery } from "@/hooks/queries/useIngredients";
import { useAppCurrency } from "@/hooks/useAppCurrency";
import SettingsScreen from "@/screens/SettingsScreen";
import { useAppLanguage } from "../_layout";
import { signOut } from "@/apis/auth";

export default function SettingsRoute() {
  const { language, setLanguage, t } = useAppLanguage();
  const { currency, changeCurrency } = useAppCurrency();
  const { data: ingredients = [] } = useIngredientsQuery();
  const hasPriceObservations = ingredients.some(
    (ingredient) => (ingredient.prices?.length ?? 0) > 0,
  );
  const router = useRouter();

  return (
    <SettingsScreen
      language={language}
      onLanguageChange={setLanguage}
      currency={currency}
      onCurrencyChange={changeCurrency}
      hasPriceObservations={hasPriceObservations}
      onManageCategories={() => router.push("/settings/manage-categories")}
      onManageSupermarkets={() => router.push("/settings/manage-supermarkets")}
      onSignOut={signOut}
      t={t}
    />
  );
}
