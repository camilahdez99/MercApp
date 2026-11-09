import type { EscenarioSalida, ResultadoOptimizacion } from '@/hooks/useOptimizador';

type Tipo = EscenarioSalida['tipo'];
type TipoPromo = EscenarioSalida['promos_aplicadas'][number]['tipo'];

function lineasCubiertas(e: EscenarioSalida): number {
  return e.tiendas.reduce((n, t) => n + t.lineas.length, 0);
}

/**
 * Cuál escenario lleva el chip "Más barato". Gana el que cubre más ítems y, con la misma
 * cobertura, el de menor total. Con empate exacto no se marca ninguno. null = nada que marcar.
 */
export function escenarioMasBarato(r: ResultadoOptimizacion): Tipo | null {
  const a = r.una_tienda;
  const b = r.varias_tiendas;
  const ca = lineasCubiertas(a);
  const cb = lineasCubiertas(b);
  if (ca === 0 && cb === 0) return null;
  if (ca !== cb) return ca > cb ? a.tipo : b.tipo;
  if (a.total === b.total) return null;
  return a.total < b.total ? a.tipo : b.tipo;
}

/** true si ningún escenario pudo asignar nada (no hay tiendas activas o faltan precios). */
export function sinResultados(r: ResultadoOptimizacion): boolean {
  return lineasCubiertas(r.una_tienda) === 0 && lineasCubiertas(r.varias_tiendas) === 0;
}

export const ETIQUETA_PROMO: Record<TipoPromo, string> = {
  '2x1': '2x1',
  descuento_pct: 'Descuento',
  precio_fijo: 'Precio especial',
  n_por_valor: 'Combo',
};

/** Frase de dónde sale el ahorro (una línea, para que se entienda con qué se compara). */
export function textoReferencia(r: ResultadoOptimizacion, nombreTienda: string | null): string {
  if (r.referencia.modo === 'tienda') {
    return nombreTienda
      ? `El ahorro se compara con lo que costaría en ${nombreTienda}, tu tienda de referencia.`
      : 'El ahorro se compara con lo que costaría en tu tienda de referencia.';
  }
  return 'El ahorro se compara con el precio promedio entre tus tiendas.';
}

/** Según el signo del ahorro: se muestra "Ahorras $X", "Pagas $X más" o nada. */
export function tipoAhorro(ahorro: number | null): 'ahorro' | 'extra' | 'igual' | 'sin_dato' {
  if (ahorro === null) return 'sin_dato';
  if (ahorro > 0) return 'ahorro';
  if (ahorro < 0) return 'extra';
  return 'igual';
}
