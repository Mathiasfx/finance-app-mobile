import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import * as WebBrowser from "expo-web-browser";
import * as Google from "expo-auth-session/providers/google";
import Constants from "expo-constants";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  GoogleAuthProvider,
  signInWithCredential,
  updateProfile,
  type User,
} from "firebase/auth";
import { auth } from "../lib/firebase";
import { createDefaultCategories } from "../services/categorias";

WebBrowser.maybeCompleteAuthSession();

type GooglePending = {
  resolve: () => void;
  reject: (e: Error) => void;
} | null;

let googlePending: GooglePending = null;
let googlePromptRef: null | (() => Promise<unknown>) = null;

function GoogleAuthBridge({
  onIdToken,
}: {
  onIdToken: (idToken: string) => Promise<void>;
}) {
  const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, string>;
  const webClientId = extra.googleWebClientId ?? "";
  const iosClientId = extra.googleIosClientId || undefined;
  const androidClientId = extra.googleAndroidClientId || undefined;

  const [_, response, promptAsync] = Google.useAuthRequest({
    webClientId: webClientId || "placeholder.apps.googleusercontent.com",
    iosClientId,
    androidClientId,
    scopes: ["profile", "email"],
  });

  useEffect(() => {
    googlePromptRef = () => promptAsync();
    return () => {
      googlePromptRef = null;
    };
  }, [promptAsync]);

  useEffect(() => {
    if (!response) return;

    const run = async () => {
      if (response.type === "error") {
        const msg = response.error?.message ?? "Error de Google";
        googlePending?.reject(new Error(msg));
        googlePending = null;
        return;
      }
      if (response.type !== "success") {
        googlePending?.reject(new Error("Inicio con Google cancelado"));
        googlePending = null;
        return;
      }

      const idToken =
        response.authentication?.idToken ??
        (response.params &&
        typeof response.params === "object" &&
        "id_token" in response.params
          ? String((response.params as { id_token?: string }).id_token)
          : undefined);

      if (!idToken) {
        googlePending?.reject(new Error("No se recibió idToken de Google"));
        googlePending = null;
        return;
      }

      try {
        await onIdToken(idToken);
        googlePending?.resolve();
      } catch (e) {
        googlePending?.reject(
          e instanceof Error ? e : new Error(String(e))
        );
      } finally {
        googlePending = null;
      }
    };

    void run();
  }, [response, onIdToken]);

  return null;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (
    email: string,
    password: string,
    displayName?: string
  ) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const onGoogleIdToken = useCallback(async (idToken: string) => {
    const credential = GoogleAuthProvider.credential(idToken);
    const result = await signInWithCredential(auth, credential);
    const u = result.user;
    const isNewUser =
      u.metadata.creationTime === u.metadata.lastSignInTime;
    if (isNewUser) {
      try {
        await createDefaultCategories(u.uid);
      } catch (e) {
        console.warn("createDefaultCategories (Google):", e);
      }
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setLoading(false);
    });
    return unsub;
  }, []);

  const login = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const register = async (
    email: string,
    password: string,
    displayName?: string
  ) => {
    const cred = await createUserWithEmailAndPassword(
      auth,
      email.trim(),
      password
    );
    if (displayName?.trim()) {
      await updateProfile(cred.user, { displayName: displayName.trim() });
    }
    try {
      await createDefaultCategories(cred.user.uid);
    } catch (e) {
      console.warn("createDefaultCategories (registro):", e);
    }
  };

  const loginWithGoogle = async () => {
    const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, string>;
    if (!extra.googleWebClientId?.trim()) {
      throw new Error(
        "Configurá EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID (cliente OAuth web de Firebase / Google Cloud)."
      );
    }
    if (!googlePromptRef) {
      throw new Error("Google aún no está listo. Intentá de nuevo.");
    }
    await new Promise<void>((resolve, reject) => {
      googlePending = { resolve, reject };
      void googlePromptRef!();
    });
  };

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, loginWithGoogle, logout }}
    >
      <GoogleAuthBridge onIdToken={onGoogleIdToken} />
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth debe usarse dentro de AuthProvider");
  }
  return ctx;
}
