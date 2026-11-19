// Errores de la función `leer-etiqueta`, traducidos a mensajes claros. Funciones puras.
import type { CodigoErrorEtiqueta } from '../../supabase/functions/_shared/etiqueta';

export const MENSAJES_ETIQUETA: Record<CodigoErrorEtiqueta, string> = {
  no_autenticado: 'Tu sesión venció. Inicia sesión de nuevo.',
  peticion_invalida: 'No pudimos procesar esa foto.',
  foto_no_encontrada: 'No encontramos la foto que subiste.',
  foto_muy_grande: 'La foto pesa demasiado.',
  ia_no_configurada: 'La lectura automática no está disponible por ahora.',
  ia_sin_cupo: 'La lectura automática llegó a su límite de hoy.',
  ia_fallo: 'No pudimos leer bien esta etiqueta.',
  no_es_etiqueta: 'Esa foto no parece una etiqueta de precio.',
  interno: 'Algo salió mal al leer la etiqueta.',
};

const CODIGOS = Object.keys(MENSAJES_ETIQUETA);

export function esCodigoEtiqueta(c: unknown): c is CodigoErrorEtiqueta {
  return typeof c === 'string' && CODIGOS.includes(c);
}

/** Mensaje para el usuario; siempre invita a seguir a mano (nunca se le bloquea). */
export function mensajeLectura(code: CodigoErrorEtiqueta | null): string {
  const base = code ? MENSAJES_ETIQUETA[code] : 'No pudimos leer la etiqueta ahora.';
  return `${base} Ayúdanos a corregirla: completa los datos tú mismo.`;
}

export type ErrorFuncion = { nombre?: string; status?: number; body?: unknown };

/**
 * ¿La función aún no está desplegada? Es 404 sin un `code` propio del contrato
 * (la plataforma responde NOT_FOUND), o un fallo de red/relay al invocarla.
 */
export function funcionNoDesplegada({ nombre, status, body }: ErrorFuncion): boolean {
  if (nombre === 'FunctionsFetchError' || nombre === 'FunctionsRelayError') return true;
  if (status === 404) {
    const code = (body as { code?: unknown } | null | undefined)?.code;
    return !esCodigoEtiqueta(code);
  }
  return false;
}
