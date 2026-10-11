import { useLocalSearchParams } from "expo-router";
import RecipeFormScreen from "@/screens/RecipeFormScreen";
import { useAppLanguage } from "../../_layout";

export default function EditRecipeRoute() {
  const { t } = useAppLanguage();
  const { id } = useLocalSearchParams<{ id: string }>();

  return <RecipeFormScreen t={t} mode="edit" recipeId={id} />;
}
