import { useCallback, useEffect, useState } from 'react';

import { mensajeError } from '@/lib/errores';
import { esCodigoEtiqueta, funcionNoDesplegada, mensajeLectura } from '@/lib/etiqueta';
import { supabase } from '@/lib/supabase';
import {
  respuestaSimulada,
  type CodigoErrorEtiqueta,
  type RespuestaEtiqueta,
} from '../../supabase/functions/_shared/etiqueta';

const BUCKET = 'etiquetas';

export type EstadoLectura = {
  cargando: boolean;
  respuesta: RespuestaEtiqueta | null;
  /** true cuando la función no está desplegada y se usó la respuesta de prueba. */
  simulada: boolean;
  /** Mensaje en español cuando la IA falló (se sigue a mano). */
  error: string | null;
};

type ErrorInvocacion = { name?: string; context?: unknown };

async function cuerpoDeError(e: ErrorInvocacion): Promise<{ status?: number; body?: unknown }> {
  const ctx = e.context as { status?: number; clone?: () => { json: () => Promise<unknown> } } | undefined;
  if (!ctx || typeof ctx.status !== 'number') return {};
  try {
    return { status: ctx.status, body: await (ctx.clone ? ctx.clone() : (ctx as never as Response)).json() };
  } catch {
    return { status: ctx.status };
  }
}

/** Llama a `leer-etiqueta`. Nunca lanza: siempre devuelve un estado para seguir. */
export async function leerEtiqueta(fotoPath: string): Promise<Omit<EstadoLectura, 'cargando'>> {
  try {
    const { data, error } = await supabase.functions.invoke<RespuestaEtiqueta>('leer-etiqueta', {
      body: { foto_path: fotoPath },
    });
    if (!error && data?.lectura) return { respuesta: data, simulada: false, error: null };

    const e = (error ?? {}) as ErrorInvocacion;
    const { status, body } = await cuerpoDeError(e);
    if (funcionNoDesplegada({ nombre: e.name, status, body })) {
      return { respuesta: respuestaSimulada(), simulada: true, error: null };
    }
    const code = (body as { code?: unknown } | undefined)?.code;
    const codigo: CodigoErrorEtiqueta | null = esCodigoEtiqueta(code) ? code : null;
    return { respuesta: null, simulada: false, error: mensajeLectura(codigo) };
  } catch (e) {
    // Sin internet u otro fallo inesperado: se avisa y se sigue a mano.
    const base = mensajeError(e);
    return { respuesta: null, simulada: false, error: `${base} Mientras tanto, completa los datos tú mismo.` };
  }
}

/** Lee la etiqueta una vez por foto. */
export function useLecturaEtiqueta(fotoPath: string | undefined) {
  const [estado, setEstado] = useState<EstadoLectura>({
    cargando: !!fotoPath,
    respuesta: null,
    simulada: false,
    error: null,
  });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    if (!fotoPath) return;
    let vigente = true;
    setEstado({ cargando: true, respuesta: null, simulada: false, error: null });
    leerEtiqueta(fotoPath).then((r) => {
      if (vigente) setEstado({ ...r, cargando: false });
    });
    return () => {
      vigente = false;
    };
  }, [fotoPath, intento]);

  const reintentar = useCallback(() => setIntento((n) => n + 1), []);
  return { ...estado, reintentar };
}

/** Sube el JPEG ya comprimido al bucket privado. */
export async function subirFotoEtiqueta(path: string, uri: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const bytes = await (await fetch(uri)).arrayBuffer();
    const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, {
      contentType: 'image/jpeg',
      upsert: false,
    });
    if (error) return { ok: false, error: mensajeError(error, 'No pudimos subir la foto. Intenta de nuevo.') };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: mensajeError(e, 'No pudimos subir la foto. Intenta de nuevo.') };
  }
}

/** Borra la foto subida (al cancelar). Falla en silencio: es limpieza. */
export async function borrarFotoEtiqueta(path: string): Promise<void> {
  try {
    await supabase.storage.from(BUCKET).remove([path]);
  } catch {
    // sin red: queda huérfana, no afecta al usuario
  }
}

/** URL firmada de corta duración para mostrar la foto privada. */
export async function urlFotoEtiqueta(path: string): Promise<string | null> {
  try {
    const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
    return data?.signedUrl ?? null;
  } catch {
    return null;
  }
}
