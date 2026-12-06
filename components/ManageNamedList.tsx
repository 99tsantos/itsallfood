import { type ReactNode, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { ApiError } from "../apis/client";
import { color, fontFamily, size } from "../theme/tokens";
import FormInput from "./FormInput";

export type NamedListItem = {
  id: string;
  name: string;
};

type ManageNamedListLabels = {
  addPlaceholder: string;
  addButton: string;
  renamePlaceholder: string;
  renameButton: string;
  deleteButton: string;
  saveButton: string;
  cancelButton: string;
  empty: string;
  // Inline error copy (server messages are English and never shown).
  duplicate: string;
  deleteBlocked?: string;
  requestFailed: string;
};

type ManageNamedListProps<T extends NamedListItem> = {
  items: T[];
  loading?: boolean;
  submitting?: boolean;
  error?: string | null;
  labels: ManageNamedListLabels;
  onCreate: (name: string) => Promise<void>;
  onRename: (id: string, name: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  /** Extra control under an item's name (e.g. the category "Not food" chip). */
  renderItemExtra?: (item: T) => ReactNode;
};

/**
 * Generic "manage a named list" screen body (create / rename / delete).
 *
 * Deliberately dumb: it owns no fetching and knows nothing about categories or
 * supermarkets — the caller passes plain items and async callbacks.
 */
export default function ManageNamedList<T extends NamedListItem>({
  items,
  loading = false,
  submitting = false,
  error = null,
  labels,
  onCreate,
  onRename,
  onDelete,
  renderItemExtra,
}: ManageNamedListProps<T>) {
  const [newName, setNewName] = useState("");
  const [renameTarget, setRenameTarget] = useState<NamedListItem | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  // A 409 on save is a duplicate name; on delete, the item is still in use.
  const errorText = (error: unknown, action: "save" | "delete"): string => {
    if (error instanceof ApiError && error.status === 409) {
      return action === "save"
        ? labels.duplicate
        : (labels.deleteBlocked ?? labels.requestFailed);
    }
    return labels.requestFailed;
  };

  const handleCreate = async () => {
    const trimmed = newName.trim();
    if (!trimmed || submitting) return;

    setLocalError(null);
    try {
      await onCreate(trimmed);
      setNewName("");
    } catch (createError) {
      setLocalError(errorText(createError, "save"));
    }
  };

  const handleRename = async () => {
    if (!renameTarget) return;
    const trimmed = renameValue.trim();
    if (!trimmed || submitting) return;

    setLocalError(null);
    try {
      await onRename(renameTarget.id, trimmed);
      setRenameTarget(null);
      setRenameValue("");
    } catch (renameError) {
      setLocalError(errorText(renameError, "save"));
    }
  };

  const handleDelete = async (id: string) => {
    setLocalError(null);
    try {
      await onDelete(id);
      if (renameTarget?.id === id) {
        setRenameTarget(null);
        setRenameValue("");
      }
    } catch (deleteError) {
      setLocalError(errorText(deleteError, "delete"));
    }
  };

  const errorMessage = localError ?? error;

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <FormInput
          value={newName}
          onChangeText={setNewName}
          placeholder={labels.addPlaceholder}
        />
        <Pressable
          style={[styles.primaryButton, submitting && styles.buttonDisabled]}
          onPress={handleCreate}
          disabled={submitting || !newName.trim()}
        >
          <Text style={styles.primaryButtonText}>{labels.addButton}</Text>
        </Pressable>
      </View>

      {errorMessage ? (
        <Text style={styles.errorText}>{errorMessage}</Text>
      ) : null}

      <View style={styles.card}>
        {loading ? (
          <ActivityIndicator
            size="large"
            color={color.ink}
            style={styles.loader}
          />
        ) : items.length === 0 ? (
          <Text style={styles.emptyText}>{labels.empty}</Text>
        ) : (
          items.map((item) => {
            const isRenaming = renameTarget?.id === item.id;

            if (isRenaming) {
              return (
                <View key={item.id} style={styles.row}>
                  <View style={styles.rowBody}>
                    <FormInput
                      value={renameValue}
                      onChangeText={setRenameValue}
                      placeholder={labels.renamePlaceholder}
                    />
                  </View>
                  <View style={styles.rowActions}>
                    <Pressable
                      style={styles.smallButton}
                      onPress={handleRename}
                      disabled={submitting || !renameValue.trim()}
                    >
                      <Text style={styles.smallButtonText}>
                        {labels.saveButton}
                      </Text>
                    </Pressable>
                    <Pressable
                      style={styles.ghostButton}
                      onPress={() => {
                        setRenameTarget(null);
                        setRenameValue("");
                      }}
                    >
                      <Text style={styles.ghostButtonText}>
                        {labels.cancelButton}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              );
            }

            return (
              <View key={item.id} style={styles.row}>
                <View style={styles.rowBody}>
                  <Text style={styles.itemName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  {renderItemExtra?.(item)}
                </View>
                <View style={styles.rowActions}>
                  <Pressable
                    style={styles.ghostButton}
                    onPress={() => {
                      setRenameTarget(item);
                      setRenameValue(item.name);
                    }}
                  >
                    <Text style={styles.ghostButtonText}>
                      {labels.renameButton}
                    </Text>
                  </Pressable>
                  <Pressable
                    style={styles.ghostButton}
                    onPress={() => handleDelete(item.id)}
                  >
                    <Text style={styles.deleteButtonText}>
                      {labels.deleteButton}
                    </Text>
                  </Pressable>
                </View>
              </View>
            );
          })
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  card: {
    backgroundColor: color.ground,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: color.line,
    padding: 18,
    marginBottom: 16,
  },
  primaryButton: {
    backgroundColor: color.accent,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 12,
  },
  primaryButtonText: {
    color: color.onAccent,
    fontSize: 15,
    fontFamily: fontFamily.bold,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  loader: {
    paddingVertical: 12,
  },
  emptyText: {
    color: color.inkMuted,
    fontSize: 14,
    textAlign: "center",
    paddingVertical: 8,
    fontFamily: fontFamily.regular,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: color.ground,
    gap: 8,
  },
  rowBody: {
    flex: 1,
  },
  itemName: {
    fontSize: 15,
    fontFamily: fontFamily.semibold,
    color: color.ink,
  },
  rowActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  smallButton: {
    backgroundColor: color.ink,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  smallButtonText: {
    color: color.onAccent,
    fontSize: 13,
    fontFamily: fontFamily.bold,
  },
  ghostButton: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    backgroundColor: color.ground,
  },
  ghostButtonText: {
    color: color.ink,
    fontSize: 13,
    fontFamily: fontFamily.semibold,
  },
  deleteButtonText: {
    color: color.danger,
    fontSize: 13,
    fontFamily: fontFamily.semibold,
  },
  errorText: {
    color: color.danger,
    fontSize: 13,
    marginBottom: 12,
    fontFamily: fontFamily.regular,
  },
});
