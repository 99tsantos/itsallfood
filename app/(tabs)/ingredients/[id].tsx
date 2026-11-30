import { useLocalSearchParams } from "expo-router";

import IngredientDetailScreen from "@/screens/IngredientDetailScreen";
import { useAppLanguage } from "../_layout";

export default function IngredientDetailRoute() {
  const { t } = useAppLanguage();
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  // "" renders the screen's not-found state instead of requesting
  // /ingredients/undefined.
  const ingredientId = typeof id === "string" ? id : "";

  return <IngredientDetailScreen t={t} ingredientId={ingredientId} />;
}
