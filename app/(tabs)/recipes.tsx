import { useAppLanguage } from "../_layout";
import RecipesScreen from "../../screens/RecipesScreen";

export default function RecipesRoute() {
  const { t } = useAppLanguage();

  return <RecipesScreen t={t} />;
}
