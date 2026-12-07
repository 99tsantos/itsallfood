import { Modal, Pressable, Text, View } from "react-native";

import { makeStyles } from "../theme/ThemeProvider";
import { radius, size, space, text } from "../theme/tokens";

type ConfirmDialogProps = {
  visible: boolean;
  message: string;
  cancelLabel: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
};

/**
 * Small centered confirm card. Warning only — callers decide what "confirm"
 * does. First used by the shopping-list pantry guard and the pantry staple nudge.
 */
export default function ConfirmDialog({
  visible,
  message,
  cancelLabel,
  confirmLabel,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const styles = useStyles();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.container}>
        <Pressable
          accessible={false}
          importantForAccessibility="no"
          style={styles.backdrop}
          onPress={onCancel}
        />

        <View style={styles.card}>
          <Text style={styles.message}>{message}</Text>

          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={onCancel}
              style={styles.cancelButton}
            >
              <Text style={styles.cancelText}>{cancelLabel}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={onConfirm}
              style={styles.confirmButton}
            >
              <Text style={styles.confirmText}>{confirmLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((color) => ({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.xxl,
  },
  backdrop: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: color.scrim,
  },
  card: {
    width: "100%",
    backgroundColor: color.raised,
    borderRadius: radius.lg,
    borderWidth: size.hairline,
    borderColor: color.line,
    padding: space.lg,
    gap: space.lg,
  },
  message: {
    ...text.body,
    color: color.ink,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: space.sm,
  },
  cancelButton: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    borderWidth: size.border,
    borderColor: color.controlBorder,
  },
  cancelText: {
    ...text.button,
    color: color.ink,
  },
  confirmButton: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    backgroundColor: color.accent,
  },
  confirmText: {
    ...text.button,
    color: color.onAccent,
  },
}));
