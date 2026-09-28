import { useAppLanguage } from "../../_layout";
import RecipeFormScreen from "@/screens/RecipeFormScreen";

export default function NewRecipeRoute() {
  const { t } = useAppLanguage();

  return <RecipeFormScreen t={t} mode="create" />;
}