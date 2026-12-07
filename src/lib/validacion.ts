// Validación de entradas de usuario (funciones puras, sin React).
// Los LIMITES deben coincidir EXACTO con las restricciones CHECK de la base de datos.
// Cada validador devuelve un mensaje de error en español (o null si el valor es válido).
import { DIGITOS_CODIGO } from '@/lib/codigo';

export const LIMITES = {
  nombrePersona: 60,
  nombreHogar: 60,
  nombreTienda: 80,
  direccion: 200,
  nombreProducto: 120,
  marca: 60,
  nombreGrupo: 80,
  nombreLista: 80,
  descripcionPromo: 200,
  correo: 254,
  contrasenaMin: 8,
  contrasenaMax: 20, // contraseñas nuevas (registro y restablecer)
  contrasenaBytesMax: 72, // límite de bcrypt en Supabase Auth; se usa al iniciar sesión
  codigoBarrasMin: 8,
  codigoBarrasMax: 14,
  precioMax: 100_000_000, // pesos
  cantidadCaracteres: 3, // campos de cantidad: máximo 3 caracteres (hasta 999)
  cantidadProductoMax: 999,
  cantidadListaMax: 999,
  unidadesMax: 999,
  presupuestoMax: 1_000_000_000,
  umbralPctMax: 100,
  codigoInvitacion: 6,
} as const;

const CONTROL = /[\u0000-\u001F\u007F]/;

/** Cuenta caracteres reales (un emoji cuenta 1). */
function largo(s: string): number {
  return [...s].length;
}

function miles(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function capitalizar(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function validarTexto(
  valor: string | null | undefined,
  opts: { campo: string; max: number; obligatorio?: boolean }
): string | null {
  const t = (valor ?? '').trim();
  if (t.length === 0) {
    return opts.obligatorio ? `Escribe ${opts.campo}.` : null;
  }
  if (CONTROL.test(t)) return `${capitalizar(opts.campo)} tiene caracteres que no podemos guardar.`;
  if (largo(t) > opts.max) return `${capitalizar(opts.campo)} es muy largo: máximo ${opts.max} caracteres.`;
  return null;
}

export function validarCorreo(valor: string | null | undefined): string | null {
  const t = (valor ?? '').trim();
  if (!t) return 'Escribe tu correo.';
  if (t.length > LIMITES.correo) return `El correo es muy largo: máximo ${LIMITES.correo} caracteres.`;
  if (!/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(t) || CONTROL.test(t))
    return 'Revisa tu correo: debe verse como nombre@ejemplo.com.';
  return null;
}

function bytesUtf8(s: string): number {
  return new TextEncoder().encode(s).length;
}

export function validarContrasenaNueva(valor: string | null | undefined): string | null {
  const v = valor ?? '';
  if (!v) return 'Escribe una contraseña.';
  if (largo(v) < LIMITES.contrasenaMin)
    return `La contraseña debe tener al menos ${LIMITES.contrasenaMin} caracteres.`;
  if (largo(v) > LIMITES.contrasenaMax)
    return `La contraseña es muy larga: máximo ${LIMITES.contrasenaMax} caracteres.`;
  if (bytesUtf8(v) > LIMITES.contrasenaBytesMax)
    return 'La contraseña tiene demasiados emojis o símbolos especiales. Usa letras y números.';
  if (!/\p{L}/u.test(v) || !/\d/.test(v)) return 'Usa letras y números en tu contraseña.';
  return null;
}

/** En el login no se exigen reglas nuevas (ni el tope de 20) para no bloquear cuentas creadas antes. */
export function validarContrasenaLogin(valor: string | null | undefined): string | null {
  const v = valor ?? '';
  if (!v) return 'Escribe tu contraseña.';
  if (bytesUtf8(v) > LIMITES.contrasenaBytesMax) return 'Esa contraseña es muy larga. Revisa que sea la correcta.';
  return null;
}

/**
 * "4.500" -> 4500 · "4500" -> 4500 · "4.500,50" -> 4500.5 · "12,5" -> 12.5.
 * El punto es separador de miles y la coma el decimal (máx. 2 decimales).
 * Rechaza letras, notación científica, negativos, Infinity, NaN y vacío.
 */
export function parsearNumero(texto: string | null | undefined): number | null {
  if (typeof texto !== 'string') return null;
  const t = texto.trim();
  if (!t) return null;
  if (!/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(t)) return null;
  const n = Number(t.replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/** Texto escrito por la persona, o un número ya leído por el formulario. */
type EntradaNumerica = string | number | null | undefined;

function validarNumeroEnRango(
  texto: EntradaNumerica,
  opts: { campo: string; max: number; entero?: boolean; mensajeMax: string }
): string | null {
  if (typeof texto !== 'number' && !(texto ?? '').trim()) return `Escribe ${opts.campo}.`;
  if (typeof texto === 'string' && /^\s*-/.test(texto)) return `${capitalizar(opts.campo)} debe ser mayor que cero.`;
  const n = typeof texto === 'number' ? (Number.isFinite(texto) ? texto : null) : parsearNumero(texto);
  if (n === null) return `${capitalizar(opts.campo)} debe ser un número, por ejemplo 4.500.`;
  if (opts.entero && !Number.isInteger(n)) return `${capitalizar(opts.campo)} debe ser un número entero.`;
  if (n <= 0) return `${capitalizar(opts.campo)} debe ser mayor que cero.`;
  if (n > opts.max) return opts.mensajeMax;
  return null;
}

export function validarPrecio(texto: EntradaNumerica): string | null {
  return validarNumeroEnRango(texto, {
    campo: 'el precio',
    max: LIMITES.precioMax,
    mensajeMax: `El precio es demasiado alto: máximo $${miles(LIMITES.precioMax)}.`,
  });
}

export function validarCantidadProducto(texto: EntradaNumerica): string | null {
  return validarNumeroEnRango(texto, {
    campo: 'la cantidad',
    max: LIMITES.cantidadProductoMax,
    mensajeMax: `La cantidad es demasiado alta: máximo ${miles(LIMITES.cantidadProductoMax)}.`,
  });
}

export function validarCantidadLista(texto: EntradaNumerica): string | null {
  return validarNumeroEnRango(texto, {
    campo: 'la cantidad',
    max: LIMITES.cantidadListaMax,
    mensajeMax: `La cantidad es demasiado alta: máximo ${miles(LIMITES.cantidadListaMax)}.`,
  });
}

export function validarUnidades(texto: EntradaNumerica): string | null {
  return validarNumeroEnRango(texto, {
    campo: 'las unidades',
    max: LIMITES.unidadesMax,
    entero: true,
    mensajeMax: `Máximo ${LIMITES.unidadesMax} unidades.`,
  });
}

export function validarPresupuesto(texto: EntradaNumerica): string | null {
  return validarNumeroEnRango(texto, {
    campo: 'el presupuesto',
    max: LIMITES.presupuestoMax,
    mensajeMax: `El presupuesto es demasiado alto: máximo $${miles(LIMITES.presupuestoMax)}.`,
  });
}

export function validarUmbral(texto: EntradaNumerica): string | null {
  return validarNumeroEnRango(texto, {
    campo: 'el porcentaje',
    max: LIMITES.umbralPctMax,
    mensajeMax: `El porcentaje no puede pasar de ${LIMITES.umbralPctMax}.`,
  });
}

/** Opcional: vacío es válido; si viene, solo dígitos (8 a 14). */
export function validarCodigoBarras(valor: string | null | undefined): string | null {
  const t = (valor ?? '').trim();
  if (!t) return null;
  if (!/^\d+$/.test(t)) return 'El código de barras solo lleva números.';
  if (t.length < LIMITES.codigoBarrasMin || t.length > LIMITES.codigoBarrasMax)
    return `El código de barras debe tener entre ${LIMITES.codigoBarrasMin} y ${LIMITES.codigoBarrasMax} números.`;
  return null;
}

export function normalizarCodigoInvitacion(valor: string | null | undefined): string {
  return (valor ?? '').trim().toUpperCase();
}

export function validarCodigoInvitacion(valor: string | null | undefined): string | null {
  const t = normalizarCodigoInvitacion(valor);
  if (!t) return 'Escribe el código de invitación.';
  if (!/^[A-Z0-9]{6}$/.test(t))
    return `El código de invitación tiene ${LIMITES.codigoInvitacion} letras o números.`;
  return null;
}

export function validarCodigoOtp(valor: string | null | undefined): string | null {
  const t = (valor ?? '').trim();
  if (!t) return 'Escribe el código que te enviamos.';
  if (!new RegExp(`^\\d{${DIGITOS_CODIGO}}$`).test(t))
    return `El código tiene ${DIGITOS_CODIGO} números. Revisa tu correo.`;
  return null;
}

export type EntradaPromocion = {
  tipo: string;
  valor: number | null;
  cantidad_requerida: number | null;
  /** Fechas ISO (AAAA-MM-DD), comparables como texto. */
  inicio: string;
  fin: string;
};

export function validarPromocion(p: EntradaPromocion): string | null {
  const { tipo, valor } = p;
  if (tipo === '2x1') {
    if (valor != null) return 'La promoción 2x1 no lleva valor.';
  } else if (tipo === 'descuento_pct') {
    if (valor == null || !Number.isFinite(valor) || valor <= 0 || valor >= 100)
      return 'Escribe un porcentaje mayor que 0 y menor que 100.';
  } else if (tipo === 'precio_fijo') {
    if (valor == null || !Number.isFinite(valor) || valor <= 0) return 'Escribe un precio mayor que cero.';
    if (valor > LIMITES.precioMax) return `El precio es demasiado alto: máximo $${miles(LIMITES.precioMax)}.`;
  } else if (tipo === 'n_por_valor') {
    if (valor == null || !Number.isFinite(valor) || valor <= 0)
      return 'Escribe el precio total, mayor que cero.';
    if (valor > LIMITES.precioMax) return `El precio es demasiado alto: máximo $${miles(LIMITES.precioMax)}.`;
    const c = p.cantidad_requerida;
    if (c == null || !Number.isInteger(c) || c < 2) return 'Escribe cuántas unidades hay que llevar (2 o más).';
    if (c > LIMITES.unidadesMax) return `Máximo ${LIMITES.unidadesMax} unidades.`;
  } else {
    return 'Elige qué tipo de promoción es.';
  }
  if (!p.inicio || !p.fin) return 'Escribe las fechas de inicio y fin.';
  if (p.fin < p.inicio) return 'La promoción no puede terminar antes de empezar.';
  return null;
}

/**
 * Limpia lo que se escribe en un campo de cantidad mientras se teclea:
 * quita letras, signos y el "-", deja una sola coma decimal (el punto se toma
 * como coma) y corta a LIMITES.cantidadCaracteres. Con `decimales: false`,
 * solo dígitos (unidades enteras).
 */
export function filtrarCantidad(texto: string, opts: { decimales?: boolean } = {}): string {
  const decimales = opts.decimales ?? true;
  let t = (texto ?? '').replace(/\./g, ',');
  t = decimales ? t.replace(/[^\d,]/g, '') : t.replace(/\D/g, '');
  const coma = t.indexOf(',');
  if (coma !== -1) t = t.slice(0, coma + 1) + t.slice(coma + 1).replace(/,/g, '');
  return t.slice(0, LIMITES.cantidadCaracteres);
}

/**
 * Para que una cantidad leída (p. ej. por la IA) quepa en 3 caracteres:
 * 1000 g pasa a 1 kg y 1500 ml a 1,5 l.
 */
export function ajustarCantidadEmpaque<U extends string>(
  cantidad: number,
  unidad: U | null
): { cantidad: number; unidad: U | 'kg' | 'l' | null } {
  if (cantidad >= 1000 && (unidad === 'g' || unidad === 'ml')) {
    return { cantidad: cantidad / 1000, unidad: unidad === 'g' ? 'kg' : 'l' };
  }
  return { cantidad, unidad };
}
