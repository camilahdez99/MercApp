// Unidades por tipo de medida. Debe coincidir con el trigger fn_validar_producto:
// peso -> g, kg · volumen -> ml, l · unidad -> und.
import type { TipoMedida, Unidad } from '@/types/database.types';

export const UNIDADES_POR_TIPO: Record<TipoMedida, Unidad[]> = {
  peso: ['g', 'kg'],
  volumen: ['ml', 'l'],
  unidad: ['und'],
};

export const ETIQUETA_TIPO: Record<TipoMedida, string> = {
  peso: 'Peso',
  volumen: 'Volumen',
  unidad: 'Unidades',
};

export const TIPOS_MEDIDA: TipoMedida[] = ['peso', 'volumen', 'unidad'];

export function esTipoMedida(valor: string): valor is TipoMedida {
  return valor === 'peso' || valor === 'volumen' || valor === 'unidad';
}

export function esUnidad(valor: string): valor is Unidad {
  return valor === 'g' || valor === 'kg' || valor === 'ml' || valor === 'l' || valor === 'und';
}

/** (500, 'g') -> "500 g" · (1.5, 'kg') -> "1,5 kg". */
export function formatearPresentacion(cantidad: number, unidad: string): string {
  return `${String(cantidad).replace('.', ',')} ${unidad}`;
}

/** dd/mm/aaaa, sin Intl. */
export function formatearFecha(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}
