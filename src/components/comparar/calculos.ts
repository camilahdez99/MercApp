import { esUnidad } from '@/components/productos/unidades';
import type { Oferta } from '@/hooks/useComparador';
import { unidadesAComprar } from '../../../supabase/functions/_shared/optimizador';

/** Una tienda sin dato de actividad se trata como activa (igual que el detalle del producto). */
export function esActiva(o: { tiendas: { activa: boolean } | null }): boolean {
  return o.tiendas?.activa ?? true;
}

/** Solo tiendas activas con precio normalizado, de la más barata a la más cara. */
export function ordenarPorPrecioUnidad(ofertas: Oferta[]): Oferta[] {
  return ofertas
    .filter((o) => esActiva(o) && o.precio_unidad_base != null)
    .sort((a, b) => (a.precio_unidad_base ?? 0) - (b.precio_unidad_base ?? 0));
}

export type Sustitucion = {
  oferta: Oferta;
  /** Ahorro en pesos comprando la misma cantidad que la presentación actual. */
  ahorro: number;
  /** Ahorro en porcentaje por unidad base. */
  porcentaje: number;
};

/**
 * Busca, dentro del mismo grupo, una oferta de OTRO producto más barata por unidad base
 * que la mejor oferta del producto actual. Devuelve null si no hay.
 */
export function buscarSustitucion(ofertasGrupo: Oferta[], productoId: string): Sustitucion | null {
  const ordenadas = ordenarPorPrecioUnidad(ofertasGrupo);
  const mia = ordenadas.find((o) => o.producto_id === productoId);
  if (!mia || mia.precio_unidad_base == null || mia.valor == null || mia.precio_unidad_base <= 0) return null;
  const otra = ordenadas.find((o) => o.producto_id !== productoId);
  if (!otra || otra.precio_unidad_base == null || otra.precio_unidad_base >= mia.precio_unidad_base) return null;
  // Cantidad en unidad base de la presentación actual: valor / precio por unidad base.
  const cantidadBase = mia.valor / mia.precio_unidad_base;
  const ahorro = (mia.precio_unidad_base - otra.precio_unidad_base) * cantidadBase;
  const porcentaje = ((mia.precio_unidad_base - otra.precio_unidad_base) / mia.precio_unidad_base) * 100;
  return { oferta: otra, ahorro, porcentaje };
}

/** Lo que el ítem de la lista necesita: cantidad y unidad (null = empaques). */
export type NecesidadLista = { cantidad: number; unidad: string | null };

export type SustitucionLista =
  | { tipo: 'ahorro'; oferta: Oferta; unidades: number; costo: number; ahorro: number }
  | { tipo: 'no_disponible'; oferta: Oferta; unidades: number; costo: number };

type OpcionCosto = { oferta: Oferta; productoId: string; unidades: number; costo: number };

/** Costo real de comprar la necesidad con esta oferta: paquetes necesarios por su precio. null si no se puede calcular. */
function costoDeOferta(o: Oferta, necesidad: NecesidadLista): OpcionCosto | null {
  if (!o.producto_id || o.valor == null || o.cantidad == null || !o.unidad || !esUnidad(o.unidad)) return null;
  const unidadNecesaria = necesidad.unidad;
  if (unidadNecesaria !== null && !esUnidad(unidadNecesaria)) return null;
  const unidades = unidadesAComprar(
    { cantidad: necesidad.cantidad, unidad: unidadNecesaria },
    { cantidad: o.cantidad, unidad: o.unidad }
  );
  if (unidades === null) return null;
  return { oferta: o, productoId: o.producto_id, unidades, costo: unidades * o.valor };
}

function masBarata(opciones: OpcionCosto[]): OpcionCosto | null {
  let mejor: OpcionCosto | null = null;
  for (const o of opciones) {
    if (
      mejor === null ||
      o.costo < mejor.costo ||
      (o.costo === mejor.costo && o.productoId < mejor.productoId)
    )
      mejor = o;
  }
  return mejor;
}

/**
 * Sustitución para un ítem de la lista (PRD §8.11), con el costo REAL de la cantidad pedida
 * (paquetes completos por precio), no con el precio por unidad. Ignora promociones.
 * - Sugiere otro producto solo si el costo total baja, y el ahorro es esa diferencia.
 * - Si el preferido no tiene oferta en ninguna tienda activa, ofrece la opción más barata del
 *   grupo, sin cifra de ahorro.
 */
export function buscarSustitucionLista(
  ofertasGrupo: Oferta[],
  preferidoId: string,
  necesidad: NecesidadLista
): SustitucionLista | null {
  const activas = ofertasGrupo.filter((o) => esActiva(o) && o.producto_id && o.valor != null);
  const delPreferido = activas.filter((o) => o.producto_id === preferidoId);
  const calculadas = activas.map((o) => costoDeOferta(o, necesidad)).filter((x): x is OpcionCosto => x !== null);

  if (delPreferido.length === 0) {
    const barata = masBarata(calculadas);
    return barata ? { tipo: 'no_disponible', oferta: barata.oferta, unidades: barata.unidades, costo: barata.costo } : null;
  }

  const mia = masBarata(calculadas.filter((x) => x.productoId === preferidoId));
  const otra = masBarata(calculadas.filter((x) => x.productoId !== preferidoId));
  if (!mia || !otra || otra.costo >= mia.costo) return null;
  return { tipo: 'ahorro', oferta: otra.oferta, unidades: otra.unidades, costo: otra.costo, ahorro: mia.costo - otra.costo };
}

/** 5.2 -> "5,2%". */
export function formatearPorcentaje(valor: number): string {
  return `${String(Math.round(Math.abs(valor) * 10) / 10).replace('.', ',')}%`;
}

/** "Subió 5,2%" / "Bajó 3%" / null si no hay cambio. */
export function textoVariacion(variacion: number | null): string | null {
  if (variacion == null || variacion === 0) return null;
  return `${variacion > 0 ? 'Subió' : 'Bajó'} ${formatearPorcentaje(variacion)}`;
}
