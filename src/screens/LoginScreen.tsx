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
  Divider,
  Text,
  TextInput,
  Surface,
  HelperText,
} from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../context/AuthContext";

export function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { login, register, loginWithGoogle } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError("Completá email y contraseña.");
      return;
    }
    setSubmitting(true);
    try {
      if (isRegister) {
        await register(email, password, displayName.trim() || undefined);
      } else {
        await login(email, password);
      }
    } catch (e: unknown) {
      const msg =
        e && typeof e === "object" && "message" in e
          ? String((e as { message: unknown }).message)
          : "No se pudo completar la operación.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const onGoogle = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await loginWithGoogle();
    } catch (e: unknown) {
      const msg =
        e && typeof e === "object" && "message" in e
          ? String((e as { message: unknown }).message)
          : "No se pudo iniciar sesión con Google.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { paddingTop: insets.top }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <Text variant="headlineMedium" style={styles.brand}>
          Gestor financiero
        </Text>
        <Text variant="bodyMedium" style={styles.tagline}>
          Email y contraseña o Google (Firebase Auth).
        </Text>

        <Surface style={styles.card} elevation={2}>
          <Text variant="titleMedium" style={styles.modeTitle}>
            {isRegister ? "Crear cuenta" : "Iniciar sesión"}
          </Text>
          {isRegister ? (
            <TextInput
              label="Nombre (opcional)"
              mode="outlined"
              value={displayName}
              onChangeText={setDisplayName}
              style={styles.field}
            />
          ) : null}
          <TextInput
            label="Email"
            mode="outlined"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            value={email}
            onChangeText={setEmail}
            style={styles.field}
          />
          <TextInput
            label="Contraseña"
            mode="outlined"
            secureTextEntry
            autoCapitalize="none"
            autoComplete="password"
            value={password}
            onChangeText={setPassword}
            style={styles.field}
          />
          {error ? (
            <HelperText type="error" visible padding="none">
              {error}
            </HelperText>
          ) : null}
          <Button
            mode="contained"
            onPress={submit}
            loading={submitting}
            disabled={submitting}
            style={styles.primaryBtn}
            buttonColor="#111827"
          >
            {isRegister ? "Registrarse" : "Entrar"}
          </Button>
          <Divider style={styles.divider} />
          <Button
            mode="outlined"
            icon="google"
            onPress={() => void onGoogle()}
            disabled={submitting}
            style={styles.googleBtn}
          >
            Continuar con Google
          </Button>
          <Divider style={styles.divider} />
          <View style={styles.switchRow}>
            <Text variant="bodySmall" style={{ color: "#6b7280" }}>
              {isRegister ? "¿Ya tenés cuenta?" : "¿No tenés cuenta?"}
            </Text>
            <Button
              mode="text"
              compact
              onPress={() => {
                setError(null);
                setIsRegister(!isRegister);
              }}
              textColor="#111827"
            >
              {isRegister ? "Iniciar sesión" : "Registrarse"}
            </Button>
          </View>
        </Surface>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: "#f3f4f6" },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 32,
    paddingTop: 24,
    gap: 12,
  },
  brand: { fontWeight: "800", color: "#111827" },
  tagline: { color: "#4b5563", marginBottom: 8 },
  card: {
    borderRadius: 16,
    padding: 18,
    backgroundColor: "#ffffff",
    marginTop: 8,
  },
  modeTitle: { marginBottom: 12, fontWeight: "700" },
  field: { marginBottom: 8 },
  primaryBtn: { marginTop: 8 },
  googleBtn: { marginTop: 4 },
  divider: { marginVertical: 12 },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
  },
});
