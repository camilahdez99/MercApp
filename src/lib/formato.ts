// Formato de precios en pesos colombianos, sin Intl (no es fiable en Hermes/Android).

/** 8500 -> "$8.500". Redondea a pesos enteros. */
export function formatearPrecio(valor: number): string {
  if (!Number.isFinite(valor)) return '$0';
  const entero = Math.round(Math.abs(valor)).toString();
  const conPuntos = entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${valor < 0 ? '-' : ''}$${conPuntos}`;
}

/** (17000, 'kg') -> "$17.000/kg". */
export function formatearPrecioUnidad(valor: number, unidadBase: string): string {
  return `${formatearPrecio(valor)}/${unidadBase}`;
}
