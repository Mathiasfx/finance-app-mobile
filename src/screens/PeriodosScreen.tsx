import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  View,
} from "react-native";
import {
  Button,
  Card,
  FAB,
  Portal,
  Dialog,
  IconButton,
  Text,
  TextInput,
} from "react-native-paper";
import dayjs from "dayjs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../context/AuthContext";
import {
  listAllPeriods,
  createPeriod,
  updatePeriod,
  deletePeriod,
} from "../services/finanzas";
import {
  formatCurrency,
  dayjsToFirebaseTimestamp,
  convertFirebaseTimestamp,
} from "../lib/format";
import type { Finanzas } from "../types/models";

interface Row {
  id: string;
  data: Partial<Finanzas>;
}

export function PeriodosScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [yearMonth, setYearMonth] = useState("");
  const [ingresos, setIngresos] = useState("");
  const [extras, setExtras] = useState("");
  const [inversiones, setInversiones] = useState("");
  const [fechaCobro, setFechaCobro] = useState("");

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const r = await listAllPeriods(user.uid);
      const sorted = [...r].sort((a, b) => a.id.localeCompare(b.id));
      setRows(
        sorted.map((x) => ({
          id: x.id,
          data: x.data,
        }))
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const parseN = (s: string) => {
    const t = s.replace(/[^0-9.,]/g, "").replace(",", ".");
    if (t === "") return 0;
    const n = Number(t);
    return Number.isFinite(n) ? n : 0;
  };

  const openCreate = () => {
    setEditId(null);
    setYearMonth(dayjs().format("YYYY-MM"));
    setIngresos("0");
    setExtras("0");
    setInversiones("0");
    setFechaCobro("");
    setOpen(true);
  };

  const openEdit = (row: Row) => {
    setEditId(row.id);
    setYearMonth(row.id);
    setIngresos(String(row.data.ingresos ?? 0));
    setExtras(String(row.data.ingresosExtras ?? 0));
    setInversiones(String(row.data.inversiones ?? 0));
    const fc = row.data.fechaCobro
      ? convertFirebaseTimestamp(row.data.fechaCobro)
      : null;
    setFechaCobro(
      fc instanceof Date && dayjs(fc).isValid()
        ? dayjs(fc).format("YYYY-MM-DD")
        : typeof fc === "string" && dayjs(fc).isValid()
          ? dayjs(fc).format("YYYY-MM-DD")
          : ""
    );
    setOpen(true);
  };

  const save = async () => {
    if (!user || !yearMonth.match(/^\d{4}-\d{2}$/)) {
      Alert.alert("Usá el formato YYYY-MM para el período");
      return;
    }
    const fc = fechaCobro.trim()
      ? dayjs(fechaCobro.trim())
      : null;
    const payload = {
      ingresos: parseN(ingresos),
      ingresosExtras: parseN(extras),
      inversiones: parseN(inversiones),
      fechaCobro: dayjsToFirebaseTimestamp(fc),
    };
    try {
      if (editId == null) {
        await createPeriod(user.uid, yearMonth, payload);
      } else {
        await updatePeriod(user.uid, editId, payload);
      }
      setOpen(false);
      await load();
    } catch (e) {
      Alert.alert(
        "Error",
        e instanceof Error ? e.message : "No se pudo guardar"
      );
    }
  };

  const remove = (id: string) => {
    if (!user) return;
    Alert.alert("Eliminar período", `¿Borrar ${id}?`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: async () => {
          try {
            await deletePeriod(user.uid, id);
            await load();
          } catch (e) {
            Alert.alert(
              "Error",
              e instanceof Error ? e.message : "No se pudo eliminar"
            );
          }
        },
      },
    ]);
  };

  return (
    <View style={[styles.root, { paddingBottom: insets.bottom + 72 }]}>
      <FlatList
        data={rows}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load();
            }}
          />
        }
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          loading ? (
            <Text style={styles.muted}>Cargando…</Text>
          ) : (
            <Text style={styles.muted}>No hay períodos.</Text>
          )
        }
        renderItem={({ item }) => (
          <Card mode="elevated" style={styles.card}>
            <Card.Title
              title={item.id}
              subtitle={`Ingresos: ${formatCurrency(
                Number(item.data.ingresos ?? 0)
              )}`}
              right={() => (
                <View style={styles.actions}>
                  <IconButton icon="pencil" onPress={() => openEdit(item)} />
                  <IconButton
                    icon="delete"
                    iconColor="#b91c1c"
                    onPress={() => remove(item.id)}
                  />
                </View>
              )}
            />
          </Card>
        )}
      />
      <FAB
        icon="plus"
        style={[styles.fab, { bottom: Math.max(insets.bottom, 12) + 8 }]}
        onPress={openCreate}
        buttonColor="#111827"
      />

      <Portal>
        <Dialog visible={open} onDismiss={() => setOpen(false)}>
          <Dialog.Title>
            {editId ? "Editar período" : "Nuevo período"}
          </Dialog.Title>
          <Dialog.Content>
            <TextInput
              label="ID período (YYYY-MM)"
              mode="outlined"
              value={yearMonth}
              onChangeText={setYearMonth}
              disabled={editId != null}
              style={styles.field}
            />
            <TextInput
              label="Ingresos"
              mode="outlined"
              value={ingresos}
              onChangeText={setIngresos}
              keyboardType="decimal-pad"
              style={styles.field}
            />
            <TextInput
              label="Ingresos extras"
              mode="outlined"
              value={extras}
              onChangeText={setExtras}
              keyboardType="decimal-pad"
              style={styles.field}
            />
            <TextInput
              label="Inversiones"
              mode="outlined"
              value={inversiones}
              onChangeText={setInversiones}
              keyboardType="decimal-pad"
              style={styles.field}
            />
            <TextInput
              label="Fecha cobro (YYYY-MM-DD)"
              mode="outlined"
              value={fechaCobro}
              onChangeText={setFechaCobro}
              style={styles.field}
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setOpen(false)}>Cancelar</Button>
            <Button mode="contained" onPress={() => void save()}>
              Guardar
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#f3f4f6" },
  list: { padding: 12, gap: 8 },
  card: { borderRadius: 12, marginBottom: 6 },
  actions: { flexDirection: "row" },
  muted: { textAlign: "center", color: "#6b7280", padding: 16 },
  fab: { position: "absolute", right: 16 },
  field: { marginBottom: 8 },
});
