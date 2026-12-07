import { View } from "react-native";
import BackButton from "../components/BackButton";
import ManageNamedList from "../components/ManageNamedList";
import ScreenHeader from "../components/ScreenHeader";
import {
  useCreateSupermarket,
  useDeleteSupermarket,
  useSupermarketsQuery,
  useUpdateSupermarket,
} from "../hooks/queries/useSupermarkets";
import type { TranslationDictionary } from "../i18n";
import { makeStyles } from "../theme/ThemeProvider";
import { space } from "../theme/tokens";

type ManageSupermarketsScreenProps = {
  t: TranslationDictionary;
};

export default function ManageSupermarketsScreen({
  t,
}: ManageSupermarketsScreenProps) {
  const styles = useStyles();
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
      <ScreenHeader
        title={t.manageSupermarkets.title}
        leading={
          <BackButton fallbackHref="/settings" label={t.common.back} onBand />
        }
      />
      <View style={styles.body}>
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
    </View>
  );
}

const useStyles = makeStyles((color) => ({
  container: {
    flex: 1,
    backgroundColor: color.ground,
  },
  body: {
    flex: 1,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.md,
  },
}));
