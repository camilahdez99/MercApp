import { leerCantidad } from '@/components/productos/unidades';
import { formatearPrecio } from '@/lib/formato';
import { LIMITES } from '@/lib/validacion';

// Lógica pura de "Terminar compra": de los ítems de la lista al resumen editable y a lo que recibe la RPC.

/** Lo que se necesita de un ítem de la lista (ItemLista cumple esta forma). */
export type ItemBase = {
  id: string;
  estado: string;
  sustituto_id: string | null;
  producto_asignado_id: string | null;
  producto_preferido_id: string | null;
  tienda_asignada_id: string | null;
  unidades_a_comprar: number | null;
  precio_estimado: number | null;
  promocion_id: string | null;
};

/** Lo que el usuario escribió en el resumen. undefined = se deja el valor por defecto. */
export type Edicion = { unidades?: string; precio?: string; subtotal?: string; tiendaId?: string };

export type FilaCompra = {
  itemId: string;
  sustituido: boolean;
  productoId: string | null;
  tiendaId: string | null;
  unidades: number | null;
  precioUnitario: number | null;
  subtotal: number | null;
  promocionId: string | null;
};

/** Un elemento de `p_items` de la RPC terminar_compra. */
export type ItemRpc = {
  producto_id: string;
  tienda_id: string;
  unidades: number;
  precio_unitario: number;
  subtotal: number;
  promocion_id: string | null;
};

export type ResultadoCompra = {
  compras: number;
  total: number;
  ahorro: number;
  tienda_referencia_id: string | null;
};

/** Cuenta para la compra lo que se compró tal cual o se sustituyó. */
export function esDeCompra(item: Pick<ItemBase, 'estado'>): boolean {
  return item.estado === 'comprado' || item.estado === 'sustituido';
}

/**
 * Producto que se compró: el sustituto si fue sustituido; si no, el que dejó el optimizador
 * y, si la lista no se optimizó, el preferido (es lo único que se sabe de lo que se compró).
 */
export function productoDeCompra(item: ItemBase): string | null {
  if (item.estado === 'sustituido') return item.sustituto_id;
  return item.producto_asignado_id ?? item.producto_preferido_id;
}

/** Número a texto de campo: coma decimal, sin separador de miles (se lee de vuelta con leerCantidad). */
export function numeroATexto(n: number): string {
  return String(Math.round(n * 100) / 100).replace('.', ',');
}

/** Monto >= 0 (el subtotal puede ser 0); el resto se lee como cantidad > 0. */
export function leerMonto(texto: string): number | null {
  if (/^\s*0+([.,]0*)?\s*$/.test(texto)) return 0;
  return leerCantidad(texto);
}

function leerEntero(texto: string): number | null {
  const n = leerCantidad(texto);
  return n !== null && Number.isInteger(n) ? n : null;
}

/** Tienda donde se compró: la que el usuario eligió o, si no, la que asignó el optimizador. */
export function tiendaDeCompra(item: ItemBase, ed: Edicion = {}): string | null {
  return ed.tiendaId ?? item.tienda_asignada_id;
}

/**
 * Convierte un ítem y lo editado en una fila de compra.
 * `precioNormal`: precio vigente del producto en la tienda (v_precio_actual), null si no hay.
 * Subtotal sin tocar: lo estimado por el optimizador (ya trae la promoción) mientras no se cambie
 * nada que lo afecte y no haya sustitución; si no, unidades × precio.
 */
export function armarFila(item: ItemBase, precioNormal: number | null, ed: Edicion = {}): FilaCompra {
  const sustituido = item.estado === 'sustituido';
  const unidades = ed.unidades !== undefined ? leerEntero(ed.unidades) : (item.unidades_a_comprar ?? 1);
  const precio = ed.precio !== undefined ? leerCantidad(ed.precio) : precioNormal;

  let subtotal: number | null;
  if (ed.subtotal !== undefined) subtotal = leerMonto(ed.subtotal);
  else if (
    !sustituido &&
    item.precio_estimado !== null &&
    ed.unidades === undefined &&
    ed.precio === undefined &&
    ed.tiendaId === undefined
  )
    subtotal = item.precio_estimado;
  else subtotal = unidades !== null && precio !== null ? Math.round(unidades * precio * 100) / 100 : null;

  return {
    itemId: item.id,
    sustituido,
    productoId: productoDeCompra(item),
    tiendaId: tiendaDeCompra(item, ed),
    unidades,
    precioUnitario: precio,
    subtotal,
    promocionId: sustituido ? null : item.promocion_id,
  };
}

/** Por qué una fila no puede registrarse (texto para el usuario), o null si está completa. */
export function problemaFila(f: FilaCompra): string | null {
  if (!f.productoId) return 'No sabemos qué producto compraste.';
  if (!f.tiendaId) return 'Elige la tienda.';
  if (f.unidades === null) return 'Las unidades deben ser un número entero mayor que cero.';
  if (f.unidades > LIMITES.unidadesMax) return `Máximo ${LIMITES.unidadesMax} unidades por producto.`;
  if (f.precioUnitario === null) return 'Falta el precio por unidad.';
  if (f.precioUnitario > LIMITES.precioMax) return 'El precio por unidad es demasiado alto.';
  if (f.subtotal === null || f.subtotal > LIMITES.presupuestoMax) return 'Revisa el subtotal.';
  return null;
}

/** Separa lo que se puede registrar (listo para la RPC) de lo que queda fuera. */
export function armarItemsRpc(filas: FilaCompra[]): { items: ItemRpc[]; fuera: FilaCompra[] } {
  const items: ItemRpc[] = [];
  const fuera: FilaCompra[] = [];
  for (const f of filas) {
    if (problemaFila(f) !== null) {
      fuera.push(f);
      continue;
    }
    items.push({
      producto_id: f.productoId!,
      tienda_id: f.tiendaId!,
      unidades: f.unidades!,
      precio_unitario: f.precioUnitario!,
      subtotal: f.subtotal!,
      promocion_id: f.promocionId,
    });
  }
  return { items, fuera };
}

/** Subtotal por tienda de las filas que se pueden registrar, en orden de aparición. */
export function totalesPorTienda(filas: FilaCompra[]): { tiendaId: string; subtotal: number }[] {
  const mapa = new Map<string, number>();
  for (const f of filas) {
    if (problemaFila(f) !== null) continue;
    mapa.set(f.tiendaId!, (mapa.get(f.tiendaId!) ?? 0) + f.subtotal!);
  }
  return [...mapa].map(([tiendaId, subtotal]) => ({ tiendaId, subtotal }));
}

export function totalCompra(filas: FilaCompra[]): number {
  return totalesPorTienda(filas).reduce((n, t) => n + t.subtotal, 0);
}

const ERRORES_RPC: [RegExp, string][] = [
  [/lista_cerrada/, 'Esta lista ya la terminó otra persona de tu hogar. Vuelve a Mi lista.'],
  [/lista_no_encontrada/, 'No encontramos esta lista. Puede que ya no exista.'],
  [/sin_items/, 'No hay nada para registrar. Marca algo como comprado primero.'],
  [/item_invalido/, 'Algún producto tiene datos que no sirven. Revisa las unidades, los precios y los subtotales.'],
  [/no_autenticado/, 'Tu sesión venció. Inicia sesión de nuevo.'],
];

/** Mensaje en español para el `error.message` de la RPC; null si no es uno de los conocidos. */
export function mensajeErrorTerminar(message: string | null | undefined): string | null {
  const texto = message ?? '';
  return ERRORES_RPC.find(([re]) => re.test(texto))?.[1] ?? null;
}

function aNumero(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return null;
}

/** Lee el Json que devuelve la RPC; null si no tiene la forma esperada. */
export function leerResultadoCompra(data: unknown): ResultadoCompra | null {
  if (typeof data !== 'object' || data === null) return null;
  const d = data as Record<string, unknown>;
  const compras = aNumero(d.compras);
  const total = aNumero(d.total);
  const ahorro = aNumero(d.ahorro);
  if (compras === null || total === null || ahorro === null) return null;
  return {
    compras,
    total,
    ahorro,
    tienda_referencia_id: typeof d.tienda_referencia_id === 'string' ? d.tienda_referencia_id : null,
  };
}

/** Frase honesta sobre el ahorro: no se infla, y si no hubo ahorro se dice. */
export function textoAhorro(ahorro: number, hayReferencia: boolean): string {
  const a = Math.round(ahorro);
  if (a > 0) return `Ahorraste ${formatearPrecio(a)} frente a tu tienda de siempre.`;
  if (a < 0)
    return `Esta vez pagaste ${formatearPrecio(-a)} más que en tu tienda de siempre. Lo tendremos en cuenta para tus próximas compras.`;
  return hayReferencia
    ? 'Esta vez no hubo ahorro frente a tu tienda de siempre.'
    : 'Todavía no tenemos una tienda de referencia para calcular tu ahorro. Con más compras registradas lo haremos.';
}
