import ExpenseLedgerScreen from "@/screens/ExpenseLedgerScreen";
import { useAppLanguage } from "../_layout";

export default function ExpensesRoute() {
  const { t } = useAppLanguage();

  return <ExpenseLedgerScreen t={t} />;
}
