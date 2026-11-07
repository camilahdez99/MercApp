type ErrorCrudo = { name?: string; message?: string; code?: string };

export type Resultado<T> = { ok: true; data: T } | { ok: false; error: string };

export const ERROR_GENERAL = 'Algo salió mal. Intenta de nuevo en un momento.';
const RED = 'No pudimos conectarnos. Revisa tu internet e intenta de nuevo.';

const NOMBRES_RED = ['AuthRetryableFetchError', 'FunctionsFetchError', 'FunctionsRelayError', 'AbortError'];
const TEXTO_RED = /network request failed|failed to fetch|load failed|fetch failed|networkerror|timed? ?out|abort/i;

// Excepciones propias (raise exception, P0001), con el texto de las migraciones.
const POR_RAISE: [RegExp, string][] = [
  [/no autenticado/i, 'Tu sesión venció. Inicia sesión de nuevo.'],
  [/nombre del hogar es obligatorio/i, 'Ponle un nombre a tu hogar.'],
  [/no eres miembro/i, 'No tienes acceso a este hogar.'],
  [/código inválido o vencido/i, 'Código inválido o vencido.'],
  [/grupo pertenece a otro hogar/i, 'Ese grupo es de otro hogar. Elige uno de este hogar.'],
  [/unidad .* no corresponde/i, 'Esa unidad no sirve para este grupo. Elige una compatible.'],
  [/hogares distintos|otro hogar/i, 'Esos datos son de otro hogar. Revisa lo que elegiste.'],
];

const POR_RESTRICCION: Record<string, string> = {
  grupos_equivalencia_hogar_id_nombre_key: 'Ya tienes un grupo con ese nombre.',
  uq_productos_codigo_barras: 'Ya tienes un producto con ese código de barras.',
  productos_grupo_id_fkey: 'Este grupo tiene productos. Muévelos o elimínalos primero.',
  lista_items_grupo_id_fkey: 'Este grupo está en una lista de mercado. Quítalo de la lista primero.',
  compra_items_producto_id_fkey: 'Este producto ya está en compras registradas, por eso no se puede eliminar.',
  lista_items_sustituto_id_fkey: 'Este producto se usó como sustituto en una lista, por eso no se puede eliminar.',
  precios_valor_check: 'El precio debe ser mayor que cero.',
  productos_cantidad_check: 'La cantidad debe ser mayor que cero.',
};

const POR_CODIGO: Record<string, string> = {
  // Postgres
  '23505': 'Ya existe un registro con esos datos.',
  '23502': 'Falta un dato obligatorio.',
  '23514': 'Revisa los datos: alguno no es válido.',
  '22P02': 'Revisa los datos: alguno tiene un formato incorrecto.',
  '22001': 'Ese texto es muy largo. Acórtalo un poco.',
  '22003': 'Ese número está fuera del rango permitido.',
  '42501': 'No tienes permiso para hacer esto en este hogar.',
  '57014': 'Esto tardó demasiado. Intenta de nuevo.',
  '40001': 'Hubo un cruce con otro cambio. Intenta de nuevo.',
  '40P01': 'Hubo un cruce con otro cambio. Intenta de nuevo.',
  // PostgREST
  PGRST116: 'No encontramos ese dato. Puede que alguien del hogar ya lo haya borrado.',
  PGRST301: 'Tu sesión venció. Inicia sesión de nuevo.',
  PGRST303: 'Tu sesión venció. Inicia sesión de nuevo.',
  PGRST000: 'El servicio no está disponible ahora. Intenta en un momento.',
  PGRST001: 'El servicio no está disponible ahora. Intenta en un momento.',
  PGRST002: 'El servicio no está disponible ahora. Intenta en un momento.',
  PGRST003: 'El servicio está ocupado. Intenta en un momento.',
  // Auth
  invalid_credentials: 'Correo o contraseña incorrectos.',
  email_not_confirmed: 'Aún no confirmas tu correo.',
  email_exists: 'Ya hay una cuenta con ese correo.',
  user_already_exists: 'Ya hay una cuenta con ese correo.',
  email_address_invalid: 'Ese correo no parece válido.',
  weak_password: 'Esa contraseña es muy débil. Usa al menos 6 caracteres.',
  same_password: 'La nueva contraseña debe ser distinta a la anterior.',
  otp_expired: 'El código venció o no es válido. Pide uno nuevo.',
  over_request_rate_limit: 'Demasiados intentos. Espera un momento e intenta de nuevo.',
  over_email_send_rate_limit: 'Ya enviamos varios correos. Espera unos minutos e intenta de nuevo.',
  signup_disabled: 'Por ahora no se pueden crear cuentas nuevas.',
  session_not_found: 'Tu sesión venció. Inicia sesión de nuevo.',
  session_expired: 'Tu sesión venció. Inicia sesión de nuevo.',
  refresh_token_not_found: 'Tu sesión venció. Inicia sesión de nuevo.',
};

// Auth a veces responde sin code.
const POR_TEXTO_AUTH: [RegExp, string][] = [
  [/invalid login credentials/i, POR_CODIGO.invalid_credentials],
  [/not confirmed/i, POR_CODIGO.email_not_confirmed],
  [/already (been )?registered/i, POR_CODIGO.email_exists],
  [/rate limit/i, POR_CODIGO.over_request_rate_limit],
  [/auth session missing/i, POR_CODIGO.session_not_found],
];

export function esErrorDeRed(error: unknown): boolean {
  const e = (error ?? {}) as ErrorCrudo;
  if (NOMBRES_RED.includes(e.name ?? '')) return true;
  return !e.code && TEXTO_RED.test(String(e.message ?? ''));
}

export function mensajeError(error: unknown, fallback: string = ERROR_GENERAL): string {
  const e = (error ?? {}) as ErrorCrudo;
  const code = e.code ?? '';
  const texto = String(e.message ?? '');

  if (esErrorDeRed(e)) return RED;
  if (code === 'P0001') {
    const hit = POR_RAISE.find(([re]) => re.test(texto));
    if (hit) return hit[1];
  }
  const restriccion = /constraint "([^"]+)"/.exec(texto)?.[1];
  if (restriccion && POR_RESTRICCION[restriccion]) return POR_RESTRICCION[restriccion];
  if (code === '23503') {
    return /update or delete on table/i.test(texto)
      ? 'No se puede eliminar porque tiene información asociada.'
      : 'Lo que elegiste ya no existe. Actualiza e intenta de nuevo.';
  }
  if (POR_CODIGO[code]) return POR_CODIGO[code];
  const auth = POR_TEXTO_AUTH.find(([re]) => re.test(texto));
  if (auth) return auth[1];

  if (typeof __DEV__ !== 'undefined' && __DEV__) console.warn('[mensajeError] sin mapear:', error);
  return fallback;
}

export async function aResultado<T>(
  op: PromiseLike<{ data: T | null; error: unknown }>,
  fallback?: string
): Promise<Resultado<T>> {
  try {
    const { data, error } = await op;
    if (error) return { ok: false, error: mensajeError(error, fallback) };
    if (data === null) return { ok: false, error: fallback ?? ERROR_GENERAL };
    return { ok: true, data };
  } catch (e) {
    return { ok: false, error: mensajeError(e, fallback) };
  }
}
