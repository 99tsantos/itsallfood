import { StyleSheet, Text, View } from "react-native";
import BackButton from "../components/BackButton";
import ManageNamedList from "../components/ManageNamedList";
import {
  useCreateSupermarket,
  useDeleteSupermarket,
  useSupermarketsQuery,
  useUpdateSupermarket,
} from "../hooks/queries/useSupermarkets";
import type { TranslationDictionary } from "../i18n";
import { colors } from "../theme/colors";

type ManageSupermarketsScreenProps = {
  t: TranslationDictionary;
};

export default function ManageSupermarketsScreen({
  t,
}: ManageSupermarketsScreenProps) {
  const { data: supermarkets = [], isLoading: loading } =
    useSupermarketsQuery();
  const createSupermarketMutation = useCreateSupermarket();
  const updateSupermarketMutation = useUpdateSupermarket();
  const deleteSupermarketMutation = useDeleteSupermarket();
  const submitting =
    createSupermarketMutation.isPending ||
    updateSupermarketMutation.isPending ||
    deleteSupermarketMutation.isPending;

  const handleCreate = async (name: string) => {
    await createSupermarketMutation.mutateAsync({ name });
  };

  const handleRename = async (id: string, name: string) => {
    await updateSupermarketMutation.mutateAsync({ id, payload: { name } });
  };

  const handleDelete = async (id: string) => {
    await deleteSupermarketMutation.mutateAsync(id);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <BackButton fallbackHref="/settings" label={t.common.back} />
        <Text style={styles.title}>{t.manageSupermarkets.title}</Text>
      </View>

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
          duplicate: t.manageSupermarkets.duplicate,
          deleteBlocked: t.manageSupermarkets.deleteBlocked,
          requestFailed: t.common.errors.requestFailed,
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
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 18,
  },
});
