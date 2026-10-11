import RecipesScreen from "@/screens/RecipesScreen";
import { useAppLanguage } from "../_layout";

export default function RecipesRoute() {
  const { t } = useAppLanguage();

  return <RecipesScreen t={t} />;
}
