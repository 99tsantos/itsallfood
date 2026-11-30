import DesignShowcaseScreen from "@/screens/DesignShowcaseScreen";
import { useAppLanguage } from "../_layout";

// Dev-only: registered behind `__DEV__` in app/_layout.tsx.
export default function DesignShowcaseRoute() {
  const { language, setLanguage, t } = useAppLanguage();

  return (
    <DesignShowcaseScreen
      language={language}
      onLanguageChange={setLanguage}
      t={t}
    />
  );
}
