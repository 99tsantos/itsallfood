import { StyleSheet, Text, View } from "react-native";

import { type TranslationDictionary } from "../i18n";
import { colors } from "../theme/colors";

export default function PantryScreen({ t }: { t: TranslationDictionary }) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t.screenTitles.pantry}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.offWhite,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: colors.darkNavy,
  },
});
