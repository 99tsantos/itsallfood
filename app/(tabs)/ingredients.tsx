import { useAppLanguage } from "../_layout";
import IngredientsScreen from "../../screens/IngredientsScreen";

export default function IngredientsRoute() {
  const { t } = useAppLanguage();

  return <IngredientsScreen t={t} />;
}
