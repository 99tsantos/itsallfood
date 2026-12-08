import { Text, View } from "react-native";
import { LineChart } from "react-native-gifted-charts";
import { formatMoney } from "../lib/money";
import type { ChartSeriesPlan } from "../lib/priceHistory";
import { makeStyles, useTheme } from "../theme/ThemeProvider";
import { size, text } from "../theme/tokens";

type PriceHistoryChartProps = {
  plan: ChartSeriesPlan;
  currency: string;
  // App-language locale for the x-axis dates.
  locale: string;
  /** Says what the y-axis measures when it isn't the pack price, e.g. "Price per kg". */
  yAxisCaption?: string;
};

const TREND_DOT_RADIUS = 3;
const PROMO_DOT_SIZE = 11;

// Promo observations render as hollow markers (see lib/priceHistory.ts for
// why they live in a separate dataset: their prices must never become
// vertices of the headline trend line).
function PromoDot() {
  const styles = useStyles();
  return (
    <View
      style={[
        styles.promoDot,
        { width: PROMO_DOT_SIZE, height: PROMO_DOT_SIZE },
      ]}
    />
  );
}

const renderPromoDot = () => <PromoDot />;

// Price history step chart: one dot per observation, step lines between
// them, no interpolation or smoothing. Values stay in minor units; y-axis
// labels format at the edge with the series currency.
export default function PriceHistoryChart({
  plan,
  currency,
  locale,
  yAxisCaption,
}: PriceHistoryChartProps) {
  const styles = useStyles();
  const { color } = useTheme();
  const slots = plan.slots;

  if (slots.length === 0) {
    return null;
  }

  const hasMultipleYears =
    new Set(slots.map((slot) => new Date(slot.observedAt).getFullYear())).size >
    1;
  const dateFormatter = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "numeric",
    ...(hasMultipleYears ? { year: "2-digit" as const } : {}),
  });
  const xAxisLabelTexts = slots.map((slot) =>
    dateFormatter.format(new Date(slot.observedAt)),
  );
  const rotateLabels = slots.length > 6;

  const dataSet = [];

  if (plan.hasTrend) {
    // Flat continuation over excluded slots: `hideDataPoint` suppresses the
    // dot there while the step line stays at the carried-over price.
    dataSet.push({
      data: slots.map((slot) => ({
        value: slot.value,
        hideDataPoint: slot.promoValue === null ? undefined : true,
      })),
      stepChart: true,
      color: color.ink,
      thickness: 2,
      dataPointsColor: color.ink,
      dataPointsRadius: TREND_DOT_RADIUS,
      dataPointsHeight: TREND_DOT_RADIUS * 2,
      dataPointsWidth: TREND_DOT_RADIUS * 2,
      startIndex: 0,
      endIndex: slots.length - 1,
    });
  }

  if (slots.some((slot) => slot.promoValue !== null)) {
    dataSet.push({
      data: slots.map((slot) => ({
        value: slot.promoValue ?? 0,
        hideDataPoint: slot.promoValue === null ? true : undefined,
        dataPointWidth: PROMO_DOT_SIZE,
        dataPointHeight: PROMO_DOT_SIZE,
        customDataPoint: slot.promoValue === null ? undefined : renderPromoDot,
      })),
      stepChart: true,
      // The promo dataset draws no line: a zero thickness falls back to the
      // chart thickness, so an invisible stroke color is the real silencer.
      thickness: 0,
      color: "transparent",
      hideDataPoints: false,
    });
  }

  if (dataSet.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      {yAxisCaption ? (
        <Text style={styles.yAxisText}>{yAxisCaption}</Text>
      ) : null}
      <LineChart
        adjustToWidth
        height={220}
        noOfSections={3}
        yAxisLabelWidth={44}
        yAxisTextStyle={styles.yAxisText}
        rulesColor={color.line}
        yAxisColor={color.line}
        formatYLabel={(label) =>
          formatMoney(Math.round(Number(label)), currency, locale)
        }
        xAxisThickness={0}
        xAxisLabelTexts={xAxisLabelTexts}
        xAxisLabelTextStyle={styles.xAxisText}
        rotateLabel={rotateLabels}
        xAxisLabelsHeight={rotateLabels ? 40 : 24}
        labelsExtraHeight={rotateLabels ? 16 : 8}
        initialSpacing={24}
        endSpacing={24}
        thickness={2}
        data={[]}
        dataSet={dataSet}
      />
    </View>
  );
}

const useStyles = makeStyles((color) => ({
  container: {},
  yAxisText: {
    ...text.caption,
    color: color.inkMuted,
  },
  xAxisText: {
    ...text.caption,
    color: color.inkMuted,
    textAlign: "center",
  },
  promoDot: {
    borderRadius: PROMO_DOT_SIZE / 2,
    borderWidth: size.border,
    borderColor: color.ink,
    backgroundColor: color.ground,
  },
}));
