import { ScrollView, StyleSheet, View } from "react-native";
import { Card, Text } from "react-native-paper";

type Props = { title: string; subtitle: string };

export function MockScreen({ title, subtitle }: Props) {
  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Card mode="elevated" style={styles.card}>
        <Card.Title title={title} titleStyle={styles.cardTitle} />
        <Card.Content>
          <Text variant="bodyLarge" style={styles.body}>
            {subtitle}
          </Text>
        </Card.Content>
      </Card>
      <View style={styles.hint}>
        <Text variant="labelMedium" style={styles.hintText}>
          Contenido de ejemplo para validar navegación y diseño antes de enlazar con
          Firestore.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#f3f4f6" },
  content: {
    padding: 16,
    paddingBottom: 32,
    gap: 12,
  },
  card: { borderRadius: 12 },
  cardTitle: { fontWeight: "700" },
  body: { color: "#374151", lineHeight: 22 },
  hint: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#e5e7eb",
  },
  hintText: { color: "#4b5563" },
});
