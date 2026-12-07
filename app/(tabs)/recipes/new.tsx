import { useLeaveCount } from "@/hooks/useLeaveCount";
import RecipeFormScreen from "@/screens/RecipeFormScreen";
import { useAppLanguage } from "../../_layout";

export default function NewRecipeRoute() {
  const { t } = useAppLanguage();
  // Fresh form on every visit (tab routes stay mounted).
  const leaveCount = useLeaveCount();

  return <RecipeFormScreen key={leaveCount} t={t} mode="create" />;
}
