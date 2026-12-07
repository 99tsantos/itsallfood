import IngredientsScreen from "@/screens/IngredientsScreen";
import { useAppLanguage } from "../_layout";

export default function IngredientsRoute() {
  const { t } = useAppLanguage();

  return <IngredientsScreen t={t} />;
}
