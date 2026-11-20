import { formatearPrecio } from '@/lib/formato';

/** Lo mínimo de una promoción para escribir su chip (columnas de `promociones`). */
export type DatosPromo = {
  tipo: string;
  valor: number | null;
  cantidad_requerida: number | null;
};

function numero(n: number): string {
  return String(Math.round(n * 100) / 100).replace('.', ',');
}

/**
 * Texto corto del chip de promoción: "2x1", "15 % de descuento", "a $4.500", "3 por $9.000".
 * Devuelve null si la promoción no trae los datos que su tipo necesita (mejor sin chip que uno engañoso).
 */
export function textoPromo(p: DatosPromo | null | undefined): string | null {
  if (!p) return null;
  switch (p.tipo) {
    case '2x1':
      return '2x1';
    case 'descuento_pct':
      return p.valor !== null && p.valor > 0 ? `${numero(p.valor)} % de descuento` : null;
    case 'precio_fijo':
      return p.valor !== null && p.valor > 0 ? `a ${formatearPrecio(p.valor)}` : null;
    case 'n_por_valor':
      return p.valor !== null && p.valor > 0 && p.cantidad_requerida !== null
        ? `${p.cantidad_requerida} por ${formatearPrecio(p.valor)}`
        : null;
    default:
      return null;
  }
}
