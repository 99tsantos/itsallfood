import { useLocalSearchParams } from "expo-router";
import { useLeaveCount } from "@/hooks/useLeaveCount";
import RecipeFormScreen from "@/screens/RecipeFormScreen";
import { useAppLanguage } from "../../_layout";

export default function EditRecipeRoute() {
  const { t } = useAppLanguage();
  const { id } = useLocalSearchParams<{ id: string }>();
  // Remount per recipe and per visit, so leaving discards unsaved edits.
  const leaveCount = useLeaveCount();

  return (
    <RecipeFormScreen
      key={`${id}-${leaveCount}`}
      t={t}
      mode="edit"
      recipeId={id}
    />
  );
}
