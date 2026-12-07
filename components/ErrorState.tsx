import { Pressable, Text, View } from "react-native";

import { makeStyles } from "../theme/ThemeProvider";
import { fontFamily } from "../theme/tokens";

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
      <Pressable onPress={onRetry} style={styles.retryButton}>
        <Text style={styles.retryButtonText}>{retryLabel}</Text>
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((color) => ({
  errorBox: {
    backgroundColor: color.ground,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: color.line,
    padding: 12,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  errorText: {
    fontSize: 14,
    fontFamily: fontFamily.semibold,
    color: color.danger,
    flex: 1,
    marginRight: 12,
  },
  retryButton: {
    backgroundColor: color.fill,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  retryButtonText: {
    fontSize: 14,
    fontFamily: fontFamily.bold,
    color: color.onFill,
  },
}));
