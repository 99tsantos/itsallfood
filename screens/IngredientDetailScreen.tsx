import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { ApiError } from "../apis/client";
import type { IngredientPrice } from "../apis/ingredients";
import BackButton from "../components/BackButton";
import ConfirmDialog from "../components/ConfirmDialog";
import ErrorState from "../components/ErrorState";
import LoadingState from "../components/LoadingState";
import PriceCaptureEditor, {
  type PriceCaptureInput,
} from "../components/PriceCaptureEditor";
import PriceHistoryChart from "../components/PriceHistoryChart";
import ProductStockButtons from "../components/ProductStockButtons";
import {
  useCurrentIngredientPricesQuery,
  useDeleteIngredient,
  useDeletePrice,
  useIngredientPricesQuery,
  useIngredientQuery,
  useLogPrice,
} from "../hooks/queries/useIngredients";
import { useAppCurrency } from "../hooks/useAppCurrency";
import { useProductStockActions } from "../hooks/useProductStockActions";
import type { TranslationDictionary } from "../i18n";
import { formatRelativeShort } from "../lib/formatTime";
import { formatMoney } from "../lib/money";
import { goBackOr } from "../lib/navigation";
import {
  buildChartSlots,
  buildPriceSeries,
  buildStoreComparisonRows,
  DEFAULT_PRICE_RANGE,
  dominantCurrency,
  dominantUnitFamily,
  FAMILY_BASE_UNIT,
  latestObservations,
  PRICE_RANGES,
  type PriceRange,
  type UnitFamily,
  unitSeriesVisible,
} from "../lib/priceHistory";
import { showApiError, showError, showSuccess } from "../lib/toast";
import { makeStyles, useTheme } from "../theme/ThemeProvider";
import { radius, size, space, text } from "../theme/tokens";

type Props = {
  t: TranslationDictionary;
  ingredientId: string;
};

export default function IngredientDetailScreen({ t, ingredientId }: Props) {
  const styles = useStyles();
  const { color } = useTheme();
  const { data: ingredient, error: ingredientError } =
    useIngredientQuery(ingredientId);
  const {
    data: prices,
    error: pricesError,
    isLoading,
    isError,
    refetch,
  } = useIngredientPricesQuery(ingredientId);
  // Missing id in the URL, or a deleted / someone else's ingredient.
  const notFound =
    !ingredientId ||
    [ingredientError, pricesError].some(
      (error) => error instanceof ApiError && error.status === 404,
    );
  const { data: currentPrices = [] } =
    useCurrentIngredientPricesQuery(ingredientId);
  const logPriceMutation = useLogPrice();
  const deleteIngredientMutation = useDeleteIngredient();
  const { currency } = useAppCurrency();
  const router = useRouter();
  const stockActions = useProductStockActions(ingredientId || null, t);

  const [range, setRange] = useState<PriceRange>(DEFAULT_PRICE_RANGE);
  const [unitMode, setUnitMode] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [priceToDelete, setPriceToDelete] = useState<IngredientPrice | null>(
    null,
  );
  const deletePriceMutation = useDeletePrice();

  const handleDeletePrice = async () => {
    const price = priceToDelete;
    setPriceToDelete(null);
    if (!price) return;
    try {
      await deletePriceMutation.mutateAsync({
        ingredientId,
        priceId: price.id,
      });
      showSuccess(t.ingredientHistory.priceDeleted);
    } catch {
      // Reported by the global mutation toast (lib/queryClient.ts).
    }
  };

  const handleDelete = async () => {
    setDeleteConfirmOpen(false);
    const name = ingredient?.name ?? t.common.ingredientFallback;
    try {
      await deleteIngredientMutation.mutateAsync(ingredientId);
      showSuccess(t.ingredientHistory.deleted.replace("{name}", name));
      goBackOr(router, "/products");
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        showError(t.ingredientHistory.deleteBlockedByRecipes);
        return;
      }
      console.error(error);
      showApiError(error, t.common.errors.requestFailed);
    }
  };

  const rangeLabels: Record<PriceRange, string> = {
    "1M": t.ingredientHistory.range1m,
    "3M": t.ingredientHistory.range3m,
    "1Y": t.ingredientHistory.range1y,
    ALL: t.ingredientHistory.rangeAll,
  };

  // One series per selection: dominant currency only, ascending by time.
  const series = useMemo(
    () => buildPriceSeries(prices ?? [], range),
    [prices, range],
  );
  const family = useMemo(() => dominantUnitFamily(series.points), [series]);
  const unitVisible =
    family !== null && unitSeriesVisible(series.points, family);
  const effectiveUnitMode = unitVisible && unitMode && family !== null;
  const chartPlan = useMemo(
    () => buildChartSlots(series, effectiveUnitMode, family ?? "mass"),
    [series, effectiveUnitMode, family],
  );

  // Store table: latest current observation per (store, pack, brand), stable
  // against range selection — it uses the ingredient-wide dominant currency.
  const tableCurrency = useMemo(() => dominantCurrency(prices ?? []), [prices]);
  const storeRows = useMemo(() => {
    const tableRows = currentPrices.filter(
      (row) => row.currency === tableCurrency,
    );
    return buildStoreComparisonRows(tableRows);
  }, [currentPrices, tableCurrency]);

  // Current rows logged in another currency are excluded from the table —
  // counted, never FX-converted (same honesty rule as the estimator).
  const storeExcludedCurrencies = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of currentPrices) {
      if (row.currency !== tableCurrency) {
        counts.set(row.currency, (counts.get(row.currency) ?? 0) + 1);
      }
    }
    return [...counts.entries()].map(([rowCurrency, count]) => ({
      currency: rowCurrency,
      count,
    }));
  }, [currentPrices, tableCurrency]);

  // Capture prefill: latest current observation captured in the preferred
  // currency — a foreign-currency prefill is skipped (never reinterpret).
  const captureInitial = useMemo(() => {
    if (!currency || currentPrices.length === 0) return undefined;
    const latest = currentPrices.find((row) => row.currency === currency);
    if (!latest) return undefined;
    return {
      supermarketId: latest.supermarketId,
      supermarketName: latest.supermarket?.name ?? null,
      priceMinor: latest.priceMinor,
      packQty: latest.packQty,
      packUnit: latest.packUnit,
      brand: latest.brand,
    };
  }, [currentPrices, currency]);

  const recentObservations = useMemo(
    () => latestObservations(prices ?? [], 20),
    [prices],
  );

  const handleLogPrice = async (input: PriceCaptureInput) => {
    try {
      await logPriceMutation.mutateAsync({
        ingredientId,
        observation: input,
      });
      showSuccess(t.shoppingList.priceLogged);
    } catch {
      // Reported by the global mutation toast (lib/queryClient.ts).
    }
  };

  const unitLabelFor = (unit: string | null): string =>
    unit ? ((t.units as Record<string, string>)[unit] ?? unit) : "";

  const unitPriceText = (
    unitPrice: { value: number; family: UnitFamily },
    currency: string,
  ): string =>
    t.ingredientHistory.unitPriceFormat
      .replace("{value}", formatMoney(unitPrice.value, currency, t.locale))
      .replace("{unit}", FAMILY_BASE_UNIT[unitPrice.family]);

  const packagingText = (price: IngredientPrice): string =>
    price.packQty != null && price.packUnit
      ? `${price.packQty}${unitLabelFor(price.packUnit)}`
      : "";

  const secondaryText = (parts: Array<string | null | undefined>): string =>
    parts.filter((part) => part).join(" · ");

  if (notFound) {
    return (
      <View style={styles.container}>
        <View style={styles.backRow}>
          <BackButton fallbackHref="/products" label={t.common.back} />
        </View>
        <Text style={styles.emptyText}>{t.ingredientHistory.notFound}</Text>
      </View>
    );
  }

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <View style={styles.backRow}>
          <BackButton fallbackHref="/products" label={t.common.back} />
        </View>
        <LoadingState label={t.common.loading} />
      </View>
    );
  }

  if (isError) {
    return (
      <View style={styles.container}>
        <View style={styles.backRow}>
          <BackButton fallbackHref="/products" label={t.common.back} />
        </View>
        <ErrorState
          message={t.common.errors.requestFailed}
          retryLabel={t.common.errors.retry}
          onRetry={() => void refetch()}
        />
      </View>
    );
  }

  const priceCount = prices?.length ?? 0;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <BackButton fallbackHref="/products" label={t.common.back} />
        <View style={styles.titleBlock}>
          <Text style={styles.title}>
            {ingredient?.name ?? t.common.ingredientFallback}
          </Text>
          <Text style={styles.subtitle}>
            {ingredient?.categoryRef?.name ??
              ingredient?.category ??
              t.common.uncategorized}
          </Text>
        </View>
      </View>

      <ProductStockButtons actions={stockActions} t={t} />

      {priceCount === 0 ? (
        <Text style={styles.emptyText}>{t.ingredientHistory.emptyAll}</Text>
      ) : null}

      {priceCount > 0 ? (
        <View style={styles.section}>
          <View style={styles.chipRow}>
            {/* Series toggle — only when the unit series shows honestly. */}
            {unitVisible && family ? (
              <>
                <Chip
                  label={t.ingredientHistory.absolutePrice}
                  active={!effectiveUnitMode}
                  onPress={() => setUnitMode(false)}
                />
                <Chip
                  label={t.ingredientHistory.unitPriceToggle}
                  active={effectiveUnitMode}
                  onPress={() => setUnitMode(true)}
                />
              </>
            ) : null}
          </View>

          <View style={styles.chipRow}>
            {PRICE_RANGES.map((option) => (
              <Chip
                key={option}
                label={rangeLabels[option]}
                active={range === option}
                onPress={() => setRange(option)}
              />
            ))}
          </View>

          <PriceHistoryChart
            plan={chartPlan}
            currency={chartPlan.currency}
            locale={t.locale}
            yAxisCaption={
              effectiveUnitMode && family
                ? t.ingredientHistory.unitAxisCaption.replace(
                    "{unit}",
                    FAMILY_BASE_UNIT[family],
                  )
                : undefined
            }
          />

          {series.points.length === 0 ? (
            <Text style={styles.noteText}>
              {t.ingredientHistory.emptyInRange}
            </Text>
          ) : null}
          {series.otherCurrencies.map((other) => (
            <Text key={other.currency} style={styles.noteText}>
              {t.ingredientHistory.otherCurrencies
                .replace("{count}", String(other.count))
                .replace("{currency}", other.currency)}
            </Text>
          ))}
        </View>
      ) : null}

      {storeRows.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            {t.ingredientHistory.storeComparison}
          </Text>
          {storeRows.map((row) => {
            const packText = packagingText(row.price);
            return (
              <View key={row.price.id} style={styles.storeRow}>
                <View style={styles.storeInfo}>
                  <Text style={styles.storeName}>
                    {row.price.supermarket?.name ?? "—"}
                  </Text>
                  <Text style={styles.secondary}>
                    {secondaryText([
                      row.price.brand,
                      packText,
                      t.ingredientHistory.seenSuffix.replace(
                        "{when}",
                        formatRelativeShort(row.price.observedAt, t.time),
                      ),
                    ])}
                  </Text>
                </View>
                <Text style={styles.storeValue}>
                  {row.unitPrice
                    ? unitPriceText(row.unitPrice, row.price.currency)
                    : formatMoney(
                        row.price.priceMinor,
                        row.price.currency,
                        t.locale,
                      )}
                </Text>
              </View>
            );
          })}
          {storeExcludedCurrencies.map((other) => (
            <Text key={other.currency} style={styles.noteText}>
              {t.ingredientHistory.otherCurrencies
                .replace("{count}", String(other.count))
                .replace("{currency}", other.currency)}
            </Text>
          ))}
        </View>
      ) : null}

      {recentObservations.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            {t.ingredientHistory.observationsTitle}
          </Text>
          {recentObservations.map((price) => {
            const promo = price.isPromo === true;
            return (
              <View key={price.id} style={styles.observationRow}>
                <View style={styles.storeInfo}>
                  <Text style={styles.storeName}>
                    {price.supermarket?.name ?? "—"}
                    {promo ? ` · ${t.ingredientHistory.promoTag}` : ""}
                  </Text>
                  <Text style={styles.secondary}>
                    {secondaryText([
                      price.brand,
                      packagingText(price),
                      t.ingredientHistory.seenSuffix.replace(
                        "{when}",
                        formatRelativeShort(price.observedAt, t.time),
                      ),
                    ])}
                  </Text>
                </View>
                <Text style={[styles.storeValue, promo && styles.promoValue]}>
                  {formatMoney(price.priceMinor, price.currency, t.locale)}
                </Text>
                <Pressable
                  onPress={() => setPriceToDelete(price)}
                  disabled={deletePriceMutation.isPending}
                  style={styles.rowAction}
                  accessibilityRole="button"
                  accessibilityLabel={t.ingredientHistory.deletePrice}
                >
                  <MaterialCommunityIcons
                    name="delete-outline"
                    size={size.icon}
                    color={color.inkMuted}
                  />
                </Pressable>
              </View>
            );
          })}
        </View>
      ) : null}

      {currency ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t.shoppingList.logPrice}</Text>
          <PriceCaptureEditor
            // The editor reads `initial` only on mount; remount when the
            // prefill arrives (/prices/current can answer after /prices).
            key={captureInitial ? JSON.stringify(captureInitial) : "empty"}
            t={t}
            currency={currency}
            initial={captureInitial}
            showStorePicker
            saving={logPriceMutation.isPending}
            onSave={handleLogPrice}
          />
        </View>
      ) : null}

      <Pressable
        onPress={() => setDeleteConfirmOpen(true)}
        style={styles.deleteButton}
        disabled={deleteIngredientMutation.isPending}
        accessibilityRole="button"
      >
        <Text style={styles.deleteButtonText}>
          {deleteIngredientMutation.isPending
            ? t.common.saving
            : t.ingredientHistory.deleteIngredient}
        </Text>
      </Pressable>

      <ConfirmDialog
        visible={deleteConfirmOpen}
        message={t.ingredientHistory.deleteConfirm.replace(
          "{name}",
          ingredient?.name ?? t.common.ingredientFallback,
        )}
        cancelLabel={t.common.cancel}
        confirmLabel={t.ingredientHistory.deleteConfirmAction}
        onCancel={() => setDeleteConfirmOpen(false)}
        onConfirm={() => void handleDelete()}
      />

      <ConfirmDialog
        visible={priceToDelete !== null}
        message={
          priceToDelete
            ? t.ingredientHistory.deletePriceConfirm
                .replace(
                  "{price}",
                  formatMoney(
                    priceToDelete.priceMinor,
                    priceToDelete.currency,
                    t.locale,
                  ),
                )
                .replace("{store}", priceToDelete.supermarket?.name ?? "—")
            : ""
        }
        cancelLabel={t.common.cancel}
        confirmLabel={t.ingredientHistory.deletePriceConfirmAction}
        onCancel={() => setPriceToDelete(null)}
        onConfirm={() => void handleDeletePrice()}
      />
    </ScrollView>
  );
}

type ChipProps = {
  label: string;
  active: boolean;
  onPress: () => void;
};

function Chip({ label, active, onPress }: ChipProps) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

const useStyles = makeStyles((color) => ({
  container: {
    flex: 1,
    backgroundColor: color.ground,
  },
  // Same outlined destructive button as the recipe detail page.
  deleteButton: {
    marginTop: space.sm,
    paddingVertical: space.md,
    borderRadius: radius.md,
    alignItems: "center",
    borderWidth: size.hairline,
    borderColor: color.controlBorder,
  },
  deleteButtonText: {
    ...text.button,
    color: color.ink,
  },
  content: {
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    paddingBottom: space.xl,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: color.ground,
    alignItems: "center",
    justifyContent: "center",
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space.sm,
    marginBottom: space.lg,
  },
  backRow: {
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
  },
  titleBlock: {
    flex: 1,
  },
  title: {
    ...text.title,
    color: color.ink,
  },
  subtitle: {
    ...text.caption,
    color: color.inkMuted,
    marginTop: space.xs,
  },
  emptyText: {
    ...text.caption,
    color: color.inkMuted,
    marginBottom: space.md,
  },
  section: {
    marginBottom: space.lg,
  },
  sectionTitle: {
    ...text.heading,
    color: color.ink,
    marginBottom: space.sm,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
    marginBottom: space.sm,
  },
  chip: {
    borderRadius: radius.sm,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    backgroundColor: color.ground,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  chipActive: {
    backgroundColor: color.fill,
    borderColor: color.fill,
  },
  chipText: {
    ...text.label,
    color: color.inkMuted,
  },
  chipTextActive: {
    color: color.onFill,
  },
  noteText: {
    ...text.caption,
    color: color.inkMuted,
    marginTop: space.sm,
  },
  storeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: space.sm,
    borderBottomWidth: size.hairline,
    borderBottomColor: color.line,
  },
  storeInfo: {
    flex: 1,
    marginRight: space.md,
  },
  storeName: {
    ...text.label,
    color: color.ink,
  },
  secondary: {
    ...text.caption,
    color: color.inkMuted,
    marginTop: 2,
  },
  storeValue: {
    ...text.label,
    color: color.ink,
  },
  promoValue: {
    color: color.ink,
  },
  observationRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: space.sm,
    borderBottomWidth: size.hairline,
    borderBottomColor: color.line,
  },
  rowAction: {
    width: size.touch,
    height: size.touch,
    marginVertical: -10,
    alignItems: "center",
    justifyContent: "center",
  },
}));
