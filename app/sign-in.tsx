import SignInScreen from "@/screens/SignInScreen";

import { useAppLanguage } from "./_layout";

export default function SignInRoute() {
  const { t } = useAppLanguage();

  return <SignInScreen t={t} />;
}
