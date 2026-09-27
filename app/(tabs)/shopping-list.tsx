import { useAppLanguage } from "../_layout";
import ShoppingListScreen from "../../screens/ShoppingListScreen";

export default function ShoppingListRoute() {
  const { t } = useAppLanguage();

  return <ShoppingListScreen t={t} />;
}
