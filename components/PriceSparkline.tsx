import { StyleSheet, View } from "react-native";
import { LineChart } from "react-native-gifted-charts";

import type { IngredientPrice } from "../apis/ingredients";
import {
  buildChartSlots,
  buildPriceSeries,
  latestObservations,
} from "../lib/priceHistory";
import { colors } from "../theme/colors";

type PriceSparklineProps = {
  observations: IngredientPrice[];
};

const PROMO_DOT_SIZE = 7;
const MAX_POINTS = 20;

const PromoDot = () => (
  <View
    style={[
      styles.promoDot,
      { width: PROMO_DOT_SIZE, height: PROMO_DOT_SIZE },
    ]}
  />
);

const renderPromoDot = () => <PromoDot />;

// Miniature absolute-price trend for an ingredient card: the most recent
// observations only, dominant currency, promo prices as hollow markers out of
// the trend — the same rules as the full chart, just without axes.
export default function PriceSparkline({ observations }: PriceSparklineProps) {
  // Card grids can't afford a full history per row; cap the points.
  const series = buildPriceSeries(
    latestObservations(observations, MAX_POINTS),
    "ALL",
  );

  if (series.points.length < 2) {
    return null;
  }

  const plan = buildChartSlots(series, false, "mass");
  const dataSet = [];

  if (plan.hasTrend) {
    dataSet.push({
      data: plan.slots.map((slot) => ({
        value: slot.value,
        hideDataPoint: slot.promoValue === null ? undefined : true,
      })),
      stepChart: true,
      color: colors.vividOrange,
      thickness: 2,
      hideDataPoints: true,
    });
  }

  if (plan.slots.some((slot) => slot.promoValue !== null)) {
    dataSet.push({
      data: plan.slots.map((slot) => ({
        value: slot.promoValue ?? 0,
        hideDataPoint: slot.promoValue === null ? true : undefined,
        dataPointWidth: PROMO_DOT_SIZE,
        dataPointHeight: PROMO_DOT_SIZE,
        customDataPoint: slot.promoValue === null ? undefined : renderPromoDot,
      })),
      stepChart: true,
      thickness: 0,
      color: "transparent",
      hideDataPoints: false,
    });
  }

  if (dataSet.length === 0) {
    return null;
  }

  return (
    <View style={styles.sparkline}>
      <LineChart
        adjustToWidth
        height={30}
        noOfSections={1}
        hideYAxisText
        hideRules
        yAxisThickness={0}
        xAxisThickness={0}
        initialSpacing={0}
        endSpacing={0}
        thickness={2}
        data={[]}
        dataSet={dataSet}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  sparkline: {
    flex: 1,
  },
  promoDot: {
    borderRadius: PROMO_DOT_SIZE / 2,
    borderWidth: 1.5,
    borderColor: colors.vividOrange,
    backgroundColor: colors.white,
  },
});
