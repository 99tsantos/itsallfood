import { ActivityIndicator, View } from "react-native";

import { makeStyles, useTheme } from "../theme/ThemeProvider";
import { space } from "../theme/tokens";

type LoadingStateProps = {
  /** Read by screen readers, e.g. t.common.loading. */
  label: string;
};

/** The one loading view for a screen or section: a centred spinner. */
export default function LoadingState({ label }: LoadingStateProps) {
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <View
      style={styles.container}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
    >
      <ActivityIndicator size="large" color={color.ink} />
    </View>
  );
}

const useStyles = makeStyles(() => ({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: space.xl,
  },
}));
