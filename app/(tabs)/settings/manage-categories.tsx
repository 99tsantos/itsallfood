import ManageCategoriesScreen from "@/screens/ManageCategoriesScreen";
import { useAppLanguage } from "../../_layout";

export default function ManageCategoriesRoute() {
  const { t } = useAppLanguage();

  return <ManageCategoriesScreen t={t} type="INGREDIENT" />;
}
