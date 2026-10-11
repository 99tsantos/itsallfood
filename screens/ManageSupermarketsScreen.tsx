import { useCallback, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";

import {
  createSupermarket,
  deleteSupermarket,
  getSupermarkets,
  updateSupermarket,
} from "../apis/supermarkets";
import type { Supermarket } from "../apis/types";
import ManageNamedList from "../components/ManageNamedList";
import { type TranslationDictionary } from "../i18n";
import { colors } from "../theme/colors";

type ManageSupermarketsScreenProps = {
  t: TranslationDictionary;
};

export default function ManageSupermarketsScreen({
  t,
}: ManageSupermarketsScreenProps) {
  const [supermarkets, setSupermarkets] = useState<Supermarket[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadSupermarkets = useCallback(async () => {
    try {
      setLoading(true);
      setSupermarkets(await getSupermarkets());
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadSupermarkets();
    }, [loadSupermarkets]),
  );

  const handleCreate = async (name: string) => {
    setSubmitting(true);
    try {
      const created = await createSupermarket({ name });
      setSupermarkets((current) =>
        [...current, created].sort((a, b) => a.name.localeCompare(b.name)),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRename = async (id: string, name: string) => {
    setSubmitting(true);
    try {
      const updated = await updateSupermarket(id, { name });
      setSupermarkets((current) =>
        current
          .map((supermarket) =>
            supermarket.id === id ? updated : supermarket,
          )
          .sort((a, b) => a.name.localeCompare(b.name)),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setSubmitting(true);
    try {
      await deleteSupermarket(id);
      setSupermarkets((current) =>
        current.filter((supermarket) => supermarket.id !== id),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t.manageSupermarkets.title}</Text>

      <ManageNamedList
        items={supermarkets}
        loading={loading}
        submitting={submitting}
        labels={{
          addPlaceholder: t.manageSupermarkets.addPlaceholder,
          addButton: t.manageSupermarkets.addButton,
          renamePlaceholder: t.manageSupermarkets.renamePlaceholder,
          renameButton: t.manageSupermarkets.renameButton,
          deleteButton: t.manageSupermarkets.deleteButton,
          saveButton: t.manageSupermarkets.saveButton,
          cancelButton: t.manageSupermarkets.cancelButton,
          empty: t.manageSupermarkets.empty,
        }}
        onCreate={handleCreate}
        onRename={handleRename}
        onDelete={handleDelete}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.offWhite,
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: colors.darkNavy,
    marginBottom: 18,
  },
});
