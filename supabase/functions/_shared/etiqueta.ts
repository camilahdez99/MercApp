/**
 * Contrato de la Edge Function `leer-etiqueta` (semana 6).
 *
 * Módulo puro (sin Deno, npm ni `src/`): lo importan la función y la app, igual que
 * `optimizador.ts`. Aquí van solo tipos y utilidades sin red. La validación y el
 * cálculo de confianza propios se agregan en este mismo archivo (tarea T1).
 *
 * Flujo: la app sube la foto al bucket privado `etiquetas` en `{hogar_id}/{uuid}.jpg`
 * y llama a la función con `{ foto_path }`. La función corre como el usuario (RLS del
 * bucket), descarga la foto, la manda a Gemini Flash y devuelve `RespuestaEtiqueta`.
 * Nada se guarda en `precios` hasta que el usuario confirma en la app.
 */

export type UnidadEtiqueta = 'g' | 'kg' | 'ml' | 'l' | 'und';

export const UNIDADES_ETIQUETA: readonly UnidadEtiqueta[] = ['g', 'kg', 'ml', 'l', 'und'];

/** Lo que se leyó en la etiqueta. `null` cuando el campo no se ve o no se pudo leer. */
export type LecturaEtiqueta = {
  nombre: string | null; // "Arroz blanco"
  marca: string | null; // "Diana"
  cantidad: number | null; // 500 (en `unidad`)
  unidad: UnidadEtiqueta | null;
  precio: number | null; // pesos enteros, 4500 (en la etiqueta "$4.500")
  precio_unidad_etiqueta: string | null; // texto tal cual, "$9 / g" o "Precio x kg $9.000"
  tienda_detectada: string | null; // texto de la tienda si aparece en la etiqueta
};

export type CampoLectura = keyof LecturaEtiqueta;

export const CAMPOS_LECTURA: readonly CampoLectura[] = [
  'nombre',
  'marca',
  'cantidad',
  'unidad',
  'precio',
  'precio_unidad_etiqueta',
  'tienda_detectada',
];

/** Confianza por campo, de 0 a 1. Combina la del modelo con chequeos propios. */
export type ConfianzaLectura = Record<CampoLectura, number>;

/** Umbrales para el punto de color del formulario de confirmación. */
export const CONFIANZA_ALTA = 0.8; // verde
export const CONFIANZA_MEDIA = 0.5; // naranja; por debajo, rojo y campo a revisar

export type ProductoSugerido = { id: string; nombre: string; similitud: number };

export type SugerenciasEtiqueta = {
  /** Tienda activa del hogar más parecida a `tienda_detectada`, si supera el umbral. */
  tienda_id: string | null;
  /** Hasta 5 productos del hogar, de la RPC `sugerir_productos`, mayor similitud primero. */
  productos: ProductoSugerido[];
};

/** Cuerpo del POST a `leer-etiqueta`. */
export type PeticionEtiqueta = { foto_path: string };

/** Respuesta 200. */
export type RespuestaEtiqueta = {
  lectura: LecturaEtiqueta;
  confianza: ConfianzaLectura;
  sugerencias: SugerenciasEtiqueta;
  /** Modelo que hizo la lectura, para `lectura_ia` y para medir acierto. */
  modelo: string;
};

/** Errores (status 4xx/5xx), cuerpo `{ code, mensaje? }`. La app traduce `code` a español. */
export type CodigoErrorEtiqueta =
  | 'no_autenticado' // 401: falta o es inválido el Authorization
  | 'peticion_invalida' // 400: falta foto_path o no tiene la forma {hogar}/{archivo}
  | 'foto_no_encontrada' // 404: no existe o el RLS no la deja leer
  | 'foto_muy_grande' // 413
  | 'ia_no_configurada' // 500: falta GEMINI_API_KEY
  | 'ia_sin_cupo' // 429: cupo de Gemini agotado
  | 'ia_fallo' // 502: error o respuesta no válida del modelo
  | 'no_es_etiqueta' // 422: la foto no parece una etiqueta de precio
  | 'interno'; // 500

export type ErrorEtiqueta = { code: CodigoErrorEtiqueta; mensaje?: string };

/** `{hogar_id}/{archivo}` con hogar_id uuid. Devuelve el hogar o null. */
export function hogarDeFotoPath(fotoPath: string): string | null {
  const m = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/[^/]+\.(jpe?g|png|webp|heic)$/i.exec(
    fotoPath
  );
  return m ? m[1].toLowerCase() : null;
}

/** Lectura vacía: sirve de base cuando la IA falla y el usuario sigue a mano. */
export function lecturaVacia(): LecturaEtiqueta {
  return {
    nombre: null,
    marca: null,
    cantidad: null,
    unidad: null,
    precio: null,
    precio_unidad_etiqueta: null,
    tienda_detectada: null,
  };
}

/**
 * Respuesta simulada que cumple el contrato. La app la usa mientras la función no
 * esté desplegada (y en pruebas). No inventa ids de productos.
 */
export function respuestaSimulada(): RespuestaEtiqueta {
  return {
    lectura: {
      nombre: 'Arroz blanco',
      marca: 'Diana',
      cantidad: 500,
      unidad: 'g',
      precio: 4500,
      precio_unidad_etiqueta: '$9 / g',
      tienda_detectada: null,
    },
    confianza: {
      nombre: 0.9,
      marca: 0.85,
      cantidad: 0.8,
      unidad: 0.9,
      precio: 0.95,
      precio_unidad_etiqueta: 0.6,
      tienda_detectada: 0,
    },
    sugerencias: { tienda_id: null, productos: [] },
    modelo: 'simulado',
  };
}

// ---------------------------------------------------------------------------
// Parseo, normalización y confianza (T1). Funciones puras, sin red.
// ---------------------------------------------------------------------------

/** Rango plausible de un precio de etiqueta, en pesos colombianos. */
export const PRECIO_MIN = 50;
export const PRECIO_MAX = 2_000_000;
/** Diferencia máxima tolerada entre el precio por unidad de la etiqueta y el calculado. */
export const TOLERANCIA_PRECIO_UNIDAD = 0.15;

/** Un campo tal como lo devuelve el modelo: valor (o null) y su confianza 0–1. */
export type CampoModelo = { valor: unknown; confianza: unknown };

/** Salida cruda del modelo (forma pedida en el `responseSchema`). */
export type SalidaModelo = {
  es_etiqueta: boolean;
  campos: Partial<Record<CampoLectura, CampoModelo>>;
};

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function numeroConfianza(x: unknown): number {
  const n = typeof x === 'number' ? x : typeof x === 'string' ? Number(x.replace(',', '.')) : NaN;
  return Number.isFinite(n) ? clamp01(n) : 0;
}

/** Texto recortado; vacío o "null"/"n/a" → null. */
export function limpiarTexto(x: unknown): string | null {
  if (typeof x !== 'string') return null;
  const t = x.replace(/\s+/g, ' ').trim();
  if (t === '' || /^(null|n\/?a|ninguno|none|-+)$/i.test(t)) return null;
  return t;
}

/**
 * Número desde texto con formato colombiano o anglosajón:
 * "4.500" → 4500, "$ 4.500,00" → 4500, "4500" → 4500, "1,5" → 1.5, "4500.00" → 4500.
 * Con un solo separador repetido o seguido de exactamente 3 dígitos se toma como miles.
 */
export function parsearNumero(x: unknown): number | null {
  if (typeof x === 'number') return Number.isFinite(x) ? x : null;
  if (typeof x !== 'string') return null;
  const m = /\d[\d.,\s]*/.exec(x.replace(/ /g, ' '));
  if (!m) return null;
  let s = m[0].replace(/\s+/g, '').replace(/[.,]+$/, '');
  if (s === '') return null;
  const puntos = (s.match(/\./g) ?? []).length;
  const comas = (s.match(/,/g) ?? []).length;
  if (puntos > 0 && comas > 0) {
    // El último separador es el decimal; el otro es de miles.
    const decimal = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ',';
    const miles = decimal === '.' ? ',' : '.';
    s = s.split(miles).join('').replace(decimal, '.');
  } else if (puntos + comas > 0) {
    const sep = puntos > 0 ? '.' : ',';
    const cuantos = puntos + comas;
    const despues = s.length - s.lastIndexOf(sep) - 1;
    if (cuantos > 1 || despues === 3) s = s.split(sep).join('');
    else s = s.replace(sep, '.');
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Precio a pesos enteros. null si no se entiende o es ≤ 0. */
export function parsearPrecio(x: unknown): number | null {
  const n = parsearNumero(x);
  if (n === null) return null;
  const p = Math.round(n);
  return p > 0 ? p : null;
}

/** Cantidad positiva (acepta "1,5" y "500 g" → 500). */
export function parsearCantidad(x: unknown): number | null {
  const n = parsearNumero(x);
  return n !== null && n > 0 ? n : null;
}

const ALIAS_UNIDAD: Record<string, UnidadEtiqueta> = {
  g: 'g', gr: 'g', grs: 'g', gramo: 'g', gramos: 'g', gm: 'g',
  kg: 'kg', kgs: 'kg', kilo: 'kg', kilos: 'kg', kilogramo: 'kg', kilogramos: 'kg', k: 'kg',
  ml: 'ml', mls: 'ml', cc: 'ml', mililitro: 'ml', mililitros: 'ml',
  l: 'l', lt: 'l', lts: 'l', ltr: 'l', litro: 'l', litros: 'l',
  und: 'und', un: 'und', u: 'und', unid: 'und', unds: 'und', unidad: 'und', unidades: 'und', uds: 'und',
};

export function normalizarUnidad(x: unknown): UnidadEtiqueta | null {
  if (typeof x !== 'string') return null;
  const k = x.toLowerCase().replace(/[.\s]/g, '');
  return ALIAS_UNIDAD[k] ?? null;
}

/** Convierte la salida cruda del modelo en `LecturaEtiqueta` + confianza del modelo por campo. */
export function normalizarSalidaModelo(salida: SalidaModelo): {
  lectura: LecturaEtiqueta;
  confianzaModelo: ConfianzaLectura;
} {
  const lectura = lecturaVacia();
  const confianzaModelo = Object.fromEntries(CAMPOS_LECTURA.map((c) => [c, 0])) as ConfianzaLectura;
  const c = salida.campos ?? {};
  for (const campo of CAMPOS_LECTURA) {
    confianzaModelo[campo] = numeroConfianza(c[campo]?.confianza);
  }
  lectura.nombre = limpiarTexto(c.nombre?.valor);
  lectura.marca = limpiarTexto(c.marca?.valor);
  lectura.cantidad = parsearCantidad(c.cantidad?.valor);
  lectura.unidad = normalizarUnidad(c.unidad?.valor);
  lectura.precio = parsearPrecio(c.precio?.valor);
  lectura.precio_unidad_etiqueta = limpiarTexto(c.precio_unidad_etiqueta?.valor);
  lectura.tienda_detectada = limpiarTexto(c.tienda_detectada?.valor);
  return { lectura, confianzaModelo };
}

/**
 * Interpreta la respuesta de texto del modelo (JSON, a veces con ```). null si no es válida.
 * Forma esperada: `{ es_etiqueta, nombre: {valor, confianza}, ... }`.
 */
export function parsearRespuestaModelo(texto: string): SalidaModelo | null {
  let t = texto.trim();
  const fence = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(t);
  if (fence) t = fence[1];
  let obj: unknown;
  try {
    obj = JSON.parse(t);
  } catch {
    return null;
  }
  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) return null;
  const o = obj as Record<string, unknown>;
  if (typeof o.es_etiqueta !== 'boolean') return null;
  const campos: SalidaModelo['campos'] = {};
  for (const campo of CAMPOS_LECTURA) {
    const v = o[campo];
    if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
      const r = v as Record<string, unknown>;
      campos[campo] = { valor: r.valor ?? null, confianza: r.confianza };
    } else if (v !== undefined && v !== null) {
      campos[campo] = { valor: v, confianza: 0.5 }; // valor suelto sin confianza
    }
  }
  return { es_etiqueta: o.es_etiqueta, campos };
}

type Dimension = 'masa' | 'volumen' | 'und';
const DIM: Record<UnidadEtiqueta, { dim: Dimension; factor: number }> = {
  g: { dim: 'masa', factor: 1 },
  kg: { dim: 'masa', factor: 1000 },
  ml: { dim: 'volumen', factor: 1 },
  l: { dim: 'volumen', factor: 1000 },
  und: { dim: 'und', factor: 1 },
};

/** Extrae `{precio, unidad}` de textos como "$9 / g", "Precio x kg $9.000", "$ 1.200 por und". */
export function parsearPrecioUnidad(texto: string): { precio: number; unidad: UnidadEtiqueta } | null {
  const u = '(kilogramos?|kilos?|kgs?|gramos?|grs?|g|mililitros?|ml|litros?|lts?|ltr|l|unidades|unidad|und|un|u)';
  const antes = new RegExp(`\\$?\\s*(\\d[\\d.,]*)\\s*(?:/|\\bx\\b|\\bpor\\b)\\s*${u}\\b`, 'i').exec(texto);
  const despues = new RegExp(`(?:/|\\bx\\b|\\bpor\\b)\\s*${u}\\b[^\\d]{0,20}(\\d[\\d.,]*)`, 'i').exec(texto);
  const cand: Array<[string, string]> = [];
  if (antes) cand.push([antes[1], antes[2]]);
  if (despues) cand.push([despues[2], despues[1]]);
  for (const [num, uni] of cand) {
    const unidad = normalizarUnidad(uni);
    const n = parsearNumero(num);
    if (unidad && n !== null && n > 0) return { precio: n, unidad };
  }
  return null;
}

/**
 * Razón (etiqueta / calculado) entre el precio por unidad impreso y precio/cantidad,
 * o null si no se puede comparar (falta dato, unidades de distinta dimensión, texto ilegible).
 */
export function razonPrecioUnidad(l: LecturaEtiqueta): number | null {
  if (!l.precio || !l.cantidad || !l.unidad || !l.precio_unidad_etiqueta) return null;
  const e = parsearPrecioUnidad(l.precio_unidad_etiqueta);
  if (!e) return null;
  const a = DIM[l.unidad];
  const b = DIM[e.unidad];
  if (a.dim !== b.dim) return null;
  // Precio calculado por 1 unidad de la unidad de la etiqueta.
  const calculado = (l.precio / (l.cantidad * a.factor)) * b.factor;
  return calculado > 0 ? e.precio / calculado : null;
}

/**
 * Confianza final por campo = confianza del modelo × chequeos propios. Campo null → 0.
 * Penaliza precio/cantidad/precio_unidad si no cuadran entre sí (> 15 %).
 */
export function calcularConfianza(lectura: LecturaEtiqueta, confianzaModelo: ConfianzaLectura): ConfianzaLectura {
  const r = Object.fromEntries(CAMPOS_LECTURA.map((c) => [c, 0])) as ConfianzaLectura;
  for (const campo of CAMPOS_LECTURA) {
    r[campo] = lectura[campo] === null ? 0 : clamp01(confianzaModelo[campo] ?? 0);
  }
  if (lectura.nombre !== null && lectura.nombre.length < 3) r.nombre = Math.min(r.nombre, 0.3);
  if (lectura.marca !== null && lectura.marca.length < 2) r.marca = Math.min(r.marca, 0.3);
  if (lectura.precio !== null && (lectura.precio < PRECIO_MIN || lectura.precio > PRECIO_MAX)) {
    r.precio = Math.min(r.precio, 0.2);
  }
  if (lectura.cantidad !== null && lectura.cantidad > 100_000) r.cantidad = Math.min(r.cantidad, 0.3);
  const razon = razonPrecioUnidad(lectura);
  if (razon !== null) {
    if (Math.abs(razon - 1) > TOLERANCIA_PRECIO_UNIDAD) {
      r.precio *= 0.6;
      r.cantidad *= 0.6;
      r.precio_unidad_etiqueta *= 0.5;
    } else {
      // Coherente: refuerza un poco la lectura de precio y cantidad.
      r.precio = Math.min(1, r.precio + 0.05);
      r.cantidad = Math.min(1, r.cantidad + 0.05);
    }
  }
  return r;
}

/** Atajo: salida del modelo → lectura + confianza final. */
export function procesarSalidaModelo(salida: SalidaModelo): {
  lectura: LecturaEtiqueta;
  confianza: ConfianzaLectura;
} {
  const { lectura, confianzaModelo } = normalizarSalidaModelo(salida);
  return { lectura, confianza: calcularConfianza(lectura, confianzaModelo) };
}
