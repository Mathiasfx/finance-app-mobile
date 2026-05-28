import {
  createDrawerNavigator,
  DrawerContentScrollView,
  DrawerItem,
  DrawerItemList,
  type DrawerContentComponentProps,
} from "@react-navigation/drawer";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { DashboardScreen } from "../screens/DashboardScreen";
import { CategoriasScreen } from "../screens/CategoriasScreen";
import { GastosFijosScreen } from "../screens/GastosFijosScreen";
import { PeriodosScreen } from "../screens/PeriodosScreen";
import { EstadisticasScreen } from "../screens/EstadisticasScreen";
import { useAuth } from "../context/AuthContext";

function CustomDrawerContent(props: DrawerContentComponentProps) {
  const { logout } = useAuth();
  return (
    <DrawerContentScrollView {...props} style={{ backgroundColor: "#fafafa" }}>
      <DrawerItemList {...props} />
      <DrawerItem
        label="Salir"
        onPress={() => {
          logout();
        }}
        icon={({ color, size }) => (
          <MaterialCommunityIcons name="logout" color={color} size={size} />
        )}
      />
    </DrawerContentScrollView>
  );
}

const Drawer = createDrawerNavigator();

export function MainDrawerNavigator() {
  return (
    <Drawer.Navigator
      drawerContent={(p) => <CustomDrawerContent {...p} />}
      screenOptions={{
        headerStyle: { backgroundColor: "#f3f4f6" },
        headerShadowVisible: false,
        headerTintColor: "#111827",
        drawerActiveTintColor: "#111827",
        drawerInactiveTintColor: "#6b7280",
      }}
    >
      <Drawer.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          title: "Dashboard",
          drawerIcon: ({ color, size }) => (
            <MaterialCommunityIcons
              name="view-dashboard"
              color={color}
              size={size}
            />
          ),
        }}
      />
      <Drawer.Screen
        name="GastosFijos"
        component={GastosFijosScreen}
        options={{
          title: "Gastos fijos",
          drawerIcon: ({ color, size }) => (
            <MaterialCommunityIcons
              name="cash-multiple"
              color={color}
              size={size}
            />
          ),
        }}
      />
      <Drawer.Screen
        name="Categorias"
        component={CategoriasScreen}
        options={{
          title: "Categorías",
          drawerIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="shape" color={color} size={size} />
          ),
        }}
      />
      <Drawer.Screen
        name="Estadisticas"
        component={EstadisticasScreen}
        options={{
          title: "Estadísticas",
          drawerIcon: ({ color, size }) => (
            <MaterialCommunityIcons
              name="chart-line"
              color={color}
              size={size}
            />
          ),
        }}
      />
      <Drawer.Screen
        name="Periodo"
        component={PeriodosScreen}
        options={{
          title: "Período",
          drawerIcon: ({ color, size }) => (
            <MaterialCommunityIcons
              name="calendar-month"
              color={color}
              size={size}
            />
          ),
        }}
      />
    </Drawer.Navigator>
  );
}
