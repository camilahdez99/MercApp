import type { Href } from 'expo-router';
export const rutas = {
  registrarPrecio: (p: { tiendaId?: string; productoId?: string }) =>
    ({ pathname: '/precios/nuevo', params: p }) as unknown as Href,
  detalleProducto: (id: string) => `/productos/${id}` as Href,
  detalleTienda: (id: string) => `/tiendas/${id}` as Href,
};
