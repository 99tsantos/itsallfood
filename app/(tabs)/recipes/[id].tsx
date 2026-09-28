import { useAppLanguage } from "../../_layout";
import { useLocalSearchParams } from "expo-router";
import RecipeDetailScreen from "@/screens/RecipeDetailScreen";

export default function RecipeDetailRoute() {
  const { t } = useAppLanguage();
  const { id } = useLocalSearchParams<{ id: string }>();

  return <RecipeDetailScreen t={t} recipeId={id} />;
}