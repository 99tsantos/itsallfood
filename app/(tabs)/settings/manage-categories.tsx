import { useAppLanguage } from "../../_layout";
import ManageCategoriesScreen from "@/screens/ManageCategoriesScreen";

export default function ManageCategoriesRoute() {
  const { t } = useAppLanguage();

  return <ManageCategoriesScreen t={t} type="INGREDIENT" />;
}
