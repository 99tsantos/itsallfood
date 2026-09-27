import { useAppLanguage } from "../_layout";
import SettingsScreen from "../../screens/SettingsScreen";

export default function SettingsRoute() {
  const { language, setLanguage, t } = useAppLanguage();

  return (
    <SettingsScreen language={language} onLanguageChange={setLanguage} t={t} />
  );
}
