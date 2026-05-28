import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import {
  FAB,
  Card,
  Text,
  Button,
  Menu,
  IconButton,
  Portal,
  Dialog,
  TextInput,
  Snackbar,
} from "react-native-paper";
import dayjs from "dayjs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getCategories, type CategoriaDoc } from "../services/categorias";
import { useAuth } from "../context/AuthContext";
import {
  createPeriodIfNotExists,
  deleteExpense,
  editExpense,
  getFinancialData,
  listAllPeriods,
  saveExpence,
} from "../services/finanzas";
import type { Finanzas, Gasto } from "../types/models";
import {
  convertFirebaseTimestamp,
  formatCurrency,
  getCurrentPeriod,
} from "../lib/format";
import { CategoryIcon } from "../components/CategoryIcon";

function CategorySelect({
  categories,
  value,
  onChange,
}: {
  categories: CategoriaDoc[];
  value: string;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const selected = categories.find((c) => c.id === value) ?? categories[0];
  if (categories.length === 0) {
    return (
      <Text variant="bodySmall" style={{ color: "#b45309", marginTop: 8 }}>
        No hay categorías. Creá algunas en el menú «Categorías».
      </Text>
    );
  }
  return (
    <View style={{ marginTop: 8 }}>
      <Text variant="labelLarge" style={{ marginBottom: 6 }}>
        Categoría
      </Text>
      <Menu
        visible={open}
        onDismiss={() => setOpen(false)}
        anchor={
          <Button
            mode="outlined"
            onPress={() => setOpen(true)}
            contentStyle={{ flexDirection: "row-reverse" }}
            icon="chevron-down"
          >
            {selected?.nombre ?? "—"}
          </Button>
        }
      >
        {categories.map((c) => (
          <Menu.Item
            key={c.id}
            onPress={() => {
              onChange(c.id);
              setOpen(false);
            }}
            title={c.nombre}
          />
        ))}
      </Menu>
    </View>
  );
}

export function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [periodos, setPeriodos] = useState<string[]>([]);
  const [periodo, setPeriodo] = useState("");
  const [periodMenuVisible, setPeriodMenuVisible] = useState(false);
  const [finanzas, setFinanzas] = useState<Finanzas | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busqueda, setBusqueda] = useState("");

  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState<Gasto | null>(null);

  const [categories, setCategories] = useState<CategoriaDoc[]>([]);
  const [desc, setDesc] = useState("");
  const [monto, setMonto] = useState("");
  const [fecha, setFecha] = useState(dayjs().format("YYYY-MM-DD"));
  const [catId, setCatId] = useState("");

  const [snack, setSnack] = useState<{ msg: string; err?: boolean } | null>(
    null
  );

  const loadPeriods = useCallback(async () => {
    if (!user) return;
    try {
      const all = await listAllPeriods(user.uid);
      let ids = all.map((p) => p.id).sort();
      const current = getCurrentPeriod();
      if (!ids.includes(current)) {
        ids.push(current);
        ids = ids.sort();
      }
      if (ids.length === 0) {
        ids = [current];
      }
      setPeriodos(ids);
      setPeriodo((prev) => (prev && ids.includes(prev) ? prev : current));
    } catch {
      setSnack({ msg: "Error al listar períodos", err: true });
    }
  }, [user]);

  useEffect(() => {
    loadPeriods();
  }, [loadPeriods]);

  const loadCategories = useCallback(async () => {
    if (!user) return;
    try {
      const c = await getCategories(user.uid);
      setCategories(c);
      setCatId((prev) =>
        prev && c.some((x) => x.id === prev) ? prev : c[0]?.id ?? ""
      );
    } catch {
      setSnack({ msg: "Error al cargar categorías", err: true });
    }
  }, [user]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const fetchData = useCallback(async () => {
    if (!user || !periodo) return;
    setLoading(true);
    try {
      await createPeriodIfNotExists(user.uid, periodo);
      const data = await getFinancialData(user.uid, periodo);
      setFinanzas(data);
    } catch {
      setSnack({ msg: "Error al cargar datos financieros", err: true });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, periodo]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = () => {
    setRefreshing(true);
    void (async () => {
      await loadCategories();
      await loadPeriods();
      await fetchData();
    })();
  };

  const totalGastosFijos = useMemo(() => {
    return Object.values(finanzas?.gastosFijos ?? {}).reduce(
      (sum, g) => sum + (g.pagado ? g.monto : 0),
      0
    );
  }, [finanzas]);

  const totalGastosVariables = useMemo(() => {
    return (finanzas?.gastosVariables ?? []).reduce((s, g) => s + g.monto, 0);
  }, [finanzas]);

  const disponible = useMemo(() => {
    return (
      (finanzas?.ingresos ?? 0) +
      (finanzas?.ingresosExtras ?? 0) -
      (totalGastosFijos + totalGastosVariables + (finanzas?.inversiones ?? 0))
    );
  }, [finanzas, totalGastosFijos, totalGastosVariables]);

  const diasCobro = useMemo(() => {
    if (!finanzas?.fechaCobro) return 0;
    const d = dayjs(convertFirebaseTimestamp(finanzas.fechaCobro));
    if (!d.isValid()) return 0;
    return d.diff(dayjs(), "day");
  }, [finanzas]);

  const filteredGastos = useMemo(() => {
    const list = finanzas?.gastosVariables ?? [];
    const q = busqueda.toLowerCase();
    return [...list]
      .filter((g) => g.descripcion.toLowerCase().includes(q))
      .sort((a, b) => dayjs(b.fecha).diff(dayjs(a.fecha)));
  }, [finanzas, busqueda]);

  const resetForm = () => {
    setDesc("");
    setMonto("");
    setFecha(dayjs().format("YYYY-MM-DD"));
    setCatId(categories[0]?.id ?? "");
  };

  const catById = (id: string) => {
    const c = categories.find((x) => x.id === id) ?? categories[0];
    if (!c) {
      return { id: "", nombre: "Sin categoría", icono: "ShoppingCart" };
    }
    return { id: c.id, nombre: c.nombre, icono: c.icono };
  };

  const handleSaveAdd = async () => {
    if (!user || !periodo) return;
    const m = Number(monto);
    if (!desc.trim() || !Number.isFinite(m)) {
      setSnack({ msg: "Completá descripción y monto válidos", err: true });
      return;
    }
    const cat = catById(catId);
    if (!cat.id) {
      setSnack({
        msg: "Creá al menos una categoría en el menú Categorías.",
        err: true,
      });
      return;
    }
    const nuevo: Gasto = {
      id: Date.now(),
      descripcion: desc.trim(),
      monto: m,
      fecha: dayjs(fecha).isValid()
        ? dayjs(fecha).format("YYYY-MM-DD")
        : dayjs().format("YYYY-MM-DD"),
      categoria: { id: cat.id, nombre: cat.nombre, icono: cat.icono },
    };
    try {
      await saveExpence(user.uid, periodo, nuevo);
      setAddOpen(false);
      resetForm();
      await fetchData();
      setSnack({ msg: "Gasto agregado" });
    } catch {
      setSnack({ msg: "No se pudo guardar el gasto", err: true });
    }
  };

  const openEdit = (g: Gasto) => {
    setEditing(g);
    setDesc(g.descripcion);
    setMonto(String(g.monto));
    setFecha(dayjs(g.fecha).format("YYYY-MM-DD"));
    setCatId(g.categoria?.id || categories[0]?.id || "");
    setEditOpen(true);
  };

  const handleSaveEdit = async () => {
    if (!user || !periodo || !editing) return;
    const m = Number(monto);
    if (!desc.trim() || !Number.isFinite(m)) {
      setSnack({ msg: "Completá descripción y monto válidos", err: true });
      return;
    }
    const cat = catById(catId);
    if (!cat.id) {
      setSnack({
        msg: "Creá al menos una categoría en el menú Categorías.",
        err: true,
      });
      return;
    }
    const updated: Partial<Gasto> = {
      descripcion: desc.trim(),
      monto: m,
      fecha: dayjs(fecha).isValid()
        ? dayjs(fecha).format("YYYY-MM-DD")
        : editing.fecha,
      categoria: { id: cat.id, nombre: cat.nombre, icono: cat.icono },
    };
    const ok = await editExpense(user.uid, periodo, editing.id, updated);
    if (ok) {
      setEditOpen(false);
      setEditing(null);
      resetForm();
      await fetchData();
      setSnack({ msg: "Gasto actualizado" });
    } else {
      setSnack({ msg: "No se pudo actualizar", err: true });
    }
  };

  const confirmDelete = (g: Gasto) => {
    if (!user || !periodo) return;
    Alert.alert(
      "Eliminar",
      "¿Seguro que querés eliminar este gasto?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            const ok = await deleteExpense(user.uid, periodo, g.id);
            if (ok) {
              await fetchData();
              setSnack({ msg: "Gasto eliminado" });
            } else {
              setSnack({ msg: "No se pudo eliminar", err: true });
            }
          },
        },
      ]
    );
  };

  const fechaCobroText = () => {
    if (!finanzas?.fechaCobro) return "-";
    const fd = convertFirebaseTimestamp(finanzas.fechaCobro);
    return dayjs(fd).format("DD/MM/YYYY");
  };

  return (
    <>
      <ScrollView
        style={styles.root}
        contentContainerStyle={[
          styles.scrollInner,
          { paddingBottom: insets.bottom + 88 },
        ]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <View style={styles.toolbarRow}>
          <IconButton icon="reload" size={22} onPress={() => onRefresh()} />
        </View>

        <View style={styles.twoCol}>
          <Card mode="elevated" style={styles.lightCard}>
            <Card.Content>
              <View style={styles.cardHeader}>
                <Text variant="titleLarge" style={styles.titleStrong}>
                  Estado del mes
                </Text>
                <Menu
                  visible={periodMenuVisible}
                  onDismiss={() => setPeriodMenuVisible(false)}
                  anchor={
                    <Button
                      mode="outlined"
                      compact
                      onPress={() => setPeriodMenuVisible(true)}
                      textColor="#111827"
                    >
                      {periodo || "-"}
                    </Button>
                  }
                >
                  {periodos.map((p) => (
                    <Menu.Item
                      key={p}
                      onPress={() => {
                        setPeriodo(p);
                        setPeriodMenuVisible(false);
                      }}
                      title={p}
                    />
                  ))}
                </Menu>
              </View>
              <View style={{ marginTop: 8, gap: 6 }}>
              {loading ? (
                <Text variant="bodyMedium">Cargando…</Text>
              ) : (
                <>
                  <Text variant="bodyLarge">
                    Ingresos: {formatCurrency(finanzas?.ingresos ?? 0)}
                  </Text>
                  <Text variant="bodyLarge">
                    Ingresos extras:{" "}
                    {formatCurrency(finanzas?.ingresosExtras ?? 0)}
                  </Text>
                  <Text variant="bodyLarge">
                    Inversiones: {formatCurrency(finanzas?.inversiones ?? 0)}
                  </Text>
                  <Text variant="bodyLarge">
                    Fecha de cobro: {fechaCobroText()}
                  </Text>
                </>
              )}
              </View>
            </Card.Content>
          </Card>

          <Card mode="elevated" style={styles.darkCard}>
            <Card.Content>
              <Text variant="titleLarge" style={styles.resumeTitle}>
                Resumen
              </Text>
              <View style={{ marginTop: 8, gap: 8 }}>
              {loading ? (
                <Text style={styles.resumeText}>Cargando…</Text>
              ) : (
                <>
                  <Text variant="headlineSmall" style={styles.disponible}>
                    Disponible: {formatCurrency(disponible)}
                  </Text>
                  <Text style={styles.resumeText}>
                    Días restantes: {diasCobro}
                  </Text>
                  <Text style={styles.resumeText}>
                    Total gastos fijos:{" "}
                    {formatCurrency(totalGastosFijos)}
                  </Text>
                  <Text style={styles.resumeText}>
                    Total gastos variables:{" "}
                    {formatCurrency(totalGastosVariables)}
                  </Text>
                </>
              )}
              </View>
            </Card.Content>
          </Card>
        </View>

        <Card mode="elevated" style={styles.listCard}>
          <Card.Content>
            <Text variant="titleLarge" style={styles.titleStrong}>
              Gastos variables
            </Text>
            <TextInput
              mode="outlined"
              placeholder="Buscar gasto..."
              value={busqueda}
              onChangeText={setBusqueda}
              style={{ marginTop: 12, marginBottom: 12 }}
            />
            {filteredGastos.length === 0 ? (
              <Text variant="bodyMedium" style={{ color: "#6b7280" }}>
                {loading ? "Cargando…" : "No hay transacciones"}
              </Text>
            ) : (
              <View style={{ gap: 8 }}>
                {filteredGastos.map((item) => (
                  <View key={item.id} style={styles.gastoRow}>
                    <View style={{ flex: 1 }}>
                      <Text variant="titleSmall">{item.descripcion}</Text>
                      {item.categoria ? (
                        <View style={styles.catRow}>
                          <CategoryIcon
                            name={item.categoria.icono}
                            color="#374151"
                          />
                          <Text variant="labelMedium" style={styles.catName}>
                            {item.categoria.nombre}
                          </Text>
                        </View>
                      ) : null}
                      <Text variant="bodySmall" style={{ color: "#6b7280" }}>
                        {dayjs(item.fecha).format("DD/MM/YYYY")}
                      </Text>
                      <Text style={styles.amountNeg}>
                        -{formatCurrency(item.monto)}
                      </Text>
                    </View>
                    <View style={{ flexDirection: "row" }}>
                      <IconButton icon="pencil" onPress={() => openEdit(item)} />
                      <IconButton
                        icon="delete"
                        iconColor="#b91c1c"
                        onPress={() => confirmDelete(item)}
                      />
                    </View>
                  </View>
                ))}
              </View>
            )}
          </Card.Content>
        </Card>
      </ScrollView>

      <FAB
        icon="plus"
        label="Nuevo"
        style={[styles.fab, { bottom: Math.max(insets.bottom, 12) + 8 }]}
        onPress={() => {
          resetForm();
          setAddOpen(true);
        }}
        disabled={categories.length === 0}
        color="#fff"
      />

      <Portal>
        <Dialog visible={addOpen} onDismiss={() => setAddOpen(false)}>
          <Dialog.Title>Nuevo gasto</Dialog.Title>
          <Dialog.Content>
            <TextInput
              label="Descripción"
              mode="outlined"
              value={desc}
              onChangeText={setDesc}
              style={{ marginBottom: 8 }}
            />
            <TextInput
              label="Monto"
              mode="outlined"
              keyboardType="decimal-pad"
              value={monto}
              onChangeText={setMonto}
              style={{ marginBottom: 8 }}
            />
            <TextInput
              label="Fecha (YYYY-MM-DD)"
              mode="outlined"
              value={fecha}
              onChangeText={setFecha}
              style={{ marginBottom: 8 }}
            />
            <CategorySelect
              categories={categories}
              value={catId}
              onChange={setCatId}
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setAddOpen(false)}>Cancelar</Button>
            <Button mode="contained" onPress={() => void handleSaveAdd()}>
              Guardar
            </Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog
          visible={editOpen}
          onDismiss={() => {
            setEditOpen(false);
            setEditing(null);
            resetForm();
          }}
        >
          <Dialog.Title>Editar gasto</Dialog.Title>
          <Dialog.Content>
            <TextInput
              label="Descripción"
              mode="outlined"
              value={desc}
              onChangeText={setDesc}
              style={{ marginBottom: 8 }}
            />
            <TextInput
              label="Monto"
              mode="outlined"
              keyboardType="decimal-pad"
              value={monto}
              onChangeText={setMonto}
              style={{ marginBottom: 8 }}
            />
            <TextInput
              label="Fecha (YYYY-MM-DD)"
              mode="outlined"
              value={fecha}
              onChangeText={setFecha}
              style={{ marginBottom: 8 }}
            />
            <CategorySelect
              categories={categories}
              value={catId}
              onChange={setCatId}
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button
              onPress={() => {
                setEditOpen(false);
                setEditing(null);
                resetForm();
              }}
            >
              Cancelar
            </Button>
            <Button mode="contained" onPress={() => void handleSaveEdit()}>
              Guardar
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Snackbar
        visible={snack !== null}
        onDismiss={() => setSnack(null)}
        duration={3000}
        style={snack?.err ? styles.snackErr : undefined}
      >
        {snack?.msg ?? ""}
      </Snackbar>
    </>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#f3f4f6",
  },
  scrollInner: {
    paddingHorizontal: 12,
    paddingTop: 8,
    gap: 12,
  },
  toolbarRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  twoCol: { gap: 12 },
  lightCard: { borderRadius: 12 },
  darkCard: {
    borderRadius: 12,
    backgroundColor: "#111827",
  },
  titleStrong: { fontWeight: "700", color: "#111827" },
  resumeTitle: { color: "#facc15", fontWeight: "700" },
  resumeText: { color: "#f3f4f6", fontSize: 15 },
  disponible: { color: "#fff", fontWeight: "700" },
  listCard: { borderRadius: 12 },
  gastoRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f3f4f6",
    borderRadius: 10,
    padding: 12,
  },
  catRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  catName: { color: "#374151", fontWeight: "600" },
  amountNeg: { fontWeight: "700", color: "#dc2626", marginTop: 4 },
  fab: {
    position: "absolute",
    right: 16,
    backgroundColor: "#111827",
  },
  snackErr: { backgroundColor: "#7f1d1d" },
});
