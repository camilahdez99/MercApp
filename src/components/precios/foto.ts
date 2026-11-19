// Utilidades puras de la foto de etiqueta: fecha EXIF, color de confianza, ruta de subida.
import { CONFIANZA_ALTA, CONFIANZA_MEDIA } from '../../../supabase/functions/_shared/etiqueta';

export const ANCHO_MAX_FOTO = 1600;
export const CALIDAD_JPEG = 0.7;

export type NivelConfianza = 'alta' | 'media' | 'baja';

export function nivelConfianza(valor: number | null | undefined): NivelConfianza {
  const v = typeof valor === 'number' && Number.isFinite(valor) ? valor : 0;
  if (v >= CONFIANZA_ALTA) return 'alta';
  if (v >= CONFIANZA_MEDIA) return 'media';
  return 'baja';
}

export const COLOR_CONFIANZA: Record<NivelConfianza, string> = {
  alta: '#1E8E4F',
  media: '#E8872E',
  baja: '#D64545',
};

export const TEXTO_CONFIANZA: Record<NivelConfianza, string> = {
  alta: 'Lectura segura',
  media: 'Confirma este dato',
  baja: 'Revisa este dato',
};

/**
 * Fecha de captura del EXIF ("2026:11:19 14:03:22", hora local de la cámara).
 * Devuelve null si no hay, no se entiende, es anterior al 2000 o es futura.
 */
export function fechaDeExif(exif: unknown, ahora: Date = new Date()): Date | null {
  if (!exif || typeof exif !== 'object') return null;
  const e = exif as Record<string, unknown>;
  for (const clave of ['DateTimeOriginal', 'DateTimeDigitized', 'DateTime']) {
    const crudo = e[clave];
    if (typeof crudo !== 'string') continue;
    const m = /^(\d{4})[:-](\d{2})[:-](\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(crudo.trim());
    if (!m) continue;
    const [anio, mes, dia, h, mi, s] = m.slice(1).map(Number);
    const f = new Date(anio, mes - 1, dia, h, mi, s);
    if (f.getFullYear() !== anio || f.getMonth() !== mes - 1 || f.getDate() !== dia) continue;
    if (anio < 2000 || f.getTime() > ahora.getTime()) continue;
    return f;
  }
  return null;
}

/** Ancho al que reducir la foto, o null si ya cabe. */
export function anchoDestino(ancho: number | null | undefined): number | null {
  return ancho && ancho > ANCHO_MAX_FOTO ? ANCHO_MAX_FOTO : null;
}

export function nuevoUuid(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = Math.floor(Math.random() * 16);
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** `{hogar_id}/{uuid}.jpg` en el bucket `etiquetas`. */
export function rutaFoto(hogarId: string, uuid: string = nuevoUuid()): string {
  return `${hogarId}/${uuid}.jpg`;
}
