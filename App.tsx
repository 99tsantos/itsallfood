import { StatusBar } from "expo-status-bar";
import { ScrollView, StyleSheet, Text, View } from "react-native";

export default function App() {
  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>Expo</Text>
        </View>

        <Text style={styles.title}>ItsAllFood</Text>
        <Text style={styles.subtitle}>Fresh React Native app shell</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Current stack</Text>
          <Text style={styles.cardText}>• React Native + Expo</Text>
          <Text style={styles.cardText}>• TypeScript app entry</Text>
          <Text style={styles.cardText}>• Backend remains separate</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f7f7f2",
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 24,
  },
  badge: {
    alignSelf: "flex-start",
    backgroundColor: "#1b5e20",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 18,
  },
  badgeText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  title: {
    fontSize: 36,
    fontWeight: "800",
    color: "#1d1d1d",
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 16,
    color: "#5b5b5b",
    marginBottom: 24,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1d1d1d",
    marginBottom: 12,
  },
  cardText: {
    fontSize: 14,
    color: "#353535",
    lineHeight: 24,
  },
});
