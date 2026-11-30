import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ApiError } from "../apis/client";
import type { Ingredient } from "../apis/ingredients";
import AddIngredientCard from "../components/AddIngredientCard";
import ErrorState from "../components/ErrorState";
import IngredientCard from "../components/IngredientCard";
import IngredientModal, {
  type IngredientFormState,
} from "../components/IngredientModal";
import type { PriceCaptureInput } from "../components/PriceCaptureEditor";
import {
  useCreateIngredient,
  useIngredientsQuery,
  useLogPrice,
  useUpdateIngredient,
} from "../hooks/queries/useIngredients";
import { useAppCurrency } from "../hooks/useAppCurrency";
import type { TranslationDictionary } from "../i18n";
import {
  emptyIngredientForm,
  // PRICE_HIDDEN: draft price check is skipped while the UI is hidden.
  // getDraftPriceError,
  normalizeIngredientPayload,
} from "../lib/ingredientForm";
import { majorFromMinor } from "../lib/money";
import { showApiError, showError, showSuccess } from "../lib/toast";
import { colors } from "../theme/colors";

type IngredientSheetMode = "create" | "edit" | "details";

const emptyForm: IngredientFormState = emptyIngredientForm;

const toFormState = (ingredient?: Partial<Ingredient> | null) => ({
  name: ingredient?.name ?? "",
  category: ingredient?.categoryRef?.name ?? ingredient?.category ?? "",
  categoryId: ingredient?.categoryId ?? "",
  price: "",
  supermarket: "",
  prices:
    ingredient?.prices?.map((entry) => ({
      supermarket: entry.supermarket?.name ?? "",
      price: String(majorFromMinor(entry.priceMinor, entry.currency)),
    })) ?? [],
});

export default function IngredientsScreen({ t }: { t: TranslationDictionary }) {
  const router = useRouter();
  const {
    data: ingredients = [],
    isLoading: loading,
    isError,
    refetch,
  } = useIngredientsQuery();
  const createIngredientMutation = useCreateIngredient();
  const updateIngredientMutation = useUpdateIngredient();
  const logPriceMutation = useLogPrice();
  const { currency } = useAppCurrency();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetMode, setSheetMode] = useState<IngredientSheetMode>("create");
  const [selectedIngredientId, setSelectedIngredientId] = useState<
    string | null
  >(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState<IngredientFormState>(emptyForm);

  const resetSheet = () => {
    setSheetOpen(false);
    setSheetMode("create");
    setSelectedIngredientId(null);
    setForm(emptyForm);
  };

  const handleSubmitIngredient = async () => {
    if (!form.name.trim()) {
      return;
    }

    // PRICE_HIDDEN: draft price validation is skipped while the UI is hidden.
    // if (getDraftPriceError(form)) {
    //   return;
    // }

    setSubmitting(true);

    try {
      const payload = normalizeIngredientPayload(
        form,
        sheetMode === "edit" ? "edit" : "create",
      );

      if (sheetMode === "edit" && selectedIngredientId) {
        await updateIngredientMutation.mutateAsync({
          id: selectedIngredientId,
          payload,
        });
      } else {
        await createIngredientMutation.mutateAsync(payload);
      }

      resetSheet();
    } catch (error) {
      // Edits are reported by the global mutation toast; creates opt out of
      // it (other screens fall back to the existing ingredient on a 409).
      if (sheetMode !== "edit") {
        if (error instanceof ApiError && error.status === 409) {
          showError(t.common.errors.ingredientExists);
        } else {
          showApiError(error, t.common.errors.requestFailed);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenCreateSheet = () => {
    setForm(emptyForm);
    setSelectedIngredientId(null);
    setSheetMode("create");
    setSheetOpen(true);
  };

  const handleOpenIngredientDetails = (ingredient: Ingredient) => {
    setSelectedIngredientId(ingredient.id);
    setForm(toFormState(ingredient));
    setSheetMode("details");
    setSheetOpen(true);
  };

  const handleOpenIngredientEdit = (ingredient: Ingredient) => {
    setSelectedIngredientId(ingredient.id);
    setForm(toFormState(ingredient));
    setSheetMode("edit");
    setSheetOpen(true);
  };

  // The detail page owns the full price history; the details modal is the
  // quick-edit/quick-capture surface and links out to it.
  const handleOpenFullPage = () => {
    const id = selectedIngredientId;
    if (!id) return;
    resetSheet();
    router.push(`/ingredients/${id}`);
  };

  const handleLogPrice = async (input: PriceCaptureInput) => {
    if (!selectedIngredientId) {
      return;
    }

    try {
      await logPriceMutation.mutateAsync({
        ingredientId: selectedIngredientId,
        observation: input,
      });
      showSuccess(t.shoppingList.priceLogged);
    } catch {
      // Reported by the global mutation toast (lib/queryClient.ts).
    }
  };

  const lists = useMemo(() => {
    return [{ id: "add-ingredient" } as Ingredient, ...ingredients];
  }, [ingredients]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t.screenTitles.ingredients}</Text>

      {isError && !loading ? (
        <ErrorState
          message={t.common.errors.requestFailed}
          retryLabel={t.common.errors.retry}
          onRetry={() => void refetch()}
        />
      ) : null}

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.vividOrange} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        >
          {lists.map((ingredient) => {
            if (ingredient.id === "add-ingredient") {
              return (
                <AddIngredientCard
                  key="add-ingredient"
                  onPress={handleOpenCreateSheet}
                />
              );
            }

            return (
              <IngredientCard
                key={ingredient.id}
                ingredient={ingredient}
                t={t}
                onPress={() => handleOpenIngredientDetails(ingredient)}
                onEditPress={() => handleOpenIngredientEdit(ingredient)}
              />
            );
          })}
        </ScrollView>
      )}

      <IngredientModal
        visible={sheetOpen}
        mode={sheetMode}
        form={form}
        onChangeField={(field, value) =>
          setForm((current) => ({ ...current, [field]: value }))
        }
        onClose={resetSheet}
        onSubmit={handleSubmitIngredient}
        submitting={submitting}
        t={t}
        priceCapture={
          currency
            ? {
                currency,
                saving: logPriceMutation.isPending,
                onSave: handleLogPrice,
              }
            : undefined
        }
        onOpenFullPage={handleOpenFullPage}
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
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  list: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-start",
    alignItems: "flex-start",
    paddingBottom: 16,
  },
});
