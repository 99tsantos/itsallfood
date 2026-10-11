import RecipeFormScreen from "@/screens/RecipeFormScreen";
import { useAppLanguage } from "../../_layout";

export default function NewRecipeRoute() {
  const { t } = useAppLanguage();

  return <RecipeFormScreen t={t} mode="create" />;
}
