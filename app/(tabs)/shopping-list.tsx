import ShoppingListScreen from "@/screens/ShoppingListScreen";
import { useAppLanguage } from "../_layout";

export default function ShoppingListRoute() {
  const { t } = useAppLanguage();

  return <ShoppingListScreen t={t} />;
}
