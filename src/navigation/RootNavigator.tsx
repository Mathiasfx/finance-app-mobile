import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { ActivityIndicator, View, StyleSheet } from "react-native";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { LoginScreen } from "../screens/LoginScreen";
import { OnboardingScreen } from "../screens/OnboardingScreen";
import { MainDrawerNavigator } from "./MainDrawerNavigator";
import { listAllPeriods } from "../services/finanzas";

const Stack = createNativeStackNavigator();

type PostAuth = "loading" | "onboarding" | "main";

export function RootNavigator() {
  const { user, loading: authLoading } = useAuth();
  const [postAuth, setPostAuth] = useState<PostAuth>("loading");

  const refreshPostAuth = useCallback(async () => {
    if (!user) {
      setPostAuth("loading");
      return;
    }
    setPostAuth("loading");
    try {
      const periods = await listAllPeriods(user.uid);
      setPostAuth(periods.length === 0 ? "onboarding" : "main");
    } catch {
      setPostAuth("main");
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setPostAuth("loading");
      return;
    }
    void refreshPostAuth();
  }, [user, refreshPostAuth]);

  if (authLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#111827" />
      </View>
    );
  }

  if (!user) {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Login" component={LoginScreen} />
      </Stack.Navigator>
    );
  }

  if (postAuth === "loading") {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#111827" />
      </View>
    );
  }

  return (
    <Stack.Navigator
      key={postAuth}
      screenOptions={{ headerShown: false }}
    >
      {postAuth === "onboarding" ? (
        <Stack.Screen name="Onboarding">
          {() => (
            <OnboardingScreen
              onComplete={() => setPostAuth("main")}
            />
          )}
        </Stack.Screen>
      ) : (
        <Stack.Screen name="Main" component={MainDrawerNavigator} />
      )}
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f3f4f6",
  },
});
