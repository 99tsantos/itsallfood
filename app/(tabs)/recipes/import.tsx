import RecipeImportScreen from "@/screens/RecipeImportScreen";
import { useAppLanguage } from "../../_layout";

export default function RecipeImportRoute() {
  const { t } = useAppLanguage();

  return <RecipeImportScreen t={t} />;
}
