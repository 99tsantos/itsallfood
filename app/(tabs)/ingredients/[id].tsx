import { useLocalSearchParams } from "expo-router";

import IngredientDetailScreen from "@/screens/IngredientDetailScreen";
import { useAppLanguage } from "../_layout";

export default function IngredientDetailRoute() {
  const { t } = useAppLanguage();
  const { id } = useLocalSearchParams<{ id: string }>();

  return <IngredientDetailScreen t={t} ingredientId={id} />;
}
