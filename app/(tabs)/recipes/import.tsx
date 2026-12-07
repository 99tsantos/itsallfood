import { useLeaveCount } from "@/hooks/useLeaveCount";
import RecipeImportScreen from "@/screens/RecipeImportScreen";
import { useAppLanguage } from "../../_layout";

export default function RecipeImportRoute() {
  const { t } = useAppLanguage();
  // Start from the paste step on every visit, not the last review.
  const leaveCount = useLeaveCount();

  return <RecipeImportScreen key={leaveCount} t={t} />;
}
