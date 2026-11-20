// Lógica pura de presupuesto y estadísticas (sin React ni Supabase). Meses en hora de Colombia.
import { formatearPrecio } from '@/lib/formato';

/** Primer día de un mes, como aaaa-mm-01 (igual que la columna `mes` de v_estadisticas_mes). */
export type Mes = string;

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

/** Mes actual en Colombia (UTC-5, sin horario de verano): "2026-11-01". */
export function mesActualBogota(ahora: Date = new Date()): Mes {
  return `${new Date(ahora.getTime() - 5 * 3600 * 1000).toISOString().slice(0, 7)}-01`;
}

/** Los últimos `n` meses terminando en `hasta`, del más viejo al más nuevo. */
export function ultimosMeses(n: number, hasta: Mes): Mes[] {
  const [a, m] = hasta.split('-').map(Number);
  const salida: Mes[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const total = a * 12 + (m - 1) - i;
    const anio = Math.floor(total / 12);
    const mes = (total % 12) + 1;
    salida.push(`${anio}-${String(mes).padStart(2, '0')}-01`);
  }
  return salida;
}

/** "2026-11-01" -> "nov". */
export function etiquetaMes(mes: Mes): string {
  return MESES_CORTOS[Number(mes.slice(5, 7)) - 1] ?? '';
}

/** "2026-11-01" -> "noviembre". */
export function nombreMes(mes: Mes): string {
  return MESES_LARGOS[Number(mes.slice(5, 7)) - 1] ?? '';
}

export type FilaMes = {
  mes: string | null;
  gasto_total: number | string | null;
  ahorro_total: number | string | null;
  num_compras: number | string | null;
};

export type DatoMes = { mes: Mes; gasto: number; ahorro: number; compras: number };

const num = (v: number | string | null | undefined) => {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
};

/** Una entrada por mes pedido; los meses sin compras quedan en 0. */
export function rellenarMeses(filas: FilaMes[], meses: Mes[]): DatoMes[] {
  const porMes = new Map<string, FilaMes>();
  for (const f of filas) if (f.mes) porMes.set(f.mes.slice(0, 10), f);
  return meses.map((mes) => {
    const f = porMes.get(mes);
    return { mes, gasto: num(f?.gasto_total), ahorro: num(f?.ahorro_total), compras: num(f?.num_compras) };
  });
}

export type NivelPresupuesto = 'ok' | 'atencion' | 'excedido';

export type EstadoPresupuesto = {
  /** Porcentaje real gastado (puede pasar de 100). */
  porcentaje: number;
  /** Ancho de la barra, entre 0 y 100. */
  relleno: number;
  nivel: NivelPresupuesto;
  /** Positivo si queda, negativo si se pasó. */
  restante: number;
};

/** Verde hasta 80 %, naranja hasta 100 %, rojo si se pasa. */
export function estadoPresupuesto(gasto: number, presupuesto: number): EstadoPresupuesto {
  const porcentaje = presupuesto > 0 ? (gasto / presupuesto) * 100 : 0;
  const nivel: NivelPresupuesto = porcentaje > 100 ? 'excedido' : porcentaje > 80 ? 'atencion' : 'ok';
  return {
    porcentaje,
    relleno: Math.min(100, Math.max(0, porcentaje)),
    nivel,
    restante: presupuesto - gasto,
  };
}

/** Texto de la barra de Inicio. */
export function textoPresupuesto(gasto: number, presupuesto: number): string {
  const e = estadoPresupuesto(gasto, presupuesto);
  if (e.restante < 0) return `Te pasaste por ${formatearPrecio(-e.restante)}`;
  return `Llevas ${formatearPrecio(gasto)} de ${formatearPrecio(presupuesto)} este mes`;
}

/** Texto secundario: cuánto queda. */
export function textoRestante(gasto: number, presupuesto: number): string {
  const e = estadoPresupuesto(gasto, presupuesto);
  if (e.restante < 0) return `Gastaste ${formatearPrecio(gasto)} de ${formatearPrecio(presupuesto)}`;
  if (e.restante === 0) return 'Usaste justo todo tu presupuesto';
  return `Te quedan ${formatearPrecio(e.restante)}`;
}

/** Valor corto para etiquetas de gráfica: 320000 -> "$320 mil", 1250000 -> "$1,3 M". */
export function precioCorto(valor: number): string {
  const v = Math.abs(valor);
  if (v >= 1_000_000) {
    const m = Math.round(v / 100_000) / 10;
    return `$${String(m).replace('.', ',')} M`;
  }
  if (v >= 1000) return `$${Math.round(v / 1000)} mil`;
  return `$${Math.round(v)}`;
}

/** Texto del ahorro acumulado, honesto si es 0 o negativo. */
export function textoAhorro(ahorro: number, compras: number): string {
  if (compras === 0) return 'Cuando termines una compra, aquí verás cuánto ahorras.';
  if (Math.round(ahorro) === 0) return 'Igual que tu tienda de siempre: no hubo diferencia este mes.';
  if (ahorro < 0) return `Este mes pagaste ${formatearPrecio(-ahorro)} más que en tu tienda de siempre.`;
  return `Pagaste ${formatearPrecio(ahorro)} menos que en tu tienda de siempre.`;
}

const MAXIMO = 1_000_000_000;

export type PresupuestoEscrito = { ok: true; valor: number } | { ok: false; error: string };

/** "450.000", "$ 450,000", "450000" -> 450000. Solo pesos enteros. */
export function parsearPresupuesto(texto: string): PresupuestoEscrito {
  const limpio = texto.replace(/[\s$]/g, '');
  if (limpio === '') return { ok: false, error: 'Escribe cuánto quieres gastar al mes.' };
  let valor: number;
  if (/^\d{1,3}([.,]\d{3})+$/.test(limpio)) valor = Number(limpio.replace(/[.,]/g, ''));
  else if (/^\d+$/.test(limpio)) valor = Number(limpio);
  else return { ok: false, error: 'Escribe solo números, por ejemplo 450.000.' };
  if (!Number.isFinite(valor) || valor <= 0) return { ok: false, error: 'El presupuesto debe ser mayor que cero.' };
  if (valor > MAXIMO) return { ok: false, error: 'Ese valor es demasiado grande.' };
  return { ok: true, valor };
}

/** 450000 -> "450.000" (para mostrar en el campo). */
export function presupuestoATexto(valor: number | null): string {
  return valor === null ? '' : formatearPrecio(valor).replace('$', '');
}
