import { Fragment, type ReactNode } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { colors } from "../theme/colors";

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
  return (
    <View style={styles.listContainer}>
      <Text style={styles.sectionTitle}>{title}</Text>

      {loading ? (
        <View style={styles.emptyState}>
          <ActivityIndicator size="small" color={colors.vividOrange} />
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
            <Fragment key={item.id}>{renderItem(item)}</Fragment>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  listContainer: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    padding: 14,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.darkNavy,
    marginBottom: 12,
  },
  listContent: {
    gap: 10,
    paddingBottom: 8,
  },
  emptyState: {
    paddingVertical: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    fontSize: 14,
    color: colors.mutedGray,
  },
});
