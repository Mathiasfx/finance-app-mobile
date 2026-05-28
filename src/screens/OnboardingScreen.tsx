import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import {
  Button,
  Card,
  ProgressBar,
  Text,
  TextInput,
} from "react-native-paper";
import dayjs from "dayjs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../context/AuthContext";
import { createPeriod } from "../services/finanzas";
import { dayjsToFirebaseTimestamp } from "../lib/format";

const STEPS = ["Bienvenido/a", "Tu primer período", "Listo"];

export function OnboardingScreen({ onComplete }: { onComplete: () => void }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [ingresos, setIngresos] = useState("");
  const [ingresosExtras, setIngresosExtras] = useState("");
  const [inversiones, setInversiones] = useState("");
  const [fechaCobro, setFechaCobro] = useState("");

  const parseNum = (s: string) => {
    const t = s.replace(/[^0-9.,]/g, "").replace(",", ".");
    if (t === "") return 0;
    const n = Number(t);
    return Number.isFinite(n) ? n : 0;
  };

  const crearPeriodo = async () => {
    if (!user) return;
    const ing = parseNum(ingresos);
    if (ing <= 0) {
      setError("Ingresá un monto de ingresos mensuales mayor a 0.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const currentMonth = dayjs().format("YYYY-MM");
      const fc = fechaCobro.trim()
        ? dayjs(fechaCobro.trim())
        : null;
      await createPeriod(user.uid, currentMonth, {
        ingresos: ing,
        ingresosExtras: parseNum(ingresosExtras),
        inversiones: parseNum(inversiones),
        fechaCobro: dayjsToFirebaseTimestamp(fc),
      });
      setStep(2);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "No se pudo crear el período."
      );
    } finally {
      setLoading(false);
    }
  };

  const progress = (step + 1) / STEPS.length;

  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: insets.top }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text variant="headlineSmall" style={styles.title}>
          Configuración inicial
        </Text>
        <ProgressBar progress={progress} style={styles.progress} />
        <Text variant="labelLarge" style={styles.stepLabel}>
          Paso {step + 1} de {STEPS.length}: {STEPS[step]}
        </Text>

        {step === 0 ? (
          <Card mode="elevated" style={styles.card}>
            <Card.Content>
              <Text variant="titleMedium" style={styles.cardTitle}>
                ¡Bienvenido/a!
              </Text>
              <Text variant="bodyMedium" style={styles.body}>
                Esta app organiza tus finanzas por meses (períodos). Los gastos
                fijos se copian automáticamente; los variables los cargás
                cuando los hagas.
              </Text>
              <Button
                mode="contained"
                onPress={() => setStep(1)}
                style={styles.btn}
                buttonColor="#111827"
              >
                Comenzar
              </Button>
            </Card.Content>
          </Card>
        ) : null}

        {step === 1 ? (
          <Card mode="elevated" style={styles.card}>
            <Card.Content>
              <Text variant="titleMedium" style={styles.cardTitle}>
                {dayjs().format("MMMM YYYY")}
              </Text>
              <Text variant="bodySmall" style={styles.hint}>
                Los ingresos mensuales son obligatorios; el resto es opcional.
              </Text>
              <TextInput
                label="Ingresos mensuales *"
                mode="outlined"
                value={ingresos}
                onChangeText={setIngresos}
                keyboardType="decimal-pad"
                style={styles.field}
              />
              <TextInput
                label="Ingresos extras"
                mode="outlined"
                value={ingresosExtras}
                onChangeText={setIngresosExtras}
                keyboardType="decimal-pad"
                style={styles.field}
              />
              <TextInput
                label="Inversiones / ahorros"
                mode="outlined"
                value={inversiones}
                onChangeText={setInversiones}
                keyboardType="decimal-pad"
                style={styles.field}
              />
              <TextInput
                label="Próximo cobro (YYYY-MM-DD, opcional)"
                mode="outlined"
                value={fechaCobro}
                onChangeText={setFechaCobro}
                placeholder={dayjs().format("YYYY-MM-DD")}
                style={styles.field}
              />
              {error ? (
                <Text style={styles.errText}>{error}</Text>
              ) : null}
              <View style={styles.row}>
                <Button onPress={() => setStep(0)} compact>
                  Atrás
                </Button>
                <Button
                  mode="contained"
                  onPress={() => void crearPeriodo()}
                  loading={loading}
                  disabled={loading}
                  buttonColor="#15803d"
                >
                  Crear período
                </Button>
              </View>
            </Card.Content>
          </Card>
        ) : null}

        {step === 2 ? (
          <Card mode="elevated" style={styles.card}>
            <Card.Content>
              <Text variant="titleMedium" style={styles.cardTitle}>
                ¡Listo!
              </Text>
              <Text variant="bodyMedium" style={styles.body}>
                Ya podés cargar gastos fijos, categorías y gastos variables desde
                el menú.
              </Text>
              <Button
                mode="contained"
                onPress={onComplete}
                style={styles.btn}
                buttonColor="#111827"
              >
                Entendido
              </Button>
            </Card.Content>
          </Card>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#f3f4f6" },
  scroll: { padding: 20, paddingBottom: 40 },
  title: { fontWeight: "800", color: "#111827", marginBottom: 12 },
  progress: { height: 6, borderRadius: 3, marginBottom: 8 },
  stepLabel: { marginBottom: 16, color: "#4b5563" },
  card: { borderRadius: 14 },
  cardTitle: { fontWeight: "700", marginBottom: 8 },
  body: { color: "#374151", marginBottom: 12 },
  hint: { color: "#6b7280", marginBottom: 8 },
  field: { marginBottom: 10 },
  btn: { marginTop: 8 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
  },
  errText: { color: "#b91c1c", marginBottom: 8 },
});
