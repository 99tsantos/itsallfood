import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors } from "../theme/colors";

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
  return (
    <View style={styles.errorBox}>
      <Text style={styles.errorText}>{message}</Text>
      <Pressable onPress={onRetry} style={styles.retryButton}>
        <Text style={styles.retryButtonText}>{retryLabel}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  errorBox: {
    backgroundColor: colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    padding: 12,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  errorText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.errorRed,
    flex: 1,
    marginRight: 12,
  },
  retryButton: {
    backgroundColor: colors.vividOrange,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  retryButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.white,
  },
});
