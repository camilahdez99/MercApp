// Lógica pura de alertas y notificaciones (sin red ni React): fácil de probar.

export type TipoAlerta =
  | 'precio_minimo'
  | 'mas_barato_otra_tienda'
  | 'bajada'
  | 'subida_fuerte'
  | 'promo_nueva'
  | 'promo_por_vencer';

export type IconoAlerta =
  | 'trophy'
  | 'storefront'
  | 'trending-down'
  | 'trending-up'
  | 'pricetag'
  | 'time'
  | 'notifications';

export type MetaAlerta = {
  titulo: string;
  explicacion: string;
  icono: IconoAlerta;
  color: string;
  fondo: string;
  /** Solo bajada y subida_fuerte tienen umbral en %. */
  conUmbral: boolean;
};

export const UMBRAL_POR_DEFECTO = 10;
export const UMBRAL_MIN = 1;
export const UMBRAL_MAX = 90;

export const TIPOS_ALERTA: TipoAlerta[] = [
  'precio_minimo',
  'mas_barato_otra_tienda',
  'bajada',
  'subida_fuerte',
  'promo_nueva',
  'promo_por_vencer',
];

export const META_ALERTA: Record<TipoAlerta, MetaAlerta> = {
  precio_minimo: {
    titulo: 'Precio más bajo',
    explicacion: 'Te avisamos cuando un producto llega a su precio más bajo registrado.',
    icono: 'trophy',
    color: '#1E8E4F',
    fondo: '#E6F4EC',
    conUmbral: false,
  },
  mas_barato_otra_tienda: {
    titulo: 'Más barato en otra tienda',
    explicacion: 'Te avisamos cuando un producto de tu hogar está más barato en otra tienda.',
    icono: 'storefront',
    color: '#1E8E4F',
    fondo: '#E6F4EC',
    conUmbral: false,
  },
  bajada: {
    titulo: 'Bajada de precio',
    explicacion: 'Te avisamos cuando un precio baja más de este porcentaje.',
    icono: 'trending-down',
    color: '#1E8E4F',
    fondo: '#E6F4EC',
    conUmbral: true,
  },
  subida_fuerte: {
    titulo: 'Subida fuerte',
    explicacion: 'Te avisamos cuando un precio sube más de este porcentaje.',
    icono: 'trending-up',
    color: '#D64545',
    fondo: '#FBEAEA',
    conUmbral: true,
  },
  promo_nueva: {
    titulo: 'Promoción nueva',
    explicacion: 'Te avisamos cuando alguien del hogar registra una promoción.',
    icono: 'pricetag',
    color: '#E8872E',
    fondo: '#FDF0E1',
    conUmbral: false,
  },
  promo_por_vencer: {
    titulo: 'Promoción por vencer',
    explicacion: 'Te avisamos cuando una promoción está por terminar.',
    icono: 'time',
    color: '#E8872E',
    fondo: '#FDF0E1',
    conUmbral: false,
  },
};

const META_DESCONOCIDA: MetaAlerta = {
  titulo: 'Alerta',
  explicacion: '',
  icono: 'notifications',
  color: '#6B7280',
  fondo: '#F1F2F1',
  conUmbral: false,
};

export function esTipoAlerta(tipo: string): tipo is TipoAlerta {
  return (TIPOS_ALERTA as string[]).includes(tipo);
}

/** Metadatos de un tipo; si llega uno desconocido, uno genérico. */
export function metaDeTipo(tipo: string): MetaAlerta {
  return esTipoAlerta(tipo) ? META_ALERTA[tipo] : META_DESCONOCIDA;
}

/** Texto del globo de la campana: vacío si no hay, "9+" si pasa de 9. */
export function textoContador(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '';
  return n > 9 ? '9+' : String(Math.floor(n));
}

/** Etiqueta accesible de la campana. */
export function etiquetaCampana(n: number): string {
  const c = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  return c === 0 ? 'Alertas, sin leer: ninguna' : `Alertas, ${c} sin leer`;
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function inicioDelDia(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** "ahora mismo", "hace 5 min", "hace 3 h", "ayer", "hace 4 días", "3 nov". */
export function fechaRelativa(fecha: string | Date, ahora: Date = new Date()): string {
  const f = typeof fecha === 'string' ? new Date(fecha) : fecha;
  if (Number.isNaN(f.getTime())) return '';
  const difMs = ahora.getTime() - f.getTime();
  if (difMs < 60_000) return 'ahora mismo';
  const min = Math.floor(difMs / 60_000);
  if (min < 60) return `hace ${min} min`;
  const dias = Math.round((inicioDelDia(ahora) - inicioDelDia(f)) / 86_400_000);
  if (dias === 0) return `hace ${Math.floor(min / 60)} h`;
  if (dias === 1) return 'ayer';
  if (dias < 7) return `hace ${dias} días`;
  const base = `${f.getDate()} ${MESES[f.getMonth()]}`;
  return f.getFullYear() === ahora.getFullYear() ? base : `${base} ${f.getFullYear()}`;
}

export type ResultadoUmbral = { ok: true; valor: number } | { ok: false; error: string };

/** Acepta "15" o "15 %": entero entre 1 y 90. */
export function validarUmbral(entrada: string | number): ResultadoUmbral {
  const texto = String(entrada).trim().replace(/\s*%$/, '');
  if (texto === '' || !/^\d+$/.test(texto)) {
    return { ok: false, error: `Escribe un número entero entre ${UMBRAL_MIN} y ${UMBRAL_MAX}.` };
  }
  const valor = Number(texto);
  if (valor < UMBRAL_MIN || valor > UMBRAL_MAX) {
    return { ok: false, error: `El porcentaje debe estar entre ${UMBRAL_MIN} y ${UMBRAL_MAX}.` };
  }
  return { ok: true, valor };
}

export type FilaConfig = { tipo: string; activa: boolean; umbral_pct: number | null };
export type ConfigAlerta = { tipo: TipoAlerta; activa: boolean; umbral: number };

/** Une lo guardado con los valores por defecto: sin fila = activa y 10 %. */
export function combinarConfig(filas: readonly FilaConfig[] | null | undefined): ConfigAlerta[] {
  const porTipo = new Map((filas ?? []).map((f) => [f.tipo, f]));
  return TIPOS_ALERTA.map((tipo) => {
    const f = porTipo.get(tipo);
    const umbral = f?.umbral_pct != null && f.umbral_pct > 0 ? f.umbral_pct : UMBRAL_POR_DEFECTO;
    return { tipo, activa: f ? f.activa : true, umbral };
  });
}
