import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
} from "firebase/firestore";
import { db } from "../lib/firebase";

export interface CategoriaDoc {
  id: string;
  icono: string;
  nombre: string;
}

export async function getCategories(userId: string): Promise<CategoriaDoc[]> {
  try {
    const categoriasRef = collection(db, `usuarios/${userId}/categorias`);
    const snapshot = await getDocs(categoriasRef);
    if (snapshot.empty) return [];
    return snapshot.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        icono: typeof data.icono === "string" ? data.icono : "ShoppingCart",
        nombre: typeof data.nombre === "string" ? data.nombre : "Sin nombre",
      };
    });
  } catch (e) {
    console.error("Error obteniendo categorías:", e);
    return [];
  }
}

export async function addCategory(
  userId: string,
  category: { nombre: string; icono: string }
): Promise<CategoriaDoc> {
  const categoriasRef = collection(db, `usuarios/${userId}/categorias`);
  const newCategoryRef = doc(categoriasRef);
  await setDoc(newCategoryRef, category);
  return { id: newCategoryRef.id, ...category };
}

export async function updateCategory(
  userId: string,
  categoryId: string,
  updatedData: { nombre?: string; icono?: string }
) {
  const categoryRef = doc(db, `usuarios/${userId}/categorias/${categoryId}`);
  await updateDoc(categoryRef, updatedData);
  const updatedCategorySnap = await getDoc(categoryRef);
  if (!updatedCategorySnap.exists()) {
    throw new Error(`La categoría ${categoryId} no existe`);
  }
  const updatedCategory = {
    id: categoryId,
    ...updatedCategorySnap.data(),
  };
  const periodsRef = collection(db, `usuarios/${userId}/finanzas`);
  const periodsSnap = await getDocs(periodsRef);
  const updatePromises = periodsSnap.docs.map(async (periodDoc) => {
    const periodId = periodDoc.id;
    const periodData = periodDoc.data();
    let hasUpdates = false;
    if (periodData.gastosFijos) {
      const updatedGastosFijos = {
        ...(periodData.gastosFijos as Record<string, unknown>),
      };
      Object.entries(updatedGastosFijos).forEach(([key, gasto]) => {
        const g = gasto as { categoria?: { id?: string } };
        if (g.categoria?.id === categoryId) {
          (updatedGastosFijos as Record<string, unknown>)[key] = {
            ...g,
            categoria: updatedCategory,
          };
          hasUpdates = true;
        }
      });
      if (hasUpdates) {
        await updateDoc(doc(db, `usuarios/${userId}/finanzas/${periodId}`), {
          gastosFijos: updatedGastosFijos,
        });
      }
    }
    if (
      periodData.gastosVariables &&
      Array.isArray(periodData.gastosVariables) &&
      periodData.gastosVariables.length > 0
    ) {
      const updatedGastosVariables = [...periodData.gastosVariables];
      let variablesUpdated = false;
      updatedGastosVariables.forEach((gasto: unknown, index: number) => {
        const g = gasto as { categoria?: { id?: string } };
        if (g.categoria?.id === categoryId) {
          updatedGastosVariables[index] = { ...g, categoria: updatedCategory };
          variablesUpdated = true;
        }
      });
      if (variablesUpdated) {
        await updateDoc(doc(db, `usuarios/${userId}/finanzas/${periodId}`), {
          gastosVariables: updatedGastosVariables,
        });
      }
    }
  });
  await Promise.all(updatePromises);
}

export async function deleteCategory(userId: string, categoryId: string) {
  const defaultCategory = {
    id: "categoria-eliminada",
    nombre: "Categoría Eliminada",
    icono: "QuestionMark",
  };
  const periodsRef = collection(db, `usuarios/${userId}/finanzas`);
  const periodsSnap = await getDocs(periodsRef);
  const updatePromises = periodsSnap.docs.map(async (periodDoc) => {
    const periodId = periodDoc.id;
    const periodData = periodDoc.data();
    let hasUpdates = false;
    if (periodData.gastosFijos) {
      const updatedGastosFijos = {
        ...(periodData.gastosFijos as Record<string, unknown>),
      };
      Object.entries(updatedGastosFijos).forEach(([key, gasto]) => {
        const g = gasto as { categoria?: { id?: string } };
        if (g.categoria?.id === categoryId) {
          (updatedGastosFijos as Record<string, unknown>)[key] = {
            ...g,
            categoria: defaultCategory,
          };
          hasUpdates = true;
        }
      });
      if (hasUpdates) {
        await updateDoc(doc(db, `usuarios/${userId}/finanzas/${periodId}`), {
          gastosFijos: updatedGastosFijos,
        });
      }
    }
    if (
      periodData.gastosVariables &&
      Array.isArray(periodData.gastosVariables) &&
      periodData.gastosVariables.length > 0
    ) {
      const updatedGastosVariables = [...periodData.gastosVariables];
      let variablesUpdated = false;
      updatedGastosVariables.forEach((gasto: unknown, index: number) => {
        const g = gasto as { categoria?: { id?: string } };
        if (g.categoria?.id === categoryId) {
          updatedGastosVariables[index] = { ...g, categoria: defaultCategory };
          variablesUpdated = true;
        }
      });
      if (variablesUpdated) {
        await updateDoc(doc(db, `usuarios/${userId}/finanzas/${periodId}`), {
          gastosVariables: updatedGastosVariables,
        });
      }
    }
  });
  await Promise.all(updatePromises);
  const categoryRef = doc(db, `usuarios/${userId}/categorias/${categoryId}`);
  await deleteDoc(categoryRef);
}

export async function createDefaultCategories(userId: string) {
  const defaultCategories = [
    { nombre: "Supermercado", icono: "ShoppingCart" },
    { nombre: "Transporte", icono: "DirectionsCar" },
    { nombre: "Comida", icono: "Fastfood" },
    { nombre: "Entretenimiento", icono: "Movie" },
    { nombre: "Salud", icono: "LocalHospital" },
    { nombre: "Hogar", icono: "Home" },
  ];
  await Promise.all(defaultCategories.map((c) => addCategory(userId, c)));
}
