import { useCallback, useEffect, useMemo, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { Card, Menu, Button, Text, ProgressBar } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../context/AuthContext";
import { CategoryIcon } from "../components/CategoryIcon";
import { formatCurrency, getCurrentPeriod } from "../lib/format";
import { getFinancialData, listAllPeriods } from "../services/finanzas";
import type { Finanzas, Gasto } from "../types/models";

export function EstadisticasScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [periodo, setPeriodo] = useState("");
  const [periodIds, setPeriodIds] = useState<string[]>([]);
  const [finanzas, setFinanzas] = useState<Finanzas | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [menu, setMenu] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const all = await listAllPeriods(user.uid);
      const ids = all.map((p) => p.id).sort();
      setPeriodIds(ids);
      const current = getCurrentPeriod();
      setPeriodo((prev) => {
        if (prev && ids.includes(prev)) return prev;
        if (ids.includes(current)) return current;
        return ids[ids.length - 1] ?? current;
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const fetchFinanzas = useCallback(async () => {
    if (!user || !periodo) return;
    setLoading(true);
    try {
      const d = await getFinancialData(user.uid, periodo);
      setFinanzas(d);
    } finally {
      setLoading(false);
    }
  }, [user, periodo]);

  useEffect(() => {
    void fetchFinanzas();
  }, [fetchFinanzas]);

  const porCategoria = useMemo(() => {
    const list: Gasto[] = finanzas?.gastosVariables ?? [];
    const map = new Map<
      string,
      { id: string; nombre: string; icono: string; total: number }
    >();
    for (const g of list) {
      const id = g.categoria?.id ?? "_sin";
      const nombre = g.categoria?.nombre ?? "Sin categoría";
      const icono = g.categoria?.icono ?? "ShoppingCart";
      const prev = map.get(id) ?? { id, nombre, icono, total: 0 };
      prev.total += g.monto;
      map.set(id, prev);
    }
    const arr = [...map.values()].sort((a, b) => b.total - a.total);
    const sum = arr.reduce((s, x) => s + x.total, 0) || 1;
    return arr.map((x) => ({ ...x, pct: x.total / sum }));
  }, [finanzas]);

  const totalVariables =
    finanzas?.gastosVariables?.reduce((s, g) => s + g.monto, 0) ?? 0;
  const totalFijos = Object.values(finanzas?.gastosFijos ?? {}).reduce(
    (s, g) => s + g.monto,
    0
  );

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.inner,
        { paddingBottom: insets.bottom + 24 },
      ]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            void load().then(() => fetchFinanzas());
          }}
        />
      }
    >
      <View style={styles.row}>
        <Text variant="titleLarge" style={styles.title}>
          Estadísticas (MVP)
        </Text>
        <Menu
          visible={menu}
          onDismiss={() => setMenu(false)}
          anchor={
            <Button mode="outlined" onPress={() => setMenu(true)}>
              {periodo}
            </Button>
          }
        >
          {periodIds.map((p) => (
            <Menu.Item
              key={p}
              title={p}
              onPress={() => {
                setPeriodo(p);
                setMenu(false);
              }}
            />
          ))}
        </Menu>
      </View>

      <Card mode="elevated" style={styles.card}>
        <Card.Title title="Resumen del período" />
        <Card.Content>
          {loading ? (
            <Text>Cargando…</Text>
          ) : (
            <>
              <Text variant="bodyLarge">
                Ingresos: {formatCurrency(finanzas?.ingresos ?? 0)}
              </Text>
              <Text variant="bodyMedium">
                + extras: {formatCurrency(finanzas?.ingresosExtras ?? 0)}
              </Text>
              <Text variant="bodyMedium">
                Inversiones: {formatCurrency(finanzas?.inversiones ?? 0)}
              </Text>
              <Text variant="titleMedium" style={styles.sep}>
                Gastos variables: {formatCurrency(totalVariables)}
              </Text>
              <Text variant="bodyMedium">
                Suma gastos fijos (todos): {formatCurrency(totalFijos)}
              </Text>
            </>
          )}
        </Card.Content>
      </Card>

      <Card mode="elevated" style={styles.card}>
        <Card.Title title="Variables por categoría" />
        <Card.Content style={{ gap: 12 }}>
          {porCategoria.length === 0 ? (
            <Text style={styles.muted}>No hay gastos variables.</Text>
          ) : (
            porCategoria.map((c) => (
              <View key={c.id} style={styles.catRow}>
                <View style={styles.catHead}>
                  <CategoryIcon name={c.icono} />
                  <Text variant="labelLarge" style={styles.catName}>
                    {c.nombre}
                  </Text>
                  <Text variant="labelMedium">{formatCurrency(c.total)}</Text>
                </View>
                <ProgressBar
                  progress={c.pct}
                  style={styles.bar}
                  color="#111827"
                />
              </View>
            ))
          )}
        </Card.Content>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#f3f4f6" },
  inner: { padding: 12, gap: 12 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: { fontWeight: "700" },
  card: { borderRadius: 12 },
  sep: { marginTop: 8 },
  muted: { color: "#6b7280" },
  catRow: { gap: 4 },
  catHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    justifyContent: "space-between",
    flex: 1,
  },
  catName: { flex: 1 },
  bar: { height: 8, borderRadius: 4 },
});
