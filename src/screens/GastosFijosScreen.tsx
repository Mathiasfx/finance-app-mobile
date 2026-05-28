import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import {
  Button,
  Card,
  FAB,
  Menu,
  Portal,
  Dialog,
  IconButton,
  SegmentedButtons,
  Switch,
  Text,
  TextInput,
} from "react-native-paper";
import dayjs from "dayjs";
import { Timestamp } from "firebase/firestore";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../context/AuthContext";
import { CategoryIcon } from "../components/CategoryIcon";
import { convertFirebaseTimestamp, formatCurrency } from "../lib/format";
import {
  getCategories,
  type CategoriaDoc,
} from "../services/categorias";
import {
  getFinancialData,
  addGastoFijo,
  updateGastoFijo,
  updateGastoFijoPagado,
  deleteGastoFijo,
  getLatestFinancialPeriod,
  listAllPeriods,
} from "../services/finanzas";
import type { Finanzas, GastoFijo } from "../types/models";

type Tab = "pendientes" | "pagados";

function parseDateForFirestore(s: string): Timestamp | undefined {
  const d = dayjs(s.trim());
  if (!s.trim() || !d.isValid()) return undefined;
  return Timestamp.fromDate(d.toDate());
}

export function GastosFijosScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [periodo, setPeriodo] = useState("");
  const [periodoIds, setPeriodoIds] = useState<string[]>([]);
  const [finanzas, setFinanzas] = useState<Finanzas | null>(null);
  const [cats, setCats] = useState<CategoriaDoc[]>([]);
  const [tab, setTab] = useState<Tab>("pendientes");
  const [busqueda, setBusqueda] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [descOriginal, setDescOriginal] = useState<string | null>(null);
  const [desc, setDesc] = useState("");
  const [monto, setMonto] = useState("");
  const [fechaVen, setFechaVen] = useState(dayjs().format("YYYY-MM-DD"));
  const [catId, setCatId] = useState("");
  const [periodMenu, setPeriodMenu] = useState(false);
  const [catMenu, setCatMenu] = useState(false);

  const loadMeta = useCallback(async () => {
    if (!user) return;
    const all = await listAllPeriods(user.uid);
    const ids = all.map((p) => p.id).sort();
    setPeriodoIds(ids);
    const latest = await getLatestFinancialPeriod(user.uid);
    setPeriodo((prev) => (prev && ids.includes(prev) ? prev : latest));
    const c = await getCategories(user.uid);
    setCats(c);
    setCatId((prev) =>
      prev && c.some((x) => x.id === prev) ? prev : c[0]?.id ?? ""
    );
  }, [user]);

  const loadFinanzas = useCallback(async () => {
    if (!user || !periodo) return;
    setLoading(true);
    try {
      const data = await getFinancialData(user.uid, periodo);
      setFinanzas(data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, periodo]);

  useEffect(() => {
    void loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    void loadFinanzas();
  }, [loadFinanzas]);

  const entradas = useMemo(() => {
    const g = finanzas?.gastosFijos ?? {};
    return Object.entries(g).filter(([nombre]) =>
      nombre.toLowerCase().includes(busqueda.toLowerCase())
    );
  }, [finanzas, busqueda]);

  const filtradas = useMemo(() => {
    return entradas.filter(([, v]) =>
      tab === "pendientes" ? !v.pagado : v.pagado
    );
  }, [entradas, tab]);

  const catRef = (id: string) => {
    const c = cats.find((x) => x.id === id);
    return c
      ? { id: c.id, nombre: c.nombre, icono: c.icono }
      : { id: "", nombre: "", icono: "ShoppingCart" };
  };

  const openNew = () => {
    setDescOriginal(null);
    setDesc("");
    setMonto("");
    setFechaVen(dayjs().format("YYYY-MM-DD"));
    setCatId(cats[0]?.id ?? "");
    setDialogOpen(true);
  };

  const openEdit = (key: string, g: GastoFijo) => {
    setDescOriginal(key);
    setDesc(g.descripcion ?? key);
    setMonto(String(g.monto));
    const fv = g.fechaVencimiento;
    let fd = dayjs();
    if (fv) {
      const conv = convertFirebaseTimestamp(fv);
      if (conv instanceof Date) fd = dayjs(conv);
      else if (typeof conv === "string") fd = dayjs(conv);
    }
    setFechaVen(fd.format("YYYY-MM-DD"));
    setCatId(g.categoria?.id ?? cats[0]?.id ?? "");
    setDialogOpen(true);
  };

  const save = async () => {
    if (!user || !periodo || !desc.trim()) return;
    const m = Number(monto);
    if (!Number.isFinite(m)) {
      Alert.alert("Revisá el monto");
      return;
    }
    const categoria = catRef(catId);
    const base: GastoFijo = {
      descripcion: desc.trim(),
      monto: m,
      pagado: false,
      categoria,
      fechaVencimiento: parseDateForFirestore(fechaVen),
    };

    let ok = false;
    if (descOriginal != null && descOriginal !== desc.trim()) {
      await deleteGastoFijo(user.uid, periodo, descOriginal);
      ok = await addGastoFijo(user.uid, periodo, {
        ...base,
        pagado: false,
      });
    } else if (descOriginal != null) {
      ok = await updateGastoFijo(user.uid, periodo, {
        ...base,
        pagado:
          finanzas?.gastosFijos?.[descOriginal]?.pagado ?? false,
      });
    } else {
      ok = await addGastoFijo(user.uid, periodo, base);
    }

    if (ok) {
      setDialogOpen(false);
      await loadFinanzas();
    } else {
      Alert.alert("No se pudo guardar el gasto fijo");
    }
  };

  const togglePagado = async (key: string, value: boolean) => {
    if (!user || !periodo) return;
    const ok = await updateGastoFijoPagado(user.uid, periodo, key, value);
    if (ok) await loadFinanzas();
  };

  const eliminar = (key: string) => {
    if (!user || !periodo) return;
    Alert.alert("Eliminar", `¿Eliminar "${key}"?`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: async () => {
          const ok = await deleteGastoFijo(user.uid, periodo, key);
          if (ok) await loadFinanzas();
        },
      },
    ]);
  };

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: insets.bottom + 88 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadMeta().then(() => loadFinanzas());
            }}
          />
        }
      >
        <View style={styles.headerRow}>
          <Text variant="titleLarge" style={styles.title}>
            Gastos fijos
          </Text>
          <Menu
            visible={periodMenu}
            onDismiss={() => setPeriodMenu(false)}
            anchor={
              <Button mode="outlined" onPress={() => setPeriodMenu(true)}>
                {periodo || "—"}
              </Button>
            }
          >
            {periodoIds.map((p) => (
              <Menu.Item
                key={p}
                title={p}
                onPress={() => {
                  setPeriodo(p);
                  setPeriodMenu(false);
                }}
              />
            ))}
            <Menu.Item
              onPress={() => {
                setPeriodMenu(false);
                void loadMeta();
              }}
              title="Recargar lista"
            />
          </Menu>
        </View>

        <TextInput
          mode="outlined"
          placeholder="Buscar…"
          value={busqueda}
          onChangeText={setBusqueda}
          style={styles.search}
        />

        <SegmentedButtons
          value={tab}
          onValueChange={(v) => setTab(v as Tab)}
          buttons={[
            { value: "pendientes", label: "Pendientes" },
            { value: "pagados", label: "Pagados" },
          ]}
          style={{ marginBottom: 12 }}
        />

        {loading ? (
          <Text>Cargando…</Text>
        ) : filtradas.length === 0 ? (
          <Text style={styles.muted}>No hay ítems en esta pestaña.</Text>
        ) : (
          filtradas.map(([key, g]) => (
            <Card key={key} mode="elevated" style={styles.card}>
              <Card.Title
                title={key}
                subtitle={formatCurrency(g.monto)}
                right={() => (
                  <View style={styles.rowIcon}>
                    <Switch
                      value={g.pagado}
                      onValueChange={(v) => void togglePagado(key, v)}
                    />
                    <IconButton
                      icon="pencil"
                      onPress={() =>
                        openEdit(key, {
                          descripcion: key,
                          ...g,
                        } as GastoFijo)
                      }
                    />
                    <IconButton
                      icon="delete"
                      iconColor="#b91c1c"
                      onPress={() => eliminar(key)}
                    />
                  </View>
                )}
              />
              {g.categoria ? (
                <Card.Content style={styles.catRow}>
                  <CategoryIcon name={g.categoria.icono} />
                  <Text variant="labelMedium">{g.categoria.nombre}</Text>
                </Card.Content>
              ) : null}
            </Card>
          ))
        )}
      </ScrollView>

      <FAB
        icon="plus"
        style={[styles.fab, { bottom: Math.max(insets.bottom, 12) + 8 }]}
        onPress={openNew}
        buttonColor="#111827"
      />

      <Portal>
        <Dialog visible={dialogOpen} onDismiss={() => setDialogOpen(false)}>
          <Dialog.Title>
            {descOriginal ? "Editar gasto fijo" : "Nuevo gasto fijo"}
          </Dialog.Title>
          <Dialog.Content>
            <TextInput
              label="Descripción (clave única)"
              mode="outlined"
              value={desc}
              onChangeText={setDesc}
              style={styles.field}
              disabled={descOriginal != null}
            />
            <TextInput
              label="Monto"
              mode="outlined"
              keyboardType="decimal-pad"
              value={monto}
              onChangeText={setMonto}
              style={styles.field}
            />
            <TextInput
              label="Vencimiento (YYYY-MM-DD)"
              mode="outlined"
              value={fechaVen}
              onChangeText={setFechaVen}
              style={styles.field}
            />
            <Text variant="labelLarge">Categoría</Text>
            <Menu
              visible={catMenu}
              onDismiss={() => setCatMenu(false)}
              anchor={
                <Button mode="outlined" onPress={() => setCatMenu(true)}>
                  {catRef(catId).nombre || "Elegir"}
                </Button>
              }
            >
              {cats.map((c) => (
                <Menu.Item
                  key={c.id}
                  title={c.nombre}
                  onPress={() => {
                    setCatId(c.id);
                    setCatMenu(false);
                  }}
                />
              ))}
            </Menu>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setDialogOpen(false)}>Cancelar</Button>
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
  scroll: { padding: 12 },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  title: { fontWeight: "700" },
  search: { marginBottom: 8 },
  card: { marginBottom: 10, borderRadius: 12 },
  rowIcon: { flexDirection: "row", alignItems: "center" },
  catRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  muted: { color: "#6b7280" },
  fab: { position: "absolute", right: 16 },
  field: { marginBottom: 10 },
});
