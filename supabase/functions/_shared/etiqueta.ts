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
