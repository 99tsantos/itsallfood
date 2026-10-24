import PantryScreen from "@/screens/PantryScreen";
import { useAppLanguage } from "../_layout";

export default function PantryRoute() {
  const { t } = useAppLanguage();

  return <PantryScreen t={t} />;
}
