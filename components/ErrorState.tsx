import { Pressable, Text, View } from "react-native";

import { makeStyles } from "../theme/ThemeProvider";
import { radius, size, space, text } from "../theme/tokens";

type ErrorStateProps = {
  message: string;
  retryLabel: string;
  onRetry: () => void;
};

/**
 * Inline "request failed" box with a retry button. Deliberately dumb: the
 * caller decides when to show it and what retry does (usually a query refetch).
 */
export default function ErrorState({
  message,
  retryLabel,
  onRetry,
}: ErrorStateProps) {
  const styles = useStyles();
  return (
    <View style={styles.errorBox}>
      <Text style={styles.errorText}>{message}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={onRetry}
        style={styles.retryButton}
      >
        <Text style={styles.retryButtonText}>{retryLabel}</Text>
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((color) => ({
  errorBox: {
    backgroundColor: color.ground,
    borderRadius: radius.md,
    borderWidth: size.hairline,
    borderColor: color.line,
    padding: space.md,
    marginBottom: space.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  errorText: {
    ...text.label,
    color: color.danger,
    flex: 1,
    marginRight: space.md,
  },
  retryButton: {
    backgroundColor: color.fill,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  retryButtonText: {
    ...text.label,
    color: color.onFill,
  },
}));
