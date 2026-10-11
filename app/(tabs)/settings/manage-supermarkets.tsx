import ManageSupermarketsScreen from "@/screens/ManageSupermarketsScreen";
import { useAppLanguage } from "../../_layout";

export default function ManageSupermarketsRoute() {
  const { t } = useAppLanguage();

  return <ManageSupermarketsScreen t={t} />;
}
