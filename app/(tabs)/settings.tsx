import { useRouter } from "expo-router";

import { useAppLanguage } from "../_layout";
import SettingsScreen from "@/screens/SettingsScreen";

export default function SettingsRoute() {
  const { language, setLanguage, t } = useAppLanguage();
  const router = useRouter();

  return (
    <SettingsScreen
      language={language}
      onLanguageChange={setLanguage}
      onManageCategories={() => router.push("/settings/manage-categories")}
      onManageSupermarkets={() => router.push("/settings/manage-supermarkets")}
      t={t}
    />
  );
}
