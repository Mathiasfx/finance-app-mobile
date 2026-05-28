export interface CategoriaRef {
  id: string;
  nombre: string;
  icono: string;
}

export interface Gasto {
  id: number;
  descripcion: string;
  monto: number;
  fecha: string;
  categoria: CategoriaRef;
}

export interface GastoFijoDoc {
  descripcion?: string;
  monto: number;
  pagado: boolean;
  categoria?: CategoriaRef;
  fechaVencimiento?: unknown;
}

/** Clave en `gastosFijos` + campos guardados en el documento (misma forma que la web). */
export interface GastoFijo extends GastoFijoDoc {
  descripcion: string;
}

export interface Finanzas {
  ingresos: number;
  ingresosExtras: number;
  inversiones: number;
  fechaCobro: unknown | null;
  gastosFijos: Record<string, GastoFijoDoc>;
  gastosVariables: Gasto[];
}
