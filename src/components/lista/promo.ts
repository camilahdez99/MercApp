import { textoPromo as textoPromoBase } from '@/lib/promociones';

/** Lo mínimo de una promoción para escribir su chip (columnas de `promociones`). */
export type DatosPromo = {
  tipo: string;
  valor: number | null;
  cantidad_requerida: number | null;
};

/**
 * Texto corto del chip de promoción en Mi lista ("2x1", "15 % de descuento", "a $4.500",
 * "3 por $9.000"), con el mismo formato que el resto de la app (`src/lib/promociones.ts`).
 * Devuelve null si la promoción no trae los datos que su tipo necesita (mejor sin chip que uno engañoso).
 */
export function textoPromo(p: DatosPromo | null | undefined): string | null {
  if (!p) return null;
  const completa =
    p.tipo === '2x1' ||
    ((p.tipo === 'descuento_pct' || p.tipo === 'precio_fijo') && p.valor !== null && p.valor > 0) ||
    (p.tipo === 'n_por_valor' && p.valor !== null && p.valor > 0 && p.cantidad_requerida !== null);
  return completa ? textoPromoBase(p) : null;
}
