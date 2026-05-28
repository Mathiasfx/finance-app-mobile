import dayjs from "dayjs";
import { Timestamp } from "firebase/firestore";

export function formatCurrency(amount: number) {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    minimumFractionDigits: 2,
  }).format(amount);
}

export function getCurrentPeriod(): string {
  return dayjs().format("YYYY-MM");
}

export function getPreviousPeriod(yearMonth: string): string {
  const [year, month] = yearMonth.split("-");
  const d = dayjs(`${year}-${month}-01`).subtract(1, "month");
  return d.format("YYYY-MM");
}

export function convertFirebaseTimestamp(timestamp: unknown): Date | string {
  if (
    timestamp &&
    typeof timestamp === "object" &&
    "seconds" in (timestamp as object)
  ) {
    const s = (timestamp as { seconds: number }).seconds;
    return new Date(s * 1000);
  }
  return timestamp as string | Date;
}

export function dayjsToFirebaseTimestamp(
  dayjsDate: dayjs.Dayjs | null
): Timestamp | null {
  if (!dayjsDate || !dayjsDate.isValid()) {
    return null;
  }
  try {
    return Timestamp.fromDate(dayjsDate.toDate());
  } catch {
    return null;
  }
}
