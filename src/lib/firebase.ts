import { initializeApp, getApps, FirebaseApp } from "firebase/app";
import {
  initializeAuth,
  getReactNativePersistence,
  getAuth,
} from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";

export type FirebaseExtra = {
  firebaseApiKey: string;
  firebaseAuthDomain: string;
  firebaseProjectId: string;
  firebaseStorageBucket: string;
  firebaseMessagingSenderId: string;
  firebaseAppId: string;
  firebaseMeasurementId: string;
};

function readExtra(): FirebaseExtra {
  const e = (Constants.expoConfig?.extra ?? {}) as Partial<FirebaseExtra>;
  return {
    firebaseApiKey: e.firebaseApiKey ?? "",
    firebaseAuthDomain: e.firebaseAuthDomain ?? "",
    firebaseProjectId: e.firebaseProjectId ?? "",
    firebaseStorageBucket: e.firebaseStorageBucket ?? "",
    firebaseMessagingSenderId: e.firebaseMessagingSenderId ?? "",
    firebaseAppId: e.firebaseAppId ?? "",
    firebaseMeasurementId: e.firebaseMeasurementId ?? "",
  };
}

export const firebaseConfig = (() => {
  const extra = readExtra();
  return {
    apiKey: extra.firebaseApiKey,
    authDomain: extra.firebaseAuthDomain,
    projectId: extra.firebaseProjectId,
    storageBucket: extra.firebaseStorageBucket,
    messagingSenderId: extra.firebaseMessagingSenderId,
    appId: extra.firebaseAppId,
    measurementId: extra.firebaseMeasurementId,
  };
})();

export function getFirebaseApp(): FirebaseApp {
  const apps = getApps();
  return apps.length > 0 ? apps[0]! : initializeApp(firebaseConfig);
}

export function getFirebaseAuth() {
  const app = getFirebaseApp();
  try {
    return initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch {
    return getAuth(app);
  }
}

export const auth = getFirebaseAuth();

export const db = getFirestore(getFirebaseApp());
