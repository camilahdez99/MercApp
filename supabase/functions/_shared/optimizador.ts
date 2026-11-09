/**
 * Optimizador de lista de mercado: funciones puras (TRD §2.2).
 *
 * Módulo sin dependencias (ni Deno, ni npm, ni `src/`): lo usa la Edge Function
 * `optimizar-lista` y se despliega junto a ella. Recibe datos ya cargados; no hace red.
 *
 * ── Decisiones de redondeo ──────────────────────────────────────────────────
 * - Los cálculos intermedios se hacen en número flotante, pero cada costo se
 *   "limpia" a 6 decimales (`limpiar`) para eliminar ruido binario (0.1 + 0.2).
 *   Eso no es un redondeo visible; hace que los empates sean exactos.
 * - Solo la SALIDA se redondea a pesos enteros: cada línea (costo del ítem), y
 *   subtotales, total y ahorro se calculan sumando esas líneas ya redondeadas,
 *   de modo que lo que se muestra siempre suma.
 * - Las decisiones (mejor opción, escenarios) se toman con los costos sin redondear.
 *
 * ── Criterios de desempate (todos deterministas) ────────────────────────────
 * 1. Mejor opción por (ítem, tienda): menor costo; si empatan, menor `producto_id`
 *    (orden lexicográfico).
 * 2. Promoción para un producto en una tienda: la de menor costo; si empatan,
 *    menor `id` de promoción. Solo se aplica si el costo es MENOR que sin promo.
 * 3. Escenario A: entre tiendas que cubren todo, menor total; empate: menor
 *    `tienda_id`. Si ninguna cubre todo: mayor cobertura, luego menor total,
 *    luego menor `tienda_id`.
 * 4. Escenario B, ítem sin límite: tienda de menor costo; empate: menor `tienda_id`.
 * 5. Escenario B con límite: se prueban todas las combinaciones de k = min(N, tiendas
 *    con precios) tiendas. Gana: mayor cobertura, luego menor total, luego menos
 *    tiendas realmente usadas, luego la primera combinación en orden lexicográfico
 *    de `tienda_id` (las combinaciones se generan en ese orden).
 * 6. Tienda de referencia automática (`elegirTiendaReferencia`): más compras en 90 días;
 *    empate o sin compras: más ítems de la lista con precio, luego favorita, luego
 *    menor `id`.
 */

// ─────────────────────────────── Tipos ────────────────────────────────────

export type Unidad = 'g' | 'kg' | 'ml' | 'l' | 'und';
/** Igual que `unidad_base` de `v_precio_actual`: g/kg → kg, ml/l → l, und → und. */
export type UnidadBase = 'kg' | 'l' | 'und';
export type TipoPromo = '2x1' | 'descuento_pct' | 'precio_fijo' | 'n_por_valor';

export interface CantidadBase {
  cantidad: number;
  unidad: UnidadBase;
}

export interface Empaque {
  cantidad: number;
  unidad: Unidad;
}

export interface NecesidadItem {
  cantidad: number;
  /** null = `cantidad` empaques de la presentación elegida. */
  unidad: Unidad | null;
}

export interface Promocion {
  id: string;
  producto_id: string;
  tienda_id: string;
  tipo: TipoPromo;
  /** %, precio por unidad o precio total del paquete, según el tipo. */
  valor: number | null;
  /** N de "N por V". Solo para `n_por_valor`. */
  cantidad_requerida: number | null;
}

export interface Tienda {
  id: string;
  nombre: string;
  activa: boolean;
  favorita?: boolean;
}

/** Fila de `v_precio_actual` (con el grupo del producto). */
export interface PrecioProducto {
  producto_id: string;
  grupo_id: string;
  tienda_id: string;
  /** Precio del empaque completo. */
  valor: number;
  cantidad: number;
  unidad: Unidad;
}

export interface ItemLista {
  id: string;
  grupo_id: string;
  cantidad: number;
  unidad: Unidad | null;
  producto_preferido_id?: string | null;
}

export interface ResultadoPromo {
  costo: number;
  costo_sin_promo: number;
  promocion: Promocion | null;
}

export interface Opcion {
  item_id: string;
  tienda_id: string;
  producto_id: string;
  unidades: number;
  precio: number;
  costo: number;
  costo_sin_promo: number;
  promocion: Promocion | null;
}

export interface LineaSalida {
  item_id: string;
  producto_id: string;
  tienda_id: string;
  unidades_a_comprar: number;
  /** Precio del empaque (pesos, sin redondear). */
  precio_unitario: number;
  /** Costo de la línea en pesos enteros, con promoción si aplica. */
  costo: number;
  /** Costo en pesos enteros sin promoción. */
  costo_sin_promo: number;
  promocion_id: string | null;
}

export interface GrupoTienda {
  tienda_id: string;
  nombre: string;
  lineas: LineaSalida[];
  subtotal: number;
}

export interface PromoAplicada {
  promocion_id: string;
  tipo: TipoPromo;
  item_id: string;
  producto_id: string;
  tienda_id: string;
  /** Pesos que se ahorran por la promoción en esa línea. */
  ahorro: number;
}

export interface AvisoPresupuesto {
  excede: boolean;
  /** Pesos por encima de lo que queda del presupuesto (0 si no excede). */
  exceso: number;
}

export interface EscenarioSalida {
  tipo: 'una_tienda' | 'varias_tiendas';
  /** true si todos los ítems quedaron cubiertos. */
  completo: boolean;
  tiendas: GrupoTienda[];
  /** Ítems sin ninguna opción en el escenario. */
  faltantes: string[];
  total: number;
  /** Ahorro frente a la referencia, solo ítems con precio en ambos lados; null si no hay ninguno. */
  ahorro: number | null;
  items_comparables: number;
  promos_aplicadas: PromoAplicada[];
  aviso_presupuesto: AvisoPresupuesto | null;
}

export interface EntradaOptimizador {
  items: ItemLista[];
  tiendas: Tienda[];
  precios: PrecioProducto[];
  /** Promociones YA vigentes. */
  promociones: Promocion[];
  limite_tiendas?: number | null;
  /**
   * Tienda de referencia (PRD §6 D-1), ya resuelta por quien llama
   * (ver `elegirTiendaReferencia`). Si es null/undefined se usa el promedio
   * entre tiendas activas con precio para cada ítem.
   */
  tienda_referencia_id?: string | null;
  /** Lo que queda del presupuesto del mes; null/undefined = sin presupuesto. */
  presupuesto_restante?: number | null;
}

export interface ResultadoOptimizacion {
  referencia: { modo: 'tienda' | 'promedio'; tienda_id: string | null };
  una_tienda: EscenarioSalida;
  varias_tiendas: EscenarioSalida;
}

// ─────────────────────────── Utilidades numéricas ─────────────────────────

const EPS = 1e-9;

/** Elimina ruido de punto flotante (6 decimales). No es un redondeo de presentación. */
export function limpiar(x: number): number {
  return Math.round(x * 1e6) / 1e6;
}

/** Redondeo a pesos enteros (solo para la salida). */
export function aPesos(x: number): number {
  return Math.round(limpiar(x));
}

function cmpTexto(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function cmpNum(a: number, b: number): number {
  const d = limpiar(a) - limpiar(b);
  return d < 0 ? -1 : d > 0 ? 1 : 0;
}

// ─────────────────────────── Unidades ─────────────────────────────────────

/** Unidad base de una unidad (misma regla que `v_precio_actual`). */
export function unidadBase(unidad: Unidad): UnidadBase {
  switch (unidad) {
    case 'g':
    case 'kg':
      return 'kg';
    case 'ml':
    case 'l':
      return 'l';
    default:
      return 'und';
  }
}

/** Cuántas unidades "mínimas" (g, ml, und) hay en una unidad. Siempre enteros. */
function factorMinimo(unidad: Unidad): number {
  return unidad === 'kg' || unidad === 'l' ? 1000 : 1;
}

/** Convierte a la unidad base: 500 g → 0.5 kg; 250 ml → 0.25 l; 3 und → 3 und. */
export function aBase(cantidad: number, unidad: Unidad): CantidadBase {
  const minimo = limpiar(cantidad * factorMinimo(unidad));
  const divisor = unidad === 'und' ? 1 : 1000;
  return { cantidad: Math.round((minimo / divisor) * 1e9) / 1e9, unidad: unidadBase(unidad) };
}

/**
 * Empaques a comprar (TRD §2.2 punto 2).
 * - Con unidad: ceil(necesario_en_base / contenido_del_empaque_en_base).
 * - Sin unidad: ceil(cantidad) empaques (el entero es obligatorio en `unidades_a_comprar`).
 * Devuelve null si las unidades no son compatibles (p. ej. kg contra l) o hay datos inválidos.
 */
export function unidadesAComprar(necesidad: NecesidadItem, empaque: Empaque): number | null {
  if (!(necesidad.cantidad > 0)) return null;
  if (necesidad.unidad === null) return Math.max(1, Math.ceil(limpiar(necesidad.cantidad) - EPS));
  if (!(empaque.cantidad > 0)) return null;
  if (unidadBase(necesidad.unidad) !== unidadBase(empaque.unidad)) return null;
  // Se compara en la unidad mínima (g, ml, und), que es entera en la práctica.
  const necesario = limpiar(necesidad.cantidad * factorMinimo(necesidad.unidad));
  const contenido = limpiar(empaque.cantidad * factorMinimo(empaque.unidad));
  return Math.max(1, Math.ceil(limpiar(necesario / contenido) - EPS));
}

// ─────────────────────────── Costos y promociones ─────────────────────────

/**
 * Costo de `u` unidades a precio `p` con una promoción (TRD §2.2 punto 3).
 * Fórmula exacta de cada tipo; no decide si conviene (ver `mejorCostoConPromos`).
 * Una promoción con datos incompletos se ignora (costo sin promo).
 */
export function costoConPromo(u: number, p: number, promo: Promocion | null): number {
  const normal = limpiar(u * p);
  if (promo === null) return normal;
  switch (promo.tipo) {
    case 'descuento_pct':
      if (promo.valor === null) return normal;
      return limpiar((u * p * (100 - promo.valor)) / 100);
    case 'precio_fijo':
      if (promo.valor === null) return normal;
      return limpiar(u * promo.valor);
    case 'n_por_valor': {
      const n = promo.cantidad_requerida;
      if (promo.valor === null || n === null || n < 2) return normal;
      return limpiar(Math.floor(u / n) * promo.valor + (u % n) * p);
    }
    case '2x1':
      return limpiar(Math.ceil(u / 2) * p);
    default:
      return normal;
  }
}

/**
 * Elige entre las promociones del mismo producto y tienda la que da menor costo.
 * Solo se aplica si es estrictamente menor que sin promoción (una promo puede salir
 * más cara, p. ej. "3 por $9.000" cuando 3 sueltos cuestan $8.000). Empate: menor id.
 */
export function mejorCostoConPromos(
  u: number,
  p: number,
  promos: readonly Promocion[],
): ResultadoPromo {
  const sinPromo = costoConPromo(u, p, null);
  let mejor: ResultadoPromo = { costo: sinPromo, costo_sin_promo: sinPromo, promocion: null };
  for (const promo of promos) {
    const c = costoConPromo(u, p, promo);
    const c2 = cmpNum(c, mejor.costo);
    const gana =
      c2 < 0 ||
      (c2 === 0 && mejor.promocion !== null && cmpTexto(promo.id, mejor.promocion.id) < 0);
    if (gana) mejor = { costo: c, costo_sin_promo: sinPromo, promocion: promo };
  }
  return mejor;
}

// ─────────────────────── Candidatos y mejor opción ────────────────────────

/** Mejor opción por (ítem, tienda): candidato de menor costo (TRD §2.2 puntos 1 a 4). */
export function mejoresOpcionesDeItem(
  item: ItemLista,
  tiendasActivas: ReadonlySet<string>,
  precios: readonly PrecioProducto[],
  promociones: readonly Promocion[],
): Map<string, Opcion> {
  const porTienda = new Map<string, Opcion>();
  const preferido = item.producto_preferido_id ?? null;
  for (const pr of precios) {
    if (pr.grupo_id !== item.grupo_id) continue;
    if (preferido !== null && pr.producto_id !== preferido) continue;
    if (!tiendasActivas.has(pr.tienda_id)) continue;
    if (!Number.isFinite(pr.valor) || pr.valor < 0) continue;
    const unidades = unidadesAComprar(item, pr);
    if (unidades === null) continue;
    const promos = promociones.filter(
      (x) => x.producto_id === pr.producto_id && x.tienda_id === pr.tienda_id,
    );
    const r = mejorCostoConPromos(unidades, pr.valor, promos);
    const opcion: Opcion = {
      item_id: item.id,
      tienda_id: pr.tienda_id,
      producto_id: pr.producto_id,
      unidades,
      precio: pr.valor,
      costo: r.costo,
      costo_sin_promo: r.costo_sin_promo,
      promocion: r.promocion,
    };
    const actual = porTienda.get(pr.tienda_id);
    if (
      actual === undefined ||
      cmpNum(opcion.costo, actual.costo) < 0 ||
      (cmpNum(opcion.costo, actual.costo) === 0 &&
        cmpTexto(opcion.producto_id, actual.producto_id) < 0)
    ) {
      porTienda.set(pr.tienda_id, opcion);
    }
  }
  return porTienda;
}

export type Matriz = Map<string, Map<string, Opcion>>; // item_id → tienda_id → opción

function construirMatriz(entrada: EntradaOptimizador): { matriz: Matriz; tiendas: string[] } {
  const activas = new Set(entrada.tiendas.filter((t) => t.activa).map((t) => t.id));
  const matriz: Matriz = new Map();
  const conPrecio = new Set<string>();
  for (const item of entrada.items) {
    const m = mejoresOpcionesDeItem(item, activas, entrada.precios, entrada.promociones);
    matriz.set(item.id, m);
    for (const t of m.keys()) conPrecio.add(t);
  }
  return { matriz, tiendas: [...conPrecio].sort(cmpTexto) };
}

// ─────────────────────────── Escenarios ───────────────────────────────────

interface Asignacion {
  opciones: Opcion[]; // en el orden de la lista
  faltantes: string[];
  total: number;
}

function asignar(items: readonly ItemLista[], matriz: Matriz, tiendas: readonly string[]): Asignacion {
  const opciones: Opcion[] = [];
  const faltantes: string[] = [];
  let total = 0;
  for (const item of items) {
    const m = matriz.get(item.id);
    let mejor: Opcion | null = null;
    for (const t of tiendas) {
      const o = m?.get(t);
      if (o === undefined) continue;
      // `tiendas` viene ordenado por id, así que ante empate gana el menor id.
      if (mejor === null || cmpNum(o.costo, mejor.costo) < 0) mejor = o;
    }
    if (mejor === null) faltantes.push(item.id);
    else {
      opciones.push(mejor);
      total = limpiar(total + mejor.costo);
    }
  }
  return { opciones, faltantes, total };
}

/** Escenario A (punto 5): una sola tienda. */
export function escenarioUnaTienda(
  items: readonly ItemLista[],
  matriz: Matriz,
  tiendas: readonly string[],
): Asignacion {
  let mejor: Asignacion | null = null;
  for (const t of tiendas) {
    const a = asignar(items, matriz, [t]);
    if (
      mejor === null ||
      a.opciones.length > mejor.opciones.length ||
      (a.opciones.length === mejor.opciones.length && cmpNum(a.total, mejor.total) < 0)
    ) {
      mejor = a;
    }
  }
  return mejor ?? { opciones: [], faltantes: items.map((i) => i.id), total: 0 };
}

function combinaciones(ids: readonly string[], k: number): string[][] {
  const res: string[][] = [];
  const actual: string[] = [];
  const rec = (desde: number): void => {
    if (actual.length === k) {
      res.push([...actual]);
      return;
    }
    for (let i = desde; i <= ids.length - (k - actual.length); i++) {
      actual.push(ids[i]);
      rec(i + 1);
      actual.pop();
    }
  };
  rec(0);
  return res;
}

/** Escenario B (punto 6): varias tiendas, con límite opcional. */
export function escenarioVariasTiendas(
  items: readonly ItemLista[],
  matriz: Matriz,
  tiendas: readonly string[],
  limite: number | null,
): Asignacion {
  const sinLimite = limite === null || limite >= tiendas.length || limite < 1;
  if (sinLimite) return asignar(items, matriz, tiendas);
  let mejor: Asignacion | null = null;
  let mejorUsadas = Infinity;
  for (const combo of combinaciones(tiendas, Math.floor(limite))) {
    const a = asignar(items, matriz, combo);
    const usadas = new Set(a.opciones.map((o) => o.tienda_id)).size;
    const gana =
      mejor === null ||
      a.opciones.length > mejor.opciones.length ||
      (a.opciones.length === mejor.opciones.length &&
        (cmpNum(a.total, mejor.total) < 0 ||
          (cmpNum(a.total, mejor.total) === 0 && usadas < mejorUsadas)));
    if (gana) {
      mejor = a;
      mejorUsadas = usadas;
    }
  }
  return mejor ?? { opciones: [], faltantes: items.map((i) => i.id), total: 0 };
}

// ─────────────────────────── Referencia ───────────────────────────────────

/**
 * Tienda de referencia (PRD §6 D-1), pasos 1 y 2:
 * 1. la de más compras en los últimos 90 días (`comprasPorTienda`), entre tiendas activas;
 * 2. si no hay compras: la favorita activa con más ítems de la lista con precio;
 *    sin favorita → null (el paso 3, el promedio, lo resuelve `optimizarLista`).
 * Desempates: más ítems con precio, luego favorita, luego menor id.
 */
export function elegirTiendaReferencia(
  tiendas: readonly Tienda[],
  comprasPorTienda: Readonly<Record<string, number>>,
  items: readonly ItemLista[],
  precios: readonly PrecioProducto[],
): string | null {
  const activas = tiendas.filter((t) => t.activa);
  const cubiertos = (t: Tienda): number => {
    const set = new Set(activas.map((a) => a.id));
    let n = 0;
    for (const it of items) {
      const m = mejoresOpcionesDeItem(it, set, precios, []);
      if (m.has(t.id)) n++;
    }
    return n;
  };
  const filas = activas.map((t) => ({
    t,
    compras: comprasPorTienda[t.id] ?? 0,
    cubre: cubiertos(t),
  }));
  const ordenar = (a: (typeof filas)[number], b: (typeof filas)[number]): number =>
    b.cubre - a.cubre ||
    Number(b.t.favorita === true) - Number(a.t.favorita === true) ||
    cmpTexto(a.t.id, b.t.id);
  const conCompras = filas.filter((f) => f.compras > 0);
  if (conCompras.length > 0) {
    return conCompras.sort((a, b) => b.compras - a.compras || ordenar(a, b))[0].t.id;
  }
  const favoritas = filas.filter((f) => f.t.favorita === true && f.cubre > 0);
  if (favoritas.length > 0) return favoritas.sort(ordenar)[0].t.id;
  return null;
}

// ─────────────────────────── Salida ───────────────────────────────────────

function construirEscenario(
  tipo: EscenarioSalida['tipo'],
  a: Asignacion,
  nombres: ReadonlyMap<string, string>,
  referencia: ReadonlyMap<string, number>, // item_id → costo de referencia (sin redondear)
  presupuesto: number | null,
): EscenarioSalida {
  const grupos = new Map<string, GrupoTienda>();
  const promos: PromoAplicada[] = [];
  let ahorroBruto = 0;
  let comparables = 0;
  for (const o of a.opciones) {
    const linea: LineaSalida = {
      item_id: o.item_id,
      producto_id: o.producto_id,
      tienda_id: o.tienda_id,
      unidades_a_comprar: o.unidades,
      precio_unitario: o.precio,
      costo: aPesos(o.costo),
      costo_sin_promo: aPesos(o.costo_sin_promo),
      promocion_id: o.promocion?.id ?? null,
    };
    let g = grupos.get(o.tienda_id);
    if (g === undefined) {
      g = { tienda_id: o.tienda_id, nombre: nombres.get(o.tienda_id) ?? '', lineas: [], subtotal: 0 };
      grupos.set(o.tienda_id, g);
    }
    g.lineas.push(linea);
    g.subtotal += linea.costo;
    if (o.promocion !== null) {
      promos.push({
        promocion_id: o.promocion.id,
        tipo: o.promocion.tipo,
        item_id: o.item_id,
        producto_id: o.producto_id,
        tienda_id: o.tienda_id,
        ahorro: linea.costo_sin_promo - linea.costo,
      });
    }
    const ref = referencia.get(o.item_id);
    if (ref !== undefined) {
      comparables++;
      ahorroBruto += aPesos(ref) - linea.costo;
    }
  }
  const tiendas = [...grupos.values()].sort((x, y) => cmpTexto(x.tienda_id, y.tienda_id));
  const total = tiendas.reduce((s, g) => s + g.subtotal, 0);
  return {
    tipo,
    completo: a.faltantes.length === 0,
    tiendas,
    faltantes: a.faltantes,
    total,
    ahorro: comparables > 0 ? ahorroBruto : null,
    items_comparables: comparables,
    promos_aplicadas: promos,
    aviso_presupuesto:
      presupuesto === null
        ? null
        : { excede: total > presupuesto, exceso: Math.max(0, total - presupuesto) },
  };
}

/** Costo de referencia por ítem (solo ítems con precio en la referencia). */
function costosReferencia(
  items: readonly ItemLista[],
  matriz: Matriz,
  tiendaRef: string | null,
): Map<string, number> {
  const res = new Map<string, number>();
  for (const item of items) {
    const m = matriz.get(item.id);
    if (m === undefined || m.size === 0) continue;
    if (tiendaRef !== null) {
      const o = m.get(tiendaRef);
      if (o !== undefined) res.set(item.id, o.costo);
    } else {
      let suma = 0;
      for (const o of m.values()) suma += o.costo;
      res.set(item.id, limpiar(suma / m.size));
    }
  }
  return res;
}

/** Punto de entrada: ambos escenarios con agrupación, totales, ahorro y promos (TRD §2.2 punto 7). */
export function optimizarLista(entrada: EntradaOptimizador): ResultadoOptimizacion {
  const { matriz, tiendas } = construirMatriz(entrada);
  const nombres = new Map(entrada.tiendas.map((t) => [t.id, t.nombre] as const));
  const ref = entrada.tienda_referencia_id ?? null;
  const costosRef = costosReferencia(entrada.items, matriz, ref);
  const presupuesto = entrada.presupuesto_restante ?? null;

  const a = escenarioUnaTienda(entrada.items, matriz, tiendas);
  const b = escenarioVariasTiendas(entrada.items, matriz, tiendas, entrada.limite_tiendas ?? null);
  return {
    referencia: { modo: ref === null ? 'promedio' : 'tienda', tienda_id: ref },
    una_tienda: construirEscenario('una_tienda', a, nombres, costosRef, presupuesto),
    varias_tiendas: construirEscenario('varias_tiendas', b, nombres, costosRef, presupuesto),
  };
}
