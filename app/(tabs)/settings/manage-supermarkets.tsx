import { useAppLanguage } from "../../_layout";
import ManageSupermarketsScreen from "@/screens/ManageSupermarketsScreen";

export default function ManageSupermarketsRoute() {
  const { t } = useAppLanguage();

  return <ManageSupermarketsScreen t={t} />;
}
