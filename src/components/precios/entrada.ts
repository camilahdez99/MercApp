// Lectura de lo que se escribe en el formulario de precio. Funciones puras.

const MAX_DIGITOS = 9;

function partes(texto: string): { entero: string; decimales: string | null } {
  const limpio = texto.replace(/[^\d,]/g, '');
  const coma = limpio.indexOf(',');
  const crudo = coma < 0 ? limpio : limpio.slice(0, coma);
  const entero = crudo.replace(/^0+(?=\d)/, '').slice(0, MAX_DIGITOS);
  const decimales = coma < 0 ? null : limpio.slice(coma + 1).replace(/,/g, '').slice(0, 2);
  return { entero, decimales };
}

/**
 * Da formato mientras se escribe: el punto es SIEMPRE separador de miles y la coma es el decimal.
 * "8500" -> "8.500" · "8.500" -> "8.500" · "1234,5" -> "1.234,5".
 */
export function formatearEntradaPrecio(texto: string): string {
  const { entero, decimales } = partes(texto);
  const conPuntos = entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return decimales === null ? conPuntos : `${conPuntos || '0'},${decimales}`;
}

/** "8.500" -> 8500 · "8.500,50" -> 8500.5 · vacío o cero -> null. */
export function leerPrecio(texto: string): number | null {
  const { entero, decimales } = partes(texto);
  if (!entero && !decimales) return null;
  const valor = Number(`${entero || '0'}${decimales ? `.${decimales}` : ''}`);
  return Number.isFinite(valor) && valor > 0 ? valor : null;
}

/** dd/mm/aaaa mientras se escribe: solo dígitos, con diagonales automáticas. */
export function formatearEntradaFecha(texto: string): string {
  const d = texto.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

export type LecturaFecha =
  | { tipo: 'vacia' }
  | { tipo: 'invalida'; error: string }
  | { tipo: 'ok'; iso: string };

/** Fecha opcional. Vacía = ahora (la pone la base de datos). No se permiten fechas futuras. */
export function leerFecha(texto: string, ahora: Date = new Date()): LecturaFecha {
  if (!texto.trim()) return { tipo: 'vacia' };
  const invalida: LecturaFecha = {
    tipo: 'invalida',
    error: 'Escribe la fecha así: día/mes/año, por ejemplo 25/03/2026.',
  };
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto.trim());
  if (!m) return invalida;
  const dia = Number(m[1]);
  const mes = Number(m[2]);
  const anio = Number(m[3]);
  const fecha = new Date(anio, mes - 1, dia, 12, 0, 0);
  if (fecha.getFullYear() !== anio || fecha.getMonth() !== mes - 1 || fecha.getDate() !== dia || anio < 2000)
    return invalida;
  // Hoy es válido a cualquier hora, aunque las 12:00 aún no hayan llegado.
  if (fecha.toDateString() === ahora.toDateString()) return { tipo: 'ok', iso: ahora.toISOString() };
  if (fecha.getTime() > ahora.getTime()) return { tipo: 'invalida', error: 'La fecha no puede ser futura.' };
  return { tipo: 'ok', iso: fecha.toISOString() };
}
