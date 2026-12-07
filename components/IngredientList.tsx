import type { ReactNode } from "react";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";

import { makeStyles, useTheme } from "../theme/ThemeProvider";
import { fontFamily, size, space, text } from "../theme/tokens";

type IngredientListProps<T extends { id: string }> = {
  title: string;
  items: T[];
  loading: boolean;
  emptyText: string;
  renderItem: (item: T) => ReactNode;
};

export default function IngredientList<T extends { id: string }>({
  title,
  items,
  loading,
  emptyText,
  renderItem,
}: IngredientListProps<T>) {
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <View style={styles.listContainer}>
      <Text style={styles.sectionTitle}>{title}</Text>

      {loading ? (
        <View style={styles.emptyState}>
          <ActivityIndicator size="small" color={color.ink} />
        </View>
      ) : items.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>{emptyText}</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        >
          {items.map((item) => (
            <View key={item.id} style={styles.row}>
              {renderItem(item)}
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const useStyles = makeStyles((color) => ({
  listContainer: {
    flex: 1,
  },
  sectionTitle: {
    ...text.heading,
    color: color.ink,
    marginBottom: space.xs,
  },
  listContent: {
    paddingBottom: space.sm,
  },
  row: {
    borderBottomWidth: size.hairline,
    borderBottomColor: color.line,
    paddingVertical: space.xs,
  },
  emptyState: {
    paddingVertical: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    fontSize: 14,
    color: color.inkMuted,
    fontFamily: fontFamily.regular,
  },
}));
