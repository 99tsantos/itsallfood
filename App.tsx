import { useMemo, useState } from "react";

import { getTranslations, type LanguageCode } from "./i18n";
import HomeScreen from "./screens/HomeScreen";
import IngredientsScreen from "./screens/IngredientsScreen";
import PantryScreen from "./screens/PantryScreen";
import RecipesScreen from "./screens/RecipesScreen";
import SettingsScreen from "./screens/SettingsScreen";
import ShoppingListScreen from "./screens/ShoppingListScreen";
import { inject } from "@vercel/analytics";

export default function App() {
  const [language, setLanguage] = useState<LanguageCode>("en");
  const [activeTab, setActiveTab] = useState<
    "ingredients" | "shopping-list" | "pantry" | "recipes" | "settings"
  >("ingredients");

  inject();

  const t = useMemo(() => getTranslations(language), [language]);

  const renderScreen = () => {
    switch (activeTab) {
      case "ingredients":
        return <IngredientsScreen t={t} />;
      case "shopping-list":
        return <ShoppingListScreen t={t} />;
      case "pantry":
        return <PantryScreen t={t} />;
      case "recipes":
        return <RecipesScreen t={t} />;
      case "settings":
        return (
          <SettingsScreen
            language={language}
            onLanguageChange={setLanguage}
            t={t}
          />
        );
      default:
        return <IngredientsScreen t={t} />;
    }
  };

  return (
    <HomeScreen
      activeTab={activeTab}
      onTabChange={setActiveTab}
      t={t}
      children={renderScreen()}
    />
  );
}
