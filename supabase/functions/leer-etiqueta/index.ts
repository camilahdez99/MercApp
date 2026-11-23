// Edge Function `leer-etiqueta` (semana 6, TRD: lectura de fotos con IA).
//
// Entrada:  POST { foto_path: "{hogar_id}/{archivo}.jpg" }  (foto ya subida al bucket `etiquetas`)
// Salida:   200 RespuestaEtiqueta  (lectura, confianza, sugerencias, modelo)
// Errores:  { code, mensaje? } con estado 400 / 401 / 404 / 405 / 413 / 422 / 429 / 500 / 502.
//
// Corre SIEMPRE como el usuario que llama (llave anon + su Authorization): el RLS del
// bucket decide si puede leer la foto. La llave de Gemini vive solo en los secretos de
// Supabase (`GEMINI_API_KEY`); nunca se devuelve ni se registra. No guarda nada en `precios`.
import { createClient } from 'npm:@supabase/supabase-js@2';

import {
  hogarDeFotoPath,
  parsearRespuestaModelo,
  procesarSalidaModelo,
  type CodigoErrorEtiqueta,
  type ErrorEtiqueta,
  type PeticionEtiqueta,
  type ProductoSugerido,
  type RespuestaEtiqueta,
  type SugerenciasEtiqueta,
} from '../_shared/etiqueta.ts';

/**
 * Modelo de Gemini. Estable, acepta imagen y salida estructurada, con capa gratuita
 * (https://ai.google.dev/gemini-api/docs/models y .../pricing, verificado 2026-11-19).
 */
// Modelos en orden de preferencia (2026-11-23). Si uno está saturado (503/500) o sin
// cupo (429), se pasa al siguiente: el cupo gratis se cuenta por modelo y gemini-3.6-flash
// se agotó con la medición de 20 fotos.
const MODELOS_GEMINI = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.6-flash'] as const;
const urlGemini = (modelo: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`;

const BUCKET = 'etiquetas';
const MAX_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 20_000;
const SIMILITUD_MIN_TIENDA = 0.3;

const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const ESTADO: Record<CodigoErrorEtiqueta, number> = {
  no_autenticado: 401,
  peticion_invalida: 400,
  foto_no_encontrada: 404,
  foto_muy_grande: 413,
  ia_no_configurada: 500,
  ia_sin_cupo: 429,
  ia_fallo: 502,
  no_es_etiqueta: 422,
  interno: 500,
};

class ErrorEtiquetaHttp extends Error {
  constructor(
    readonly code: CodigoErrorEtiqueta,
    readonly estado: number = ESTADO[code],
    readonly mensaje?: string,
  ) {
    super(code);
  }
}

function responder(estado: number, cuerpo: unknown): Response {
  return new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

function responderError(e: ErrorEtiquetaHttp): Response {
  const cuerpo: ErrorEtiqueta = e.mensaje ? { code: e.code, mensaje: e.mensaje } : { code: e.code };
  return responder(e.estado, cuerpo);
}

// --- Prompt y esquema --------------------------------------------------------------

const PROMPT = `Eres un lector de etiquetas de precio de supermercados de Colombia.
Mira la foto y extrae los datos de UN producto (el de la etiqueta más visible o más cercana al centro).
Reglas:
- "es_etiqueta": true solo si la foto muestra una etiqueta de precio o el empaque con su precio. Si es otra cosa (persona, paisaje, documento sin precio), false y deja los demás valores en null.
- Todo texto en español, tal como aparece. No inventes: si un dato no se ve, pon valor null y confianza 0.
- "precio": el precio de venta del producto, sin símbolo. En Colombia el punto separa miles: "$4.500" es 4500 pesos y "$12.990" es 12990. No confundas con el precio por unidad de medida.
- "cantidad" y "unidad": contenido del empaque. Unidades permitidas: g, kg, ml, l, und. Convierte "gr", "gramos" a g; "lt", "litros" a l; "un", "unidades" a und.
- "precio_unidad_etiqueta": el texto del precio por unidad de medida tal cual está impreso (por ejemplo "$9 / g" o "Precio x kg $9.000"), si existe.
- "marca" y "nombre": marca del fabricante y nombre del producto sin la marca ni la presentación (por ejemplo marca "Diana", nombre "Arroz blanco").
- "tienda_detectada": nombre de la tienda o cadena si aparece en la etiqueta.
- Cada campo lleva "confianza" entre 0 y 1: qué tan seguro estás de haber leído bien ese valor (borroso, cortado o dudoso = bajo).`;

const campo = {
  type: 'object',
  properties: {
    valor: { type: 'string', nullable: true },
    confianza: { type: 'number' },
  },
  required: ['valor', 'confianza'],
};

const ESQUEMA_RESPUESTA = {
  type: 'object',
  properties: {
    es_etiqueta: { type: 'boolean' },
    nombre: campo,
    marca: campo,
    cantidad: campo,
    unidad: campo,
    precio: campo,
    precio_unidad_etiqueta: campo,
    tienda_detectada: campo,
  },
  required: [
    'es_etiqueta',
    'nombre',
    'marca',
    'cantidad',
    'unidad',
    'precio',
    'precio_unidad_etiqueta',
    'tienda_detectada',
  ],
};

// --- Utilidades ---------------------------------------------------------------------

function mimeDe(path: string, tipoBlob: string): string {
  if (tipoBlob.startsWith('image/')) return tipoBlob;
  const ext = path.split('.').pop()?.toLowerCase();
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'heic') return 'image/heic';
  return 'image/jpeg';
}

function base64De(bytes: Uint8Array): string {
  let bin = '';
  const trozo = 0x8000;
  for (let i = 0; i < bytes.length; i += trozo) {
    bin += String.fromCharCode(...bytes.subarray(i, i + trozo));
  }
  return btoa(bin);
}

async function leerPeticion(req: Request): Promise<PeticionEtiqueta> {
  let cuerpo: unknown;
  try {
    cuerpo = await req.json();
  } catch {
    throw new ErrorEtiquetaHttp('peticion_invalida');
  }
  const fotoPath = (cuerpo as Record<string, unknown> | null)?.foto_path;
  if (typeof fotoPath !== 'string' || hogarDeFotoPath(fotoPath) === null) {
    throw new ErrorEtiquetaHttp('peticion_invalida');
  }
  return { foto_path: fotoPath };
}

// --- Gemini -------------------------------------------------------------------------

/**
 * Prueba los modelos en orden. Saturado (503/500) o sin cupo (429) → siguiente modelo
 * tras una pausa corta. Si ninguno responde: `ia_sin_cupo` si todos fallaron por cupo,
 * si no `ia_fallo`.
 */
async function leerConGemini(
  llave: string,
  mime: string,
  base64: string,
): Promise<{ texto: string; modelo: string }> {
  let todosSinCupo = true;
  for (const [i, modelo] of MODELOS_GEMINI.entries()) {
    if (i > 0) await new Promise((r) => setTimeout(r, 800));
    try {
      return { texto: await intentoGemini(modelo, llave, mime, base64), modelo };
    } catch (e) {
      if (e instanceof ErrorSinCupo) continue;
      if (e instanceof ErrorReintentable) {
        todosSinCupo = false;
        continue;
      }
      throw e;
    }
  }
  throw new ErrorEtiquetaHttp(todosSinCupo ? 'ia_sin_cupo' : 'ia_fallo');
}

class ErrorSinCupo extends Error {}
class ErrorReintentable extends Error {}

async function intentoGemini(modelo: string, llave: string, mime: string, base64: string): Promise<string> {
  const control = new AbortController();
  const timer = setTimeout(() => control.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(urlGemini(modelo), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': llave },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: PROMPT }, { inlineData: { mimeType: mime, data: base64 } }] }],
        generationConfig: {
          temperature: 0,
          responseMimeType: 'application/json',
          responseSchema: ESQUEMA_RESPUESTA,
        },
      }),
      signal: control.signal,
    });
  } catch (e) {
    console.error('[leer-etiqueta] gemini: red o tiempo agotado', (e as Error)?.name);
    throw new ErrorEtiquetaHttp('ia_fallo');
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 429) {
    console.error('[leer-etiqueta] gemini: sin cupo', modelo);
    throw new ErrorSinCupo();
  }
  if (res.status === 503 || res.status === 500) {
    // Solo el estado y el mensaje de error de Google (no repite datos de la petición).
    const detalle = await res.json().catch(() => null);
    console.error(
      '[leer-etiqueta] gemini: estado',
      res.status,
      modelo,
      String(detalle?.error?.status ?? ''),
      String(detalle?.error?.message ?? '').slice(0, 200),
    );
    throw new ErrorReintentable();
  }
  if (!res.ok) {
    // Solo el estado: el cuerpo podría repetir datos de la petición.
    console.error('[leer-etiqueta] gemini: estado', res.status);
    throw new ErrorEtiquetaHttp('ia_fallo');
  }

  let json: any;
  try {
    json = await res.json();
  } catch {
    throw new ErrorEtiquetaHttp('ia_fallo');
  }
  const partes = json?.candidates?.[0]?.content?.parts;
  const texto = Array.isArray(partes)
    ? partes.map((p: { text?: unknown }) => (typeof p?.text === 'string' ? p.text : '')).join('')
    : '';
  if (!texto) {
    console.error('[leer-etiqueta] gemini: sin texto', json?.promptFeedback?.blockReason ?? json?.candidates?.[0]?.finishReason);
    throw new ErrorEtiquetaHttp('ia_fallo');
  }
  return texto;
}

// --- Sugerencias (best effort: si la RPC no existe o falla, vacío) --------------------

type FilaSugerencia = { id: string; nombre: string; similitud: number };

async function sugerir(
  supabase: ReturnType<typeof createClient>,
  hogarId: string,
  textoProducto: string,
  tienda: string | null,
): Promise<SugerenciasEtiqueta> {
  const sugerencias: SugerenciasEtiqueta = { tienda_id: null, productos: [] };

  if (textoProducto) {
    try {
      const { data, error } = await supabase.rpc('sugerir_productos', { p_hogar: hogarId, p_texto: textoProducto });
      if (error) console.error('[leer-etiqueta] sugerir_productos', error.code);
      else if (Array.isArray(data)) {
        sugerencias.productos = (data as FilaSugerencia[]).slice(0, 5).map(
          (f): ProductoSugerido => ({ id: String(f.id), nombre: String(f.nombre), similitud: Number(f.similitud) }),
        );
      }
    } catch (e) {
      console.error('[leer-etiqueta] sugerir_productos', (e as Error)?.name);
    }
  }

  if (tienda) {
    try {
      const { data, error } = await supabase.rpc('sugerir_tienda', { p_hogar: hogarId, p_texto: tienda });
      if (error) console.error('[leer-etiqueta] sugerir_tienda', error.code);
      else if (Array.isArray(data) && data.length > 0) {
        const f = data[0] as FilaSugerencia;
        if (Number(f.similitud) >= SIMILITUD_MIN_TIENDA) sugerencias.tienda_id = String(f.id);
      }
    } catch (e) {
      console.error('[leer-etiqueta] sugerir_tienda', (e as Error)?.name);
    }
  }
  return sugerencias;
}

// --- Servidor ---------------------------------------------------------------------------

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    if (req.method !== 'POST') throw new ErrorEtiquetaHttp('peticion_invalida', 405);

    const autorizacion = req.headers.get('Authorization') ?? '';
    const token = autorizacion.replace(/^Bearer\s+/i, '').trim();
    if (!token) throw new ErrorEtiquetaHttp('no_autenticado');

    const url = Deno.env.get('SUPABASE_URL');
    const anon = Deno.env.get('SUPABASE_ANON_KEY');
    if (!url || !anon) {
      console.error('[leer-etiqueta] faltan variables de entorno de Supabase');
      throw new ErrorEtiquetaHttp('interno');
    }

    const { foto_path } = await leerPeticion(req);
    const hogarId = hogarDeFotoPath(foto_path)!;

    const llave = Deno.env.get('GEMINI_API_KEY');
    if (!llave) throw new ErrorEtiquetaHttp('ia_no_configurada');

    const supabase = createClient(url, anon, {
      global: { headers: { Authorization: autorizacion } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: usuario, error: errUsuario } = await supabase.auth.getUser(token);
    if (errUsuario || !usuario?.user) throw new ErrorEtiquetaHttp('no_autenticado');

    // Descarga como el usuario: el RLS del bucket exige que sea miembro del hogar.
    const { data: blob, error: errFoto } = await supabase.storage.from(BUCKET).download(foto_path);
    if (errFoto || !blob) throw new ErrorEtiquetaHttp('foto_no_encontrada');
    if (blob.size > MAX_BYTES) throw new ErrorEtiquetaHttp('foto_muy_grande');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    if (bytes.length > MAX_BYTES) throw new ErrorEtiquetaHttp('foto_muy_grande');

    const { texto, modelo } = await leerConGemini(llave, mimeDe(foto_path, blob.type), base64De(bytes));
    const salida = parsearRespuestaModelo(texto);
    if (!salida) {
      console.error('[leer-etiqueta] respuesta del modelo no válida');
      throw new ErrorEtiquetaHttp('ia_fallo');
    }
    if (!salida.es_etiqueta) throw new ErrorEtiquetaHttp('no_es_etiqueta');

    const { lectura, confianza } = procesarSalidaModelo(salida);
    const textoProducto = [lectura.marca, lectura.nombre].filter(Boolean).join(' ');
    const sugerencias = await sugerir(supabase, hogarId, textoProducto, lectura.tienda_detectada);

    const respuesta: RespuestaEtiqueta = { lectura, confianza, sugerencias, modelo };
    return responder(200, respuesta);
  } catch (e) {
    if (e instanceof ErrorEtiquetaHttp) return responderError(e);
    console.error('[leer-etiqueta] inesperado', (e as Error)?.name);
    return responderError(new ErrorEtiquetaHttp('interno'));
  }
});
