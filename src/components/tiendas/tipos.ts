import type { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';

export type IconoNombre = ComponentProps<typeof Ionicons>['name'];

// Valores del check de `tiendas.tipo` (scripts/02_tablas.sql).
export const TIPOS_TIENDA = [
  { valor: 'supermercado', etiqueta: 'Supermercado', icono: 'cart-outline' },
  { valor: 'tienda_barrio', etiqueta: 'Tienda de barrio', icono: 'home-outline' },
  { valor: 'minimercado', etiqueta: 'Minimercado', icono: 'basket-outline' },
  { valor: 'descuento', etiqueta: 'Tienda de descuento', icono: 'pricetag-outline' },
  { valor: 'otro', etiqueta: 'Otro', icono: 'storefront-outline' },
] as const satisfies readonly { valor: string; etiqueta: string; icono: IconoNombre }[];

export function etiquetaTipo(tipo: string): string {
  return TIPOS_TIENDA.find((t) => t.valor === tipo)?.etiqueta ?? 'Otro';
}

export function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  return ((partes[0]?.[0] ?? '?') + (partes[1]?.[0] ?? '')).toUpperCase();
}
