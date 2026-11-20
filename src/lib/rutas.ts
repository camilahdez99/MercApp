import type { Href } from 'expo-router';
export const rutas = {
  registrarPrecio: (p: { tiendaId?: string; productoId?: string }) =>
    ({ pathname: '/precios/nuevo', params: p }) as unknown as Href,
  confirmarFoto: (p: { fotoPath: string; fechaFoto?: string }) =>
    ({ pathname: '/precios/confirmar-foto', params: p }) as unknown as Href,
  // Semana 7
  nuevaPromocion: (p: { tiendaId?: string; productoId?: string }) =>
    ({ pathname: '/promociones/nueva', params: p }) as unknown as Href,
  promociones: '/promociones' as Href,
  notificaciones: '/notificaciones' as Href,
  alertas: '/alertas' as Href,
  terminarCompra: (listaId: string) =>
    ({ pathname: '/terminar-compra', params: { listaId } }) as unknown as Href,
  estadisticas: '/estadisticas' as Href,
  presupuesto: '/presupuesto' as Href,
  detalleProducto: (id: string) => `/productos/${id}` as Href,
  detalleTienda: (id: string) => `/tiendas/${id}` as Href,
};
