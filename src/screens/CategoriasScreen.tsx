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
  Dialog,
  IconButton,
  Menu,
  Portal,
  Text,
  TextInput,
} from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../context/AuthContext";
import {
  getCategories,
  addCategory,
  updateCategory,
  deleteCategory,
  type CategoriaDoc,
} from "../services/categorias";
import { CategoryIcon, CATEGORY_ICON_KEYS } from "../components/CategoryIcon";

export function CategoriasScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [list, setList] = useState<CategoriaDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CategoriaDoc | null>(null);
  const [nombre, setNombre] = useState("");
  const [icono, setIcono] = useState("ShoppingCart");
  const [iconMenu, setIconMenu] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await getCategories(user.uid);
      setList(data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const openNew = () => {
    setEditing(null);
    setNombre("");
    setIcono("ShoppingCart");
    setDialogOpen(true);
  };

  const openEdit = (c: CategoriaDoc) => {
    setEditing(c);
    setNombre(c.nombre);
    setIcono(c.icono);
    setDialogOpen(true);
  };

  const save = async () => {
    if (!user || !nombre.trim()) return;
    try {
      if (editing) {
        await updateCategory(user.uid, editing.id, {
          nombre: nombre.trim(),
          icono,
        });
      } else {
        await addCategory(user.uid, { nombre: nombre.trim(), icono });
      }
      setDialogOpen(false);
      await load();
    } catch (e) {
      Alert.alert(
        "Error",
        e instanceof Error ? e.message : "No se pudo guardar"
      );
    }
  };

  const remove = (c: CategoriaDoc) => {
    if (!user) return;
    Alert.alert(
      "Eliminar categoría",
      `¿Seguro que querés eliminar "${c.nombre}"?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteCategory(user.uid, c.id);
              await load();
            } catch (e) {
              Alert.alert(
                "Error",
                e instanceof Error ? e.message : "No se pudo eliminar"
              );
            }
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.root, { paddingBottom: insets.bottom + 72 }]}>
      <FlatList
        data={list}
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
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          loading ? (
            <Text style={styles.muted}>Cargando…</Text>
          ) : (
            <Text style={styles.muted}>No hay categorías. Creá una con +.</Text>
          )
        }
        renderItem={({ item }) => (
          <Card mode="elevated" style={styles.card}>
            <Card.Title
              title={item.nombre}
              left={() => <CategoryIcon name={item.icono} size={28} />}
              right={() => (
                <View style={styles.rowActions}>
                  <IconButton icon="pencil" onPress={() => openEdit(item)} />
                  <IconButton
                    icon="delete"
                    iconColor="#b91c1c"
                    onPress={() => remove(item)}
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
        onPress={openNew}
        buttonColor="#111827"
      />

      <Portal>
        <Dialog
          visible={dialogOpen}
          onDismiss={() => setDialogOpen(false)}
        >
          <Dialog.Title>
            {editing ? "Editar categoría" : "Nueva categoría"}
          </Dialog.Title>
          <Dialog.Content>
            <TextInput
              label="Nombre"
              mode="outlined"
              value={nombre}
              onChangeText={setNombre}
              style={styles.field}
            />
            <Text variant="labelLarge" style={{ marginBottom: 6 }}>
              Icono
            </Text>
            <Menu
              visible={iconMenu}
              onDismiss={() => setIconMenu(false)}
              anchor={
                <Button
                  mode="outlined"
                  onPress={() => setIconMenu(true)}
                  icon={() => <CategoryIcon name={icono} size={20} />}
                >
                  {icono}
                </Button>
              }
            >
              {CATEGORY_ICON_KEYS.filter((k) => k !== "QuestionMark").map(
                (k) => (
                  <Menu.Item
                    key={k}
                    onPress={() => {
                      setIcono(k);
                      setIconMenu(false);
                    }}
                    title={k}
                  />
                )
              )}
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
  listContent: { padding: 12, gap: 10 },
  card: { borderRadius: 12, marginBottom: 4 },
  rowActions: { flexDirection: "row" },
  muted: { color: "#6b7280", padding: 16, textAlign: "center" },
  fab: { position: "absolute", right: 16 },
  field: { marginBottom: 12 },
});
