import { useAppLanguage } from "../_layout";
import PantryScreen from "../../screens/PantryScreen";

export default function PantryRoute() {
  const { t } = useAppLanguage();

  return <PantryScreen t={t} />;
}
