import type { Oferta } from '@/hooks/useComparador';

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

/** 5.2 -> "5,2%". */
export function formatearPorcentaje(valor: number): string {
  return `${String(Math.round(Math.abs(valor) * 10) / 10).replace('.', ',')}%`;
}

/** "Subió 5,2%" / "Bajó 3%" / null si no hay cambio. */
export function textoVariacion(variacion: number | null): string | null {
  if (variacion == null || variacion === 0) return null;
  return `${variacion > 0 ? 'Subió' : 'Bajó'} ${formatearPorcentaje(variacion)}`;
}
