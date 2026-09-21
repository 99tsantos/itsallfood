import { StyleSheet, Text, View } from "react-native";

import { colors } from "../theme/colors";

export default function PantryScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Pantry</Text>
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
