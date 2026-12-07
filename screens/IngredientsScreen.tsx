import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  SectionList,
  Text,
  TextInput,
  View,
} from "react-native";
import { ApiError } from "../apis/client";
import type { Ingredient } from "../apis/ingredients";
import EntrySheet from "../components/EntrySheet";
import ErrorState from "../components/ErrorState";
import IngredientModal, {
  type IngredientFormState,
} from "../components/IngredientModal";
import InventoryEntryRow from "../components/InventoryEntryRow";
import type { PriceCaptureInput } from "../components/PriceCaptureEditor";
import ScreenHeader, { HeaderIconButton } from "../components/ScreenHeader";
import TintPill from "../components/TintPill";
import { useIngredientStatsQuery } from "../hooks/queries/useIngredientStats";
import {
  useCreateIngredient,
  useIngredientsQuery,
  useLogPrice,
  useUpdateIngredient,
} from "../hooks/queries/useIngredients";
import { usePantryQuery } from "../hooks/queries/usePantry";
import { useAppCurrency } from "../hooks/useAppCurrency";
import { useProductStockActions } from "../hooks/useProductStockActions";
import type { TranslationDictionary } from "../i18n";
import {
  emptyIngredientForm,
  // PRICE_HIDDEN: draft price check is skipped while the UI is hidden.
  // getDraftPriceError,
  normalizeIngredientPayload,
} from "../lib/ingredientForm";
import { formatMoney, majorFromMinor } from "../lib/money";
import {
  canCreateProduct,
  groupProducts,
  PRODUCT_SORTS,
  type ProductSort,
} from "../lib/productGroups";
import { showApiError, showError, showSuccess } from "../lib/toast";
import { formatEntryQuantity } from "../lib/units";
import { makeStyles, useTheme } from "../theme/ThemeProvider";
import { fontFamily, radius, size, space, text } from "../theme/tokens";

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

const sortLabel = (t: TranslationDictionary, sort: ProductSort) =>
  ({
    az: t.products.sortAz,
    mostBought: t.products.sortMostBought,
    recent: t.products.sortRecent,
    lastBought: t.products.sortLastBought,
  })[sort];

export default function IngredientsScreen({ t }: { t: TranslationDictionary }) {
  const styles = useStyles();
  const { color } = useTheme();
  const router = useRouter();
  const {
    data: ingredients = [],
    isLoading: loading,
    isError,
    refetch,
  } = useIngredientsQuery();
  const { data: stats = [] } = useIngredientStatsQuery();
  const { data: pantry = [] } = usePantryQuery();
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
  const stockActions = useProductStockActions(selectedIngredientId, t);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<ProductSort>("az");
  const [sortSheetOpen, setSortSheetOpen] = useState(false);
  // Collapsed groups live only while the screen is mounted (by decision).
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());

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
        setQuery("");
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

  const handleOpenCreateSheet = (name: string) => {
    setForm({ ...emptyForm, name });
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

  // The detail page owns the full price history; the details modal is the
  // quick-edit/quick-capture surface and links out to it.
  const handleOpenFullPage = () => {
    const id = selectedIngredientId;
    if (!id) return;
    resetSheet();
    router.push(`/products/${id}`);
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

  const toggleGroup = (key: string) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const searching = query.trim().length > 0;
  const groups = useMemo(
    () =>
      groupProducts(ingredients, {
        query,
        sort,
        stats,
        locale: t.locale,
        uncategorisedLabel: t.common.uncategorized,
      }),
    [ingredients, query, sort, stats, t],
  );

  // Provisional row markers (TODO Q8): staple, what is in the pantry (several
  // rows joined) and the newest logged price. Revert this block to drop them.
  const markersById = useMemo(() => {
    const pantryById = new Map<string, string[]>();
    for (const entry of pantry) {
      const qty = formatEntryQuantity(entry.quantity, entry.unit, {
        qb: t.units.qb,
        times: t.units.times,
      });
      pantryById.set(entry.ingredientId, [
        ...(pantryById.get(entry.ingredientId) ?? []),
        qty,
      ]);
    }
    const priceById = new Map(
      stats.map((row) => [row.ingredientId, row.lastPrice]),
    );
    const markers = new Map<
      string,
      { meta: string | null; price: string | null }
    >();
    for (const ingredient of ingredients) {
      const parts: string[] = [];
      if (ingredient.isStaple) parts.push(t.pantry.staple);
      const inPantry = pantryById.get(ingredient.id);
      if (inPantry) {
        parts.push(
          t.products.inPantryQty.replace("{qty}", inPantry.join(" + ")),
        );
      }
      const lastPrice = priceById.get(ingredient.id);
      markers.set(ingredient.id, {
        meta: parts.length > 0 ? parts.join(" · ") : null,
        price: lastPrice
          ? formatMoney(lastPrice.priceMinor, lastPrice.currency, t.locale)
          : null,
      });
    }
    return markers;
  }, [ingredients, pantry, stats, t]);
  // A search opens every group with a hit without touching `collapsed`, so
  // clearing the search restores what the user had collapsed.
  const sections = groups.map((group) => ({
    key: group.key,
    title: group.title,
    count: group.products.length,
    open: searching || !collapsed.has(group.key),
    data: searching || !collapsed.has(group.key) ? group.products : [],
  }));
  const showCreateRow = canCreateProduct(ingredients, query);

  return (
    <View style={styles.container}>
      <ScreenHeader
        title={t.screenTitles.products}
        trailing={
          <HeaderIconButton
            label={t.nav.settings}
            onPress={() => router.push("/settings")}
          >
            <MaterialCommunityIcons
              name="cog-outline"
              size={22}
              color={color.onBand}
            />
          </HeaderIconButton>
        }
      />

      {isError && !loading ? (
        <ErrorState
          message={t.common.errors.requestFailed}
          retryLabel={t.common.errors.retry}
          onRetry={() => void refetch()}
        />
      ) : null}

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={color.ink} />
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          stickySectionHeadersEnabled={false}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <View style={styles.controls}>
              <View style={styles.searchRow}>
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder={t.products.searchPlaceholder}
                  placeholderTextColor={color.inkPlaceholder}
                  autoCorrect={false}
                  returnKeyType="search"
                  style={styles.searchInput}
                />
                <Pressable
                  onPress={() => setSortSheetOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel={t.products.sortTitle}
                  style={styles.sortButton}
                >
                  <MaterialCommunityIcons
                    name="sort"
                    size={size.icon}
                    color={color.ink}
                  />
                  <Text style={styles.sortText}>{sortLabel(t, sort)}</Text>
                </Pressable>
              </View>
              {showCreateRow ? (
                <Pressable
                  onPress={() => handleOpenCreateSheet(query.trim())}
                  accessibilityRole="button"
                  style={styles.createRow}
                >
                  <MaterialCommunityIcons
                    name="plus"
                    size={size.icon}
                    color={color.ink}
                  />
                  <Text style={styles.createText} numberOfLines={1}>
                    {t.products.createNamed.replace("{name}", query.trim())}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          }
          ListEmptyComponent={
            searching ? undefined : (
              <Text style={styles.emptyText}>{t.products.empty}</Text>
            )
          }
          renderSectionHeader={({ section }) => (
            <Pressable
              onPress={() => toggleGroup(section.key)}
              accessibilityRole="button"
              accessibilityState={{ expanded: section.open }}
              accessibilityLabel={t.products.groupToggle.replace(
                "{name}",
                section.title,
              )}
              style={styles.groupHeader}
            >
              <Text style={styles.groupTitle} numberOfLines={1}>
                {section.title}
              </Text>
              <TintPill
                label={String(section.count)}
                style={styles.countPill}
              />
              <View style={styles.spacer} />
              <MaterialCommunityIcons
                name={section.open ? "chevron-up" : "chevron-down"}
                size={24}
                color={color.ink}
              />
            </Pressable>
          )}
          renderItem={({ item }) => {
            const markers = markersById.get(item.id);
            return (
              <View style={styles.row}>
                <InventoryEntryRow
                  name={item.name}
                  meta={markers?.meta}
                  trailing={
                    markers?.price ? (
                      <Text style={styles.lastPrice}>{markers.price}</Text>
                    ) : null
                  }
                  onPress={() => handleOpenIngredientDetails(item)}
                  actionsLabel={item.name}
                />
              </View>
            );
          }}
        />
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
        onEdit={() => setSheetMode("edit")}
        stockActions={stockActions}
      />

      <EntrySheet
        visible={sortSheetOpen}
        title={t.products.sortTitle}
        onClose={() => setSortSheetOpen(false)}
        closeLabel={t.common.close}
        actions={PRODUCT_SORTS.map((option) => ({
          key: option,
          label: sortLabel(t, option),
          icon: option === sort ? "check" : "sort",
          onPress: () => {
            setSort(option);
            setSortSheetOpen(false);
          },
        }))}
      />
    </View>
  );
}

const useStyles = makeStyles((color) => ({
  container: {
    flex: 1,
    backgroundColor: color.ground,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  list: {
    paddingHorizontal: space.lg,
    paddingBottom: space.xl,
  },
  controls: {
    paddingTop: space.lg,
    paddingBottom: space.sm,
    gap: space.sm,
  },
  searchRow: {
    flexDirection: "row",
    gap: space.sm,
  },
  searchInput: {
    flex: 1,
    minHeight: size.touch,
    backgroundColor: color.ground,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    ...text.body,
    fontFamily: fontFamily.regular,
    color: color.ink,
  },
  sortButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    minHeight: size.touch,
    paddingHorizontal: space.md,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    borderRadius: radius.md,
  },
  sortText: {
    ...text.label,
    color: color.ink,
  },
  createRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    minHeight: size.touch,
    paddingHorizontal: space.md,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    borderRadius: radius.md,
    backgroundColor: color.tint,
  },
  createText: {
    ...text.bodyStrong,
    color: color.ink,
    flex: 1,
  },
  groupHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    minHeight: size.touch,
    marginTop: space.md,
    borderBottomWidth: size.border,
    borderBottomColor: color.ink,
  },
  countPill: {
    alignSelf: "center",
  },
  spacer: {
    flex: 1,
  },
  groupTitle: {
    ...text.heading,
    color: color.ink,
    flexShrink: 1,
  },
  lastPrice: {
    ...text.label,
    color: color.ink,
  },
  row: {
    borderBottomWidth: size.hairline,
    borderBottomColor: color.line,
  },
  emptyText: {
    ...text.body,
    color: color.inkMuted,
    textAlign: "center",
    paddingVertical: space.xl,
  },
}));
