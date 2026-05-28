import dayjs from "dayjs";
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
import type { Finanzas, Gasto, GastoFijo } from "../types/models";
import { getPreviousPeriod, getCurrentPeriod } from "../lib/format";

function updateDateToNewMonth(
  fechaVencimiento: unknown,
  newYearMonth: string
): Date {
  try {
    let originalDate: dayjs.Dayjs;
    if (fechaVencimiento instanceof Date) {
      originalDate = dayjs(fechaVencimiento);
    } else if (
      fechaVencimiento &&
      typeof fechaVencimiento === "object" &&
      "seconds" in (fechaVencimiento as object)
    ) {
      originalDate = dayjs(
        (fechaVencimiento as { seconds: number }).seconds * 1000
      );
    } else if (typeof fechaVencimiento === "string") {
      originalDate = dayjs(fechaVencimiento);
    } else {
      originalDate = dayjs(fechaVencimiento as string | number | Date);
    }
    const dayOfMonth = originalDate.date();
    const newDate = dayjs(newYearMonth + "-01").date(dayOfMonth);
    return newDate.toDate();
  } catch {
    return dayjs(newYearMonth + "-01").toDate();
  }
}

export async function listAllPeriods(userId: string) {
  const ref = collection(db, "usuarios", userId, "finanzas");
  const snap = await getDocs(ref);
  return snap.docs.map((d) => ({
    id: d.id,
    data: d.data() as Partial<Finanzas>,
  }));
}

/**
 * Crea un período (primer mes u otro) con la misma semántica que la web.
 */
export async function createPeriod(
  userId: string,
  yearMonth: string,
  data: {
    ingresos?: number;
    ingresosExtras?: number;
    inversiones?: number;
    fechaCobro?: unknown | null;
  }
) {
  const docRef = doc(db, "usuarios", userId, "finanzas", yearMonth);
  const docSnap = await getDoc(docRef);
  if (docSnap.exists()) {
    throw new Error(`Ya existe un período con ID ${yearMonth}`);
  }

  const prevMonth = dayjs(yearMonth).subtract(1, "month").format("YYYY-MM");
  const prevDocRef = doc(db, "usuarios", userId, "finanzas", prevMonth);
  const prevSnap = await getDoc(prevDocRef);

  const gastosFijos: Record<string, GastoFijo> = {};
  if (prevSnap.exists()) {
    const prevData = prevSnap.data();
    if (prevData?.gastosFijos && typeof prevData.gastosFijos === "object") {
      const gf = prevData.gastosFijos as Record<string, GastoFijo>;
      for (const key in gf) {
        const gastoOriginal = gf[key];
        gastosFijos[key] = {
          ...gastoOriginal,
          pagado: false,
          fechaVencimiento:
            gastoOriginal.fechaVencimiento != null
              ? updateDateToNewMonth(gastoOriginal.fechaVencimiento, yearMonth)
              : gastoOriginal.fechaVencimiento,
        };
      }
    }
  }

  const newData: Finanzas = {
    ingresos: data.ingresos ?? 0,
    ingresosExtras: data.ingresosExtras ?? 0,
    inversiones: data.inversiones ?? 0,
    fechaCobro: data.fechaCobro ?? null,
    gastosVariables: [],
    gastosFijos,
  };

  await setDoc(docRef, newData);
}

export async function updatePeriod(
  userId: string,
  yearMonth: string,
  data: Partial<Pick<Finanzas, "ingresos" | "ingresosExtras" | "inversiones">> & {
    fechaCobro?: unknown | null;
  }
) {
  const docRef = doc(db, "usuarios", userId, "finanzas", yearMonth);
  const docSnap = await getDoc(docRef);
  if (!docSnap.exists()) {
    throw new Error(`No existe el período ${yearMonth}`);
  }
  await updateDoc(docRef, data);
}

export async function deletePeriod(userId: string, yearMonth: string) {
  const docRef = doc(db, "usuarios", userId, "finanzas", yearMonth);
  await deleteDoc(docRef);
}

export async function getLatestFinancialPeriod(userId: string): Promise<string> {
  const collectionRef = collection(db, `usuarios/${userId}/finanzas`);
  const snapshot = await getDocs(collectionRef);
  const periods = snapshot.docs.map((d) => d.id);
  return periods.sort().reverse()[0] ?? getCurrentPeriod();
}

export async function createPeriodIfNotExists(
  userId: string,
  yearMonth: string
): Promise<boolean> {
  try {
    const docRef = doc(db, "usuarios", userId, "finanzas", yearMonth);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return false;
    }

    const previousPeriod = getPreviousPeriod(yearMonth);
    const prevDocRef = doc(db, "usuarios", userId, "finanzas", previousPeriod);
    const prevDocSnap = await getDoc(prevDocRef);

    const newData: Record<string, unknown> = {
      ingresos: 0,
      ingresosExtras: 0,
      inversiones: 0,
      fechaCobro: null,
      gastosFijos: {},
      gastosVariables: [],
    };

    if (prevDocSnap.exists()) {
      const prevData = prevDocSnap.data();
      newData.ingresos = prevData.ingresos || 0;

      if (prevData.gastosFijos && typeof prevData.gastosFijos === "object") {
        const clonados: Record<string, unknown> = {};
        Object.entries(prevData.gastosFijos as Record<string, unknown>).forEach(
          ([key, gasto]) => {
            const g = gasto as {
              fechaVencimiento?: unknown;
              pagado?: boolean;
            };
            clonados[key] = {
              ...g,
              pagado: false,
              fechaVencimiento:
                g.fechaVencimiento != null
                  ? updateDateToNewMonth(g.fechaVencimiento, yearMonth)
                  : g.fechaVencimiento,
            };
          }
        );
        newData.gastosFijos = clonados;
      }
    }

    await setDoc(docRef, newData);
    return true;
  } catch (error) {
    console.error("Error creando período:", error);
    throw error;
  }
}

export async function getFinancialData(
  userId: string,
  yearMonth: string
): Promise<Finanzas | null> {
  try {
    const docRef = doc(db, "usuarios", userId, "finanzas", yearMonth);
    const docSnap = await getDoc(docRef);
    if (!docSnap.exists()) return null;
    const raw = docSnap.data() as Finanzas;

    const gastosVariables = Array.isArray(raw.gastosVariables)
      ? raw.gastosVariables
      : [];
    const gastosFijos =
      raw.gastosFijos && typeof raw.gastosFijos === "object"
        ? raw.gastosFijos
        : {};

    return {
      ingresos: Number(raw.ingresos ?? 0),
      ingresosExtras: Number(raw.ingresosExtras ?? 0),
      inversiones: Number(raw.inversiones ?? 0),
      fechaCobro: raw.fechaCobro ?? null,
      gastosVariables,
      gastosFijos,
    };
  } catch (error) {
    console.error("Error obteniendo finanzas:", error);
    return null;
  }
}

export async function saveExpense(
  userId: string,
  periodo: string,
  nuevo: Gasto
) {
  try {
    const finanzasRef = doc(db, `usuarios/${userId}/finanzas/${periodo}`);
    const snapshot = await getDoc(finanzasRef);

    if (snapshot.exists()) {
      const data = snapshot.data();
      const current = Array.isArray(data.gastosVariables)
        ? (data.gastosVariables as Gasto[])
        : [];
      await setDoc(
        finanzasRef,
        { ...data, gastosVariables: [...current, nuevo] },
        { merge: true }
      );
    } else {
      await setDoc(
        finanzasRef,
        {
          gastosVariables: [nuevo],
          ingresos: 0,
          ingresosExtras: 0,
          inversiones: 0,
          fechaCobro: null,
          gastosFijos: {},
        },
        { merge: true }
      );
    }
  } catch (error) {
    console.error("Error guardando el gasto:", error);
    throw error;
  }
}

export async function saveExpence(
  userId: string,
  periodo: string,
  nuevoGasto: Gasto
) {
  return saveExpense(userId, periodo, nuevoGasto);
}

export async function editExpense(
  userId: string,
  periodo: string,
  gastoId: number,
  updatedData: Partial<Gasto>
): Promise<boolean> {
  try {
    const finanzasRef = doc(db, `usuarios/${userId}/finanzas/${periodo}`);
    const snapshot = await getDoc(finanzasRef);

    if (!snapshot.exists()) {
      return false;
    }

    const data = snapshot.data();
    const list = Array.isArray(data.gastosVariables)
      ? (data.gastosVariables as Gasto[])
      : [];

    const updatedGastosVariables = list.map((gasto) =>
      gasto.id === gastoId ? { ...gasto, ...updatedData } : gasto
    );

    await updateDoc(finanzasRef, {
      gastosVariables: updatedGastosVariables,
    });
    return true;
  } catch (error) {
    console.error("Error al editar el gasto:", error);
    return false;
  }
}

export async function deleteExpense(
  userId: string,
  periodo: string,
  gastoId: number
): Promise<boolean> {
  try {
    const finanzasRef = doc(db, `usuarios/${userId}/finanzas/${periodo}`);
    const snapshot = await getDoc(finanzasRef);

    if (!snapshot.exists()) {
      return false;
    }

    const data = snapshot.data();
    const list = Array.isArray(data.gastosVariables)
      ? (data.gastosVariables as Gasto[])
      : [];
    await updateDoc(finanzasRef, {
      gastosVariables: list.filter((gasto) => gasto.id !== gastoId),
    });
    return true;
  } catch (error) {
    console.error("Error al eliminar el gasto:", error);
    return false;
  }
}

export async function addGastoFijo(
  userId: string,
  periodo: string,
  nuevoGasto: GastoFijo
): Promise<boolean> {
  try {
    const finanzasRef = doc(db, `usuarios/${userId}/finanzas/${periodo}`);
    const snapshot = await getDoc(finanzasRef);
    if (!snapshot.exists()) {
      return false;
    }
    const data = snapshot.data();
    const prevGastos = (data.gastosFijos as Record<string, GastoFijo>) || {};
    const updatedGastosFijos = {
      ...prevGastos,
      [nuevoGasto.descripcion]: {
        ...nuevoGasto,
        monto: parseFloat(String(nuevoGasto.monto)),
      },
    };
    await updateDoc(finanzasRef, { gastosFijos: updatedGastosFijos });
    return true;
  } catch (error) {
    console.error("Error al agregar el gasto fijo:", error);
    return false;
  }
}

export async function updateGastoFijo(
  userId: string,
  periodo: string,
  updatedGasto: GastoFijo
): Promise<boolean> {
  try {
    const finanzasRef = doc(db, `usuarios/${userId}/finanzas/${periodo}`);
    const snapshot = await getDoc(finanzasRef);
    if (!snapshot.exists()) {
      return false;
    }
    const data = snapshot.data();
    const gf = data.gastosFijos as Record<string, GastoFijo> | undefined;
    if (!gf || !gf[updatedGasto.descripcion]) {
      return false;
    }
    await updateDoc(finanzasRef, {
      [`gastosFijos.${updatedGasto.descripcion}`]: {
        ...updatedGasto,
        monto: parseFloat(String(updatedGasto.monto)),
      },
    });
    return true;
  } catch (error) {
    console.error("Error al actualizar el gasto fijo:", error);
    return false;
  }
}

export async function updateGastoFijoPagado(
  userId: string,
  yearMonth: string,
  expenseKey: string,
  pagado: boolean
): Promise<boolean> {
  try {
    const docRef = doc(db, `usuarios/${userId}/finanzas`, yearMonth);
    await updateDoc(docRef, {
      [`gastosFijos.${expenseKey}.pagado`]: pagado,
    });
    return true;
  } catch (error) {
    console.error("Error actualizando estado gasto fijo:", error);
    return false;
  }
}

export async function deleteGastoFijo(
  userId: string,
  periodo: string,
  descripcion: string
): Promise<boolean> {
  try {
    const finanzasRef = doc(db, `usuarios/${userId}/finanzas/${periodo}`);
    const snapshot = await getDoc(finanzasRef);
    if (!snapshot.exists()) {
      return false;
    }
    const data = snapshot.data();
    if (!data.gastosFijos || !data.gastosFijos[descripcion]) {
      return false;
    }
    const updatedGastosFijos = { ...data.gastosFijos };
    delete (updatedGastosFijos as Record<string, unknown>)[descripcion];
    await updateDoc(finanzasRef, { gastosFijos: updatedGastosFijos });
    return true;
  } catch (error) {
    console.error("Error al eliminar el gasto fijo:", error);
    return false;
  }
}
