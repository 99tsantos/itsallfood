import { Modal, Pressable, Text, View } from "react-native";

import { makeStyles } from "../theme/ThemeProvider";
import { fontFamily, size } from "../theme/tokens";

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
        <Pressable style={styles.backdrop} onPress={onCancel} />

        <View style={styles.card}>
          <Text style={styles.message}>{message}</Text>

          <View style={styles.actions}>
            <Pressable onPress={onCancel} style={styles.cancelButton}>
              <Text style={styles.cancelText}>{cancelLabel}</Text>
            </Pressable>
            <Pressable onPress={onConfirm} style={styles.confirmButton}>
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
    paddingHorizontal: 32,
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
    borderRadius: 16,
    borderWidth: 1,
    borderColor: color.line,
    padding: 20,
    gap: 16,
  },
  message: {
    fontSize: 15,
    color: color.ink,
    lineHeight: 21,
    fontFamily: fontFamily.regular,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
  },
  cancelButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: size.border,
    borderColor: color.controlBorder,
  },
  cancelText: {
    fontSize: 13,
    fontFamily: fontFamily.semibold,
    color: color.ink,
  },
  confirmButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: color.accent,
  },
  confirmText: {
    fontSize: 13,
    fontFamily: fontFamily.bold,
    color: color.onAccent,
  },
}));
