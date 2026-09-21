import { useState } from "react";

import HomeScreen from "./screens/HomeScreen";
import ItemsScreen from "./screens/ItemsScreen";
import ShoppingListScreen from "./screens/ShoppingListScreen";
import PantryScreen from "./screens/PantryScreen";
import RecipesScreen from "./screens/RecipesScreen";

export default function App() {
  const [activeTab, setActiveTab] = useState<
    "items" | "shopping-list" | "pantry" | "recipes"
  >("items");

  const renderScreen = () => {
    switch (activeTab) {
      case "items":
        return <ItemsScreen />;
      case "shopping-list":
        return <ShoppingListScreen />;
      case "pantry":
        return <PantryScreen />;
      case "recipes":
        return <RecipesScreen />;
      default:
        return <ItemsScreen />;
    }
  };

  return (
    <HomeScreen
      activeTab={activeTab}
      onTabChange={setActiveTab}
      children={renderScreen()}
    />
  );
}
